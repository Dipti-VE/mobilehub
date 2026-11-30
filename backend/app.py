"""MobileHub UK - Flask backend.

Storage (see storage.py):
  * DATABASE_URL set   -> PostgreSQL (e.g. free Neon database) - use this on Render.
  * DATABASE_URL unset -> local files: data/db.json and uploads/.

Environment variables:
  DATABASE_URL     Postgres connection string (optional locally, required on Render free tier)
  SECRET_KEY       signs admin login tokens (required in production)
  ADMIN_PASSWORD   initial admin password on first run (default: admin123)
  ALLOWED_ORIGINS  comma-separated origins allowed to call the API from another domain
                   (not needed when Flask serves the React build itself)
  PORT             port for `python app.py` (default 5000)
"""
import io
import json
import logging
import mimetypes
import os
import re
import secrets
import uuid
import zipfile
from datetime import datetime, timezone
from functools import wraps
from pathlib import Path

from flask import Flask, Response, abort, jsonify, request, send_file, send_from_directory
from flask_cors import CORS
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

from storage import create_store

BASE_DIR = Path(__file__).resolve().parent


def _load_dotenv(path: Path) -> None:
    """Read KEY=value lines from backend/.env (local use only, never committed).
    Real environment variables (e.g. set in Render) always win."""
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv(BASE_DIR / ".env")

SEED_FILE = BASE_DIR / "seed.json"
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"

ALLOWED_IMAGE_EXT = {"png", "jpg", "jpeg", "webp", "gif"}
MAX_IMAGE_SIDE = 1600           # uploaded images are shrunk to fit this box
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
TOKEN_TTL_SECONDS = 60 * 60 * 12  # admin session lasts 12 hours

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger("mobilehub")

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 200 * 1024 * 1024  # 200 MB (backup zips)

# CORS is enabled for ALLOWED_ORIGINS, or all origins by default.
_origins = [o.strip().rstrip("/") for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
if _origins:
    CORS(app, resources={r"/*": {"origins": _origins}})
    log.info("CORS enabled for: %s", ", ".join(_origins))
else:
    CORS(app, resources={r"/*": {"origins": "*"}})
    log.info("CORS enabled for all origins")


# --------------------------------------------------------------------------- #
# Secret key (signs admin tokens)
# --------------------------------------------------------------------------- #
def _secret_key() -> str:
    key = os.environ.get("SECRET_KEY", "").strip()
    if key:
        return key
    if os.environ.get("DATABASE_URL") or os.environ.get("RENDER"):
        log.warning("SECRET_KEY is not set - admin logins will reset on every restart. Set it in Render.")
        return secrets.token_urlsafe(32)
    # Local development: keep a key on disk so logins survive restarts.
    key_file = (Path(os.environ["DATA_DIR"]) if os.environ.get("DATA_DIR") else BASE_DIR) / "data" / ".secret_key"
    key_file.parent.mkdir(parents=True, exist_ok=True)
    if not key_file.exists():
        key_file.write_text(secrets.token_urlsafe(32))
    return key_file.read_text().strip()


_signer = URLSafeTimedSerializer(_secret_key(), salt="mobilehub-admin")


# --------------------------------------------------------------------------- #
# Storage
# --------------------------------------------------------------------------- #
def new_session_version() -> str:
    return secrets.token_hex(8)


def seed_factory() -> dict:
    seed = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    seed["admin"] = {
        "username": "admin",
        "password_hash": generate_password_hash(os.environ.get("ADMIN_PASSWORD") or "admin123"),
        "session_version": new_session_version(),
    }
    return seed


store = create_store(BASE_DIR, seed_factory)
log.info("Storage: %s", store.kind)
if store.kind == "file" and os.environ.get("RENDER"):
    log.warning("Running on Render WITHOUT DATABASE_URL: all data will be lost on restart!")


class Abort(Exception):
    """Raise inside `store.write()` to cancel the change and return an error to the client."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message, self.status = message, status


@app.errorhandler(Abort)
def _handle_abort(e: Abort):
    return jsonify(error=e.message), e.status


@app.errorhandler(Exception)
def _handle_unexpected(e):
    if isinstance(e, HTTPException):
        return e
    log.exception("Unhandled error")
    if request.path.startswith("/api/"):
        return jsonify(error="Something went wrong on the server. Please try again."), 500
    return "Server error", 500


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or uuid.uuid4().hex[:8]


def unique_slug(db: dict, base: str, exclude_id: str | None = None) -> str:
    slug, n = base, 2
    taken = {p["slug"] for p in db["products"] if p["id"] != exclude_id}
    while slug in taken:
        slug, n = f"{base}-{n}", n + 1
    return slug


# --------------------------------------------------------------------------- #
# Auth: signed, stateless tokens (survive restarts and work with several workers).
# Changing the password or restoring a backup changes session_version, which
# invalidates every token issued before.
# --------------------------------------------------------------------------- #
def issue_token(admin: dict) -> str:
    return _signer.dumps({"u": admin["username"], "v": admin.get("session_version", "")})


def _token_is_valid(token: str) -> bool:
    try:
        data = _signer.loads(token, max_age=TOKEN_TTL_SECONDS)
    except (BadSignature, SignatureExpired):
        return False
    admin = store.read()["admin"]
    return data.get("u") == admin["username"] and data.get("v") == admin.get("session_version", "")


def require_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
        if not token or not _token_is_valid(token):
            return jsonify(error="Unauthorised"), 401
        return fn(*args, **kwargs)

    return wrapper


@app.post("/api/admin/login")
def admin_login():
    body = request.get_json(silent=True) or {}
    admin = store.read()["admin"]
    if body.get("username") == admin["username"] and check_password_hash(
        admin["password_hash"], body.get("password", "")
    ):
        return jsonify(token=issue_token(admin), username=admin["username"])
    return jsonify(error="Invalid username or password"), 401


@app.post("/api/admin/logout")
def admin_logout():
    # Tokens are stateless: the browser simply forgets it.
    return jsonify(ok=True)


@app.put("/api/admin/credentials")
@require_admin
def change_credentials():
    body = request.get_json(silent=True) or {}
    with store.write() as db:
        admin = db["admin"]
        if not check_password_hash(admin["password_hash"], body.get("current_password", "")):
            raise Abort("Current password is incorrect")
        new_pass = body.get("new_password") or ""
        if new_pass and len(new_pass) < 6:
            raise Abort("New password must be at least 6 characters")
        admin["username"] = (body.get("username") or admin["username"]).strip()
        if new_pass:
            admin["password_hash"] = generate_password_hash(new_pass)
        admin["session_version"] = new_session_version()  # log out every other session
        result = {"ok": True, "username": admin["username"], "token": issue_token(admin)}
    return jsonify(result)


# --------------------------------------------------------------------------- #
# Public API
# --------------------------------------------------------------------------- #
@app.get("/healthz")
def healthz():
    # Deliberately does NOT touch the database, so Render's health checks
    # don't keep a free Neon database awake and use up its compute hours.
    return jsonify(ok=True, storage=store.kind)


@app.get("/api/settings")
def get_settings():
    db = store.read()
    return jsonify(settings=db["settings"], categories=db["categories"])


@app.get("/api/products")
def list_products():
    db = store.read()
    include_hidden = request.args.get("all") == "1"
    return jsonify([p for p in db["products"] if include_hidden or p.get("active", True)])


@app.get("/api/products/<slug>")
def get_product(slug):
    for p in store.read()["products"]:
        if p["slug"] == slug or p["id"] == slug:
            return jsonify(p)
    return jsonify(error="Product not found"), 404


@app.post("/api/orders")
def create_order():
    body = request.get_json(silent=True) or {}
    items = body.get("items") or []
    customer = body.get("customer") or {}
    required = ["first_name", "last_name", "email", "address1", "city", "postcode"]
    missing = [f for f in required if not str(customer.get(f, "")).strip()]
    if not items:
        return jsonify(error="Your basket is empty"), 400
    if missing:
        return jsonify(error="Please fill in: " + ", ".join(m.replace("_", " ") for m in missing)), 400

    with store.write() as db:
        by_id = {p["id"]: p for p in db["products"]}
        lines, subtotal = [], 0.0
        for item in items:
            product = by_id.get(item.get("product_id"))
            if not product or not product.get("active", True):
                raise Abort("A product in your basket is no longer available")
            qty = max(1, int(item.get("quantity", 1)))
            if product.get("stock", 0) < qty:
                raise Abort(f"Only {product.get('stock', 0)} left of {product['name']}")
            # Price is always recalculated on the server, never trusted from the browser
            price = float(product["price"])
            storage_label = item.get("storage")
            for opt in product.get("storage_options", []):
                if opt["label"] == storage_label:
                    price += float(opt.get("price_diff", 0))
            subtotal += price * qty
            lines.append({
                "product_id": product["id"],
                "name": product["name"],
                "brand": product["brand"],
                "colour": item.get("colour"),
                "storage": storage_label,
                "unit_price": round(price, 2),
                "quantity": qty,
            })
            product["stock"] = product.get("stock", 0) - qty

        s = db["settings"]
        delivery = 0.0 if subtotal >= float(s["free_delivery_threshold"]) else float(s["delivery_fee"])
        order = {
            "id": "MH" + datetime.now().strftime("%y%m%d") + secrets.token_hex(2).upper(),
            "created_at": now_iso(),
            "status": "pending",
            "customer": {k: str(v).strip() for k, v in customer.items()},
            "payment_method": body.get("payment_method", "card"),
            "items": lines,
            "subtotal": round(subtotal, 2),
            "delivery": round(delivery, 2),
            "total": round(subtotal + delivery, 2),
        }
        db["orders"].insert(0, order)
    return jsonify(order), 201


# --------------------------------------------------------------------------- #
# Admin API - products
# --------------------------------------------------------------------------- #
PRODUCT_FIELDS = {
    "name": "", "brand": "", "category": "mobiles", "price": 0.0, "old_price": None,
    "short_description": "", "description": "", "emoji": "📱", "images": [],
    "colours": [], "storage_options": [], "specs": [], "features": [],
    "condition": "Brand new", "stock": 0, "featured": False, "active": True,
}


def clean_product(body: dict, existing: dict | None = None) -> dict:
    product = dict(existing or PRODUCT_FIELDS)
    for key, default in PRODUCT_FIELDS.items():
        if key in body:
            product[key] = body[key]
        product.setdefault(key, default)
    product["name"] = str(product["name"]).strip()
    product["brand"] = str(product["brand"]).strip()
    try:
        product["price"] = round(float(product["price"] or 0), 2)
        product["old_price"] = round(float(product["old_price"]), 2) if product["old_price"] not in (None, "") else None
        product["stock"] = int(product["stock"] or 0)
    except (TypeError, ValueError):
        raise Abort("Price and stock must be numbers")
    return product


@app.post("/api/admin/products")
@require_admin
def admin_create_product():
    body = request.get_json(silent=True) or {}
    if not str(body.get("name", "")).strip():
        return jsonify(error="Product name is required"), 400
    with store.write() as db:
        product = clean_product(body)
        product["id"] = uuid.uuid4().hex[:12]
        product["slug"] = unique_slug(db, slugify(body.get("slug") or product["name"]))
        product["created_at"] = product["updated_at"] = now_iso()
        db["products"].insert(0, product)
    return jsonify(product), 201


@app.put("/api/admin/products/<pid>")
@require_admin
def admin_update_product(pid):
    body = request.get_json(silent=True) or {}
    with store.write() as db:
        for i, existing in enumerate(db["products"]):
            if existing["id"] == pid:
                product = clean_product(body, existing)
                product["slug"] = unique_slug(db, slugify(body.get("slug") or product["slug"]), pid)
                product["updated_at"] = now_iso()
                db["products"][i] = product
                break
        else:
            raise Abort("Product not found", 404)
    return jsonify(product)


@app.delete("/api/admin/products/<pid>")
@require_admin
def admin_delete_product(pid):
    with store.write() as db:
        before = len(db["products"])
        db["products"] = [p for p in db["products"] if p["id"] != pid]
        if len(db["products"]) == before:
            raise Abort("Product not found", 404)
    return jsonify(ok=True)


# --------------------------------------------------------------------------- #
# Admin API - settings, orders, stats
# --------------------------------------------------------------------------- #
@app.put("/api/admin/settings")
@require_admin
def admin_update_settings():
    body = request.get_json(silent=True) or {}
    with store.write() as db:
        if "settings" in body:
            db["settings"].update(body["settings"])
        if "categories" in body:
            db["categories"] = body["categories"]
        result = {"settings": db["settings"], "categories": db["categories"]}
    return jsonify(result)


@app.get("/api/admin/orders")
@require_admin
def admin_orders():
    return jsonify(store.read()["orders"])


@app.put("/api/admin/orders/<oid>")
@require_admin
def admin_update_order(oid):
    status = (request.get_json(silent=True) or {}).get("status")
    if status not in {"pending", "processing", "shipped", "delivered", "cancelled"}:
        return jsonify(error="Invalid status"), 400
    with store.write() as db:
        for order in db["orders"]:
            if order["id"] == oid:
                order["status"] = status
                order["updated_at"] = now_iso()
                break
        else:
            raise Abort("Order not found", 404)
    return jsonify(order)


@app.delete("/api/admin/orders/<oid>")
@require_admin
def admin_delete_order(oid):
    with store.write() as db:
        db["orders"] = [o for o in db["orders"] if o["id"] != oid]
    return jsonify(ok=True)


@app.get("/api/admin/stats")
@require_admin
def admin_stats():
    db = store.read()
    live_orders = [o for o in db["orders"] if o["status"] != "cancelled"]
    return jsonify(
        products=len(db["products"]),
        active_products=sum(1 for p in db["products"] if p.get("active", True)),
        low_stock=[{"id": p["id"], "name": p["name"], "stock": p.get("stock", 0)}
                   for p in db["products"] if p.get("stock", 0) <= 5],
        orders=len(db["orders"]),
        pending_orders=sum(1 for o in db["orders"] if o["status"] == "pending"),
        revenue=round(sum(o["total"] for o in live_orders), 2),
        recent_orders=db["orders"][:5],
        storage=store.kind,
        storage_is_temporary=store.kind == "file" and bool(os.environ.get("RENDER")),
    )


# --------------------------------------------------------------------------- #
# Images: shrunk on upload so they don't eat the free database storage
# --------------------------------------------------------------------------- #
def process_image(raw: bytes, ext: str) -> tuple[bytes, str, str]:
    """Return (bytes, extension, content_type). Raises Abort if it isn't a valid image."""
    from PIL import Image, ImageOps, UnidentifiedImageError

    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except (UnidentifiedImageError, OSError):
        raise Abort("That file is not a valid image")
    if getattr(img, "is_animated", False):  # keep animated GIFs as they are
        return raw, ext, Image.MIME.get(img.format, "image/gif")
    img = ImageOps.exif_transpose(img)
    img.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA" if "transparency" in img.info or img.mode in ("LA", "P") else "RGB")
    out = io.BytesIO()
    img.save(out, "WEBP", quality=82, method=4)
    return out.getvalue(), "webp", "image/webp"


@app.post("/api/admin/upload")
@require_admin
def admin_upload():
    files = request.files.getlist("files")
    if not files:
        return jsonify(error="No file uploaded"), 400
    urls = []
    for f in files:
        ext = f.filename.rsplit(".", 1)[-1].lower() if "." in f.filename else ""
        if ext not in ALLOWED_IMAGE_EXT:
            raise Abort(f"{f.filename}: only {', '.join(sorted(ALLOWED_IMAGE_EXT))} allowed")
        raw = f.read()
        if len(raw) > MAX_UPLOAD_BYTES:
            raise Abort(f"{f.filename} is larger than 10 MB")
        data, new_ext, ctype = process_image(raw, ext)
        stem = secure_filename(f.filename.rsplit(".", 1)[0])[:40] or "image"
        name = f"{uuid.uuid4().hex[:10]}-{stem}.{new_ext}"
        store.put_file(name, data, ctype)
        urls.append(f"/uploads/{name}")
    return jsonify(urls=urls)


@app.get("/uploads/<path:filename>")
def serve_upload(filename):
    found = store.get_file(secure_filename(filename))
    if not found:
        abort(404)
    data, ctype = found
    # File names are unique, so browsers may cache them forever.
    return Response(data, mimetype=ctype, headers={"Cache-Control": "public, max-age=31536000, immutable"})


# --------------------------------------------------------------------------- #
# Full-site backup / restore (also the way to move local data to the live site)
# --------------------------------------------------------------------------- #
@app.get("/api/admin/backup")
@require_admin
def admin_backup():
    db = store.read()
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("db.json", json.dumps(db, indent=2, ensure_ascii=False))
        for name, data, _ in store.iter_files():
            zf.writestr(f"uploads/{name}", data)
    buf.seek(0)
    stamp = datetime.now().strftime("%Y%m%d-%H%M")
    return send_file(buf, mimetype="application/zip", as_attachment=True,
                     download_name=f"mobilehub-backup-{stamp}.zip")


@app.post("/api/admin/restore")
@require_admin
def admin_restore():
    upload = request.files.get("file")
    if not upload:
        return jsonify(error="Choose a backup .zip file"), 400
    try:
        zf = zipfile.ZipFile(io.BytesIO(upload.read()))
        new_db = json.loads(zf.read("db.json").decode("utf-8"))
    except (zipfile.BadZipFile, KeyError, json.JSONDecodeError):
        return jsonify(error="This is not a valid MobileHub backup file"), 400
    for key in ("settings", "products", "categories", "orders", "admin"):
        if key not in new_db:
            return jsonify(error=f"Backup is missing '{key}'"), 400

    images = 0
    for member in zf.namelist():
        if member.startswith("uploads/") and not member.endswith("/"):
            name = secure_filename(member.split("/", 1)[1])
            if name:
                ctype = mimetypes.guess_type(name)[0] or "application/octet-stream"
                store.put_file(name, zf.read(member), ctype)
                images += 1

    new_db["admin"]["session_version"] = new_session_version()  # everyone signs in again
    with store.write() as db:
        db.clear()
        db.update(new_db)
    log.info("Backup restored: %d products, %d orders, %d images",
             len(new_db["products"]), len(new_db["orders"]), images)
    return jsonify(ok=True, products=len(new_db["products"]), orders=len(new_db["orders"]), images=images)


@app.get("/api/admin/export.json")
@require_admin
def admin_export_json():
    """All data except the admin password hash, as readable JSON."""
    return jsonify({k: v for k, v in store.read().items() if k != "admin"})


# --------------------------------------------------------------------------- #
# Serve the built React app (production: `npm run build` in /frontend)
# --------------------------------------------------------------------------- #
@app.get("/", defaults={"path": ""})
@app.get("/<path:path>")
def spa(path):
    if path.startswith("api/"):
        abort(404)
    if not FRONTEND_DIST.exists():
        return ("Frontend not built. Run the React dev server (npm run dev in /frontend) "
                "or build it with npm run build."), 200
    target = FRONTEND_DIST / path
    if path and target.is_file():
        return send_from_directory(FRONTEND_DIST, path)
    return send_from_directory(FRONTEND_DIST, "index.html")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"MobileHub running on http://localhost:{port}  (storage: {store.kind})")
    app.run(host="0.0.0.0", port=port, debug=os.environ.get("FLASK_DEBUG") == "1")
