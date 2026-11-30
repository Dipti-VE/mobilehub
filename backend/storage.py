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
        import time
        import psycopg
        from psycopg.types.json import Jsonb

        self.url = url
        self._psycopg = psycopg
        self._Jsonb = Jsonb
        self._cache = None
        self._cache_time = 0
        self._lock = threading.RLock()

        with self._connect() as conn:
            conn.execute(self.SCHEMA)
            if conn.execute("SELECT 1 FROM site_data WHERE id = 1").fetchone() is None:
                conn.execute(
                    "INSERT INTO site_data (id, doc) VALUES (1, %s) ON CONFLICT (id) DO NOTHING",
                    (self._Jsonb(seed_factory()),),
                )
            row = conn.execute("SELECT doc FROM site_data WHERE id = 1").fetchone()
            if row:
                self._cache = row[0]
                self._cache_time = time.time()

    def _connect(self):
        import time
        last_err = None
        for attempt in range(4):
            try:
                return self._psycopg.connect(
                    self.url,
                    autocommit=True,
                    prepare_threshold=None,
                    connect_timeout=20,
                )
            except Exception as e:
                last_err = e
                time.sleep(1 + attempt)
        raise last_err

    def read(self) -> dict:
        import time
        with self._lock:
            # Return memory cache if fresh (< 30 seconds)
            if self._cache is not None and (time.time() - self._cache_time) < 30:
                return self._cache
            try:
                with self._connect() as conn:
                    row = conn.execute("SELECT doc FROM site_data WHERE id = 1").fetchone()
                    if row:
                        self._cache = row[0]
                        self._cache_time = time.time()
                        return self._cache
            except Exception:
                # If database is waking up or slow, return cached data smoothly
                if self._cache is not None:
                    return self._cache
                raise
            return self._cache

    @contextmanager
    def write(self):
        import time
        with self._lock:
            with self._connect() as conn:
                with conn.transaction():
                    db = conn.execute("SELECT doc FROM site_data WHERE id = 1 FOR UPDATE").fetchone()[0]
                    yield db
                    conn.execute(
                        "UPDATE site_data SET doc = %s, updated_at = now() WHERE id = 1",
                        (self._Jsonb(db),),
                    )
                    self._cache = db
                    self._cache_time = time.time()

    def put_file(self, name: str, data: bytes, content_type: str) -> None:
        with self._connect() as conn:
            conn.execute(
                """INSERT INTO uploads (name, content_type, data) VALUES (%s, %s, %s)
                   ON CONFLICT (name) DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data""",
                (name, content_type, data),
            )

    def get_file(self, name: str):
        with self._connect() as conn:
            row = conn.execute("SELECT data, content_type FROM uploads WHERE name = %s", (name,)).fetchone()
        return (bytes(row[0]), row[1]) if row else None

    def iter_files(self):
        with self._connect() as conn:
            names = [r[0] for r in conn.execute("SELECT name FROM uploads ORDER BY name").fetchall()]
        for name in names:
            found = self.get_file(name)
            if found:
                yield name, found[0], found[1]


def create_store(base_dir: Path, seed_factory):
    url = os.environ.get("DATABASE_URL", "").strip()
    if url:
        return PostgresStore(url, seed_factory)
    root = Path(os.environ["DATA_DIR"]) if os.environ.get("DATA_DIR") else base_dir
    return FileStore(root / "data", root / "uploads", seed_factory)
