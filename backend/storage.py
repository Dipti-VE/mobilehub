"""Storage backends for MobileHub.

* PostgresStore - used when DATABASE_URL is set (e.g. a free Neon database).
  Survives restarts and redeploys, so it is what you want on Render's free tier.
* FileStore     - used locally when DATABASE_URL is not set: data/db.json + uploads/.

Both expose the same small interface:
    read()                -> dict      the whole site document
    write()               -> context manager yielding the document; saved on normal
                             exit, discarded if an exception is raised inside
    put_file(name, data, content_type)
    get_file(name)        -> (bytes, content_type) | None
    iter_files()          -> iterator of (name, bytes, content_type)
"""
import json
import mimetypes
import os
import threading
from contextlib import contextmanager
from pathlib import Path


class FileStore:
    kind = "file"

    def __init__(self, data_dir: Path, upload_dir: Path, seed_factory):
        self.db_file = data_dir / "db.json"
        self.upload_dir = upload_dir
        self._lock = threading.RLock()
        data_dir.mkdir(parents=True, exist_ok=True)
        upload_dir.mkdir(parents=True, exist_ok=True)
        if not self.db_file.exists():
            self._save(seed_factory())

    def _save(self, db: dict) -> None:
        tmp = self.db_file.with_suffix(".tmp")
        tmp.write_text(json.dumps(db, indent=2, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, self.db_file)  # atomic: a crash never leaves a half-written file

    def read(self) -> dict:
        with self._lock:
            return json.loads(self.db_file.read_text(encoding="utf-8"))

    @contextmanager
    def write(self):
        with self._lock:
            db = self.read()
            yield db  # an exception here skips the save below
            self._save(db)

    def put_file(self, name: str, data: bytes, content_type: str) -> None:
        (self.upload_dir / name).write_bytes(data)

    def get_file(self, name: str):
        path = self.upload_dir / name
        if not path.is_file():
            return None
        return path.read_bytes(), mimetypes.guess_type(name)[0] or "application/octet-stream"

    def iter_files(self):
        for path in sorted(self.upload_dir.iterdir()):
            if path.is_file():
                yield path.name, path.read_bytes(), mimetypes.guess_type(path.name)[0] or "application/octet-stream"


class PostgresStore:
    kind = "postgres"

    SCHEMA = """
    CREATE TABLE IF NOT EXISTS site_data (
        id         integer PRIMARY KEY,
        doc        jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS uploads (
        name         text PRIMARY KEY,
        content_type text NOT NULL,
        data         bytea NOT NULL,
        created_at   timestamptz NOT NULL DEFAULT now()
    );
    """

    def __init__(self, url: str, seed_factory):
        from psycopg.types.json import Jsonb
        from psycopg_pool import ConnectionPool

        self._Jsonb = Jsonb
        # prepare_threshold=None keeps it compatible with poolers such as Neon's pgbouncer.
        # autocommit=True ensures queries don't leave idle transactions open in pgbouncer.
        # check= re-validates idle connections (Neon closes them when it scales to zero).
        self.pool = ConnectionPool(
            url, min_size=1, max_size=10, timeout=60.0, open=True,
            kwargs={"prepare_threshold": None, "autocommit": True},
            check=ConnectionPool.check_connection,
        )
        with self.pool.connection() as conn:
            conn.execute(self.SCHEMA)
            if conn.execute("SELECT 1 FROM site_data WHERE id = 1").fetchone() is None:
                conn.execute(
                    "INSERT INTO site_data (id, doc) VALUES (1, %s) ON CONFLICT (id) DO NOTHING",
                    (Jsonb(seed_factory()),),
                )

    def read(self) -> dict:
        with self.pool.connection() as conn:
            return conn.execute("SELECT doc FROM site_data WHERE id = 1").fetchone()[0]

    @contextmanager
    def write(self):
        # Row lock makes concurrent writers (threads or several workers) queue up safely.
        with self.pool.connection() as conn:
            with conn.transaction():
                db = conn.execute("SELECT doc FROM site_data WHERE id = 1 FOR UPDATE").fetchone()[0]
                yield db  # an exception here rolls the transaction back
                conn.execute(
                    "UPDATE site_data SET doc = %s, updated_at = now() WHERE id = 1",
                    (self._Jsonb(db),),
                )

    def put_file(self, name: str, data: bytes, content_type: str) -> None:
        with self.pool.connection() as conn:
            conn.execute(
                """INSERT INTO uploads (name, content_type, data) VALUES (%s, %s, %s)
                   ON CONFLICT (name) DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data""",
                (name, content_type, data),
            )

    def get_file(self, name: str):
        with self.pool.connection() as conn:
            row = conn.execute("SELECT data, content_type FROM uploads WHERE name = %s", (name,)).fetchone()
        return (bytes(row[0]), row[1]) if row else None

    def iter_files(self):
        with self.pool.connection() as conn:
            names = [r[0] for r in conn.execute("SELECT name FROM uploads ORDER BY name").fetchall()]
        for name in names:  # one at a time, so a big backup never loads every image at once
            found = self.get_file(name)
            if found:
                yield name, found[0], found[1]


def create_store(base_dir: Path, seed_factory):
    url = os.environ.get("DATABASE_URL", "").strip()
    if url:
        return PostgresStore(url, seed_factory)
    root = Path(os.environ["DATA_DIR"]) if os.environ.get("DATA_DIR") else base_dir
    return FileStore(root / "data", root / "uploads", seed_factory)
