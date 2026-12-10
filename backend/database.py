"""One local SQLite ledger and immutable, content-addressed generation records."""

from collections.abc import Iterator
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import sqlite3

from .schemas import Attribution, Credit, Generation, HistoryItem, Swatch

BASE = Path(__file__).resolve().parent
ARCHIVE = BASE / "assets" / "swatches"


def data_dir() -> Path:
    return Path(os.environ.get("BATIK_DATA_DIR", str(BASE / "data"))).resolve()


@contextmanager
def connection() -> Iterator[sqlite3.Connection]:
    db = sqlite3.connect(data_dir() / "ledger.sqlite3", timeout=30)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize() -> None:
    folder = data_dir()
    for name in ["uploads", "generations"]:
        (folder / name).mkdir(parents=True, exist_ok=True)
    with connection() as db:
        db.execute("PRAGMA journal_mode = WAL")
        db.executescript("""
            CREATE TABLE IF NOT EXISTS swatches(
                id TEXT PRIMARY KEY, accession TEXT NOT NULL UNIQUE, record TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS swatch_credits(
                swatch_id TEXT REFERENCES swatches(id), artisan TEXT, basis_points INTEGER NOT NULL,
                PRIMARY KEY(swatch_id, artisan));
            CREATE TABLE IF NOT EXISTS generations(
                id TEXT PRIMARY KEY, created_at TEXT NOT NULL, record TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS generation_credits(
                generation_id TEXT REFERENCES generations(id), source_id TEXT REFERENCES swatches(id),
                artisan TEXT, basis_points INTEGER NOT NULL,
                PRIMARY KEY(generation_id, source_id, artisan));
        """)
        db.executescript((BASE / "licensing.sql").read_text())
        for item in json.loads((ARCHIVE / "catalog.json").read_text()):
            key = item["id"]
            payload = (ARCHIVE / f"{key}.png").read_bytes()
            item["sha256"] = hashlib.sha256(payload).hexdigest()
            swatch = Swatch(
                **item,
                kind="study",
                rights_basis="procedural_study",
                credits=[Credit(artisan=item["credit"], basis_points=10000)],
                image_url=f"/api/swatches/{key}/image",
            )
            save_swatch(db, swatch)


def save_swatch(db: sqlite3.Connection, swatch: Swatch) -> None:
    db.execute(
        """INSERT INTO swatches VALUES (?,?,?) ON CONFLICT(id) DO UPDATE
               SET accession=excluded.accession, record=excluded.record""",
        (swatch.id, swatch.accession, swatch.model_dump_json()),
    )
    db.execute("DELETE FROM swatch_credits WHERE swatch_id=?", (swatch.id,))
    db.executemany(
        "INSERT INTO swatch_credits VALUES (?,?,?)",
        [(swatch.id, c.artisan, c.basis_points) for c in swatch.credits],
    )


def swatches() -> list[Swatch]:
    with connection() as db:
        return [
            Swatch.model_validate_json(row[0])
            for row in db.execute("SELECT record FROM swatches ORDER BY accession")
        ]


def get_swatch(key: str) -> Swatch | None:
    with connection() as db:
        row = db.execute("SELECT record FROM swatches WHERE id=?", (key,)).fetchone()
    return Swatch.model_validate_json(row[0]) if row else None


def image_path(swatch: Swatch) -> Path:
    root = ARCHIVE if swatch.kind == "study" else data_dir() / "uploads"
    return root / f"{swatch.id}.png"


def allocate(sources: list[Swatch]) -> list[Attribution]:
    """Equal weight per source. Largest remainders preserve exactly 100 percent."""
    portions = [
        (s, c, divmod(c.basis_points, len(sources))) for s in sources for c in s.credits
    ]
    remaining = 10000 - sum(pair[2][0] for pair in portions)
    bonus = set(
        sorted(range(len(portions)), key=lambda i: -portions[i][2][1])[:remaining]
    )
    return [
        Attribution(
            source_id=s.id,
            accession=s.accession,
            artwork_sha256=s.sha256,
            artisan=c.artisan,
            rights_basis=s.rights_basis,
            share_bps=share + (i in bonus),
        )
        for i, (s, c, (share, _)) in enumerate(portions)
    ]


def get_generation(key: str) -> Generation | None:
    with connection() as db:
        row = db.execute("SELECT record FROM generations WHERE id=?", (key,)).fetchone()
    return Generation.model_validate_json(row[0]) if row else None


def record_generation(result: Generation) -> Generation:
    with connection() as db:
        inserted = db.execute(
            "INSERT OR IGNORE INTO generations VALUES (?,?,?)",
            (result.id, result.created_at, result.model_dump_json()),
        ).rowcount
        if inserted:
            db.executemany(
                "INSERT INTO generation_credits VALUES (?,?,?,?)",
                [
                    (result.id, a.source_id, a.artisan, a.share_bps)
                    for a in result.attribution
                ],
            )
        return Generation.model_validate_json(
            db.execute(
                "SELECT record FROM generations WHERE id=?", (result.id,)
            ).fetchone()[0]
        )


def history(limit: int = 40) -> list[HistoryItem]:
    with connection() as db:
        rows = db.execute(
            "SELECT record FROM generations ORDER BY created_at DESC, id DESC LIMIT ?",
            (limit,),
        )
        return [
            HistoryItem.model_validate(
                {
                    k: v
                    for k, v in json.loads(row[0]).items()
                    if k in HistoryItem.model_fields
                }
            )
            for row in rows
        ]
