"""Artist submissions, collaborator consent and curated catalogue access."""

import hashlib
import json
import os
import sqlite3
import uuid
from types import SimpleNamespace
from typing import Annotated, Literal

import numpy as np
from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile
from PIL import ImageOps
from pydantic import Field, ValidationError, model_validator

from . import database as db
from .classifier import classify
from .market_accounts import Artist, Handle, Operator, OptionalMember, now
from .market_art import decode_master, preview
from .schemas import Contract, ShortText
from .uploads import LIMIT

router = APIRouter(prefix="/api/market", tags=["Artist portfolio"])
WORK_COLUMNS = "id,owner,title,collection,region,sha256,terms,status,review_note,commission_bps,flagged"


def commission_rate():
    rate = int(os.environ.get("BATIK_COMMISSION_BPS", "1500"))
    if not 0 <= rate < 10000:
        raise ValueError("BATIK_COMMISSION_BPS must be between 0 and 9999.")
    return rate


class Terms(Contract):
    fee_minor: int = Field(ge=100, le=100_000_000)
    max_run: int = Field(ge=1, le=1_000_000)
    recolour: bool = False
    remix: bool = False
    training: bool = False
    include_source: bool = False
    exclusive: bool = False
    restricted: bool = False
    rights_note: ShortText


class Share(Contract):
    artist: Handle
    bps: int = Field(ge=1, le=10000)


class Listing(Contract):
    commission_bps: int = Field(ge=0, lt=10000, default=1500)
    collection: ShortText
    region: ShortText
    terms: Terms
    shares: list[Share] = Field(min_length=1, max_length=8)

    @model_validator(mode="after")
    def balanced(self):
        if sum(i.bps for i in self.shares) != 10000 or len(
            {i.artist for i in self.shares}
        ) != len(self.shares):
            raise ValueError("List each artist once and allocate exactly 100%.")
        if self.terms.exclusive and self.terms.remix:
            raise ValueError("An exclusive finished print must be offered on its own.")
        return self


class Edit(Listing):
    title: ShortText


class Review(Contract):
    decision: Literal["publish", "return"]
    note: Annotated[str, Field(min_length=3, max_length=500)]
    clearance: Annotated[str, Field(max_length=250)] = ""


class Consent(Contract):
    agreement_id: Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]


def get_work(conn, key):
    row = conn.execute("SELECT * FROM artworks WHERE id=?", (key,)).fetchone()
    if not row:
        raise HTTPException(404, "Artwork not found.")
    return row


def shares(conn, key):
    return [
        dict(row)
        for row in conn.execute(
            """SELECT s.artist, m.name, s.bps, s.accepted FROM artwork_shares s
           JOIN members m ON m.handle=s.artist WHERE work=? ORDER BY artist""",
            (key,),
        )
    ]


def participant(conn, row, member):
    return member and (
        member["role"] == "operator"
        or row["owner"] == member["handle"]
        or conn.execute(
            "SELECT 1 FROM artwork_shares WHERE work=? AND artist=?",
            (row["id"], member["handle"]),
        ).fetchone()
    )


def describe_work(conn, row, private=False):
    terms = json.loads(row["terms"])
    credits = shares(conn, row["id"])
    agreement = [
        row[k]
        for k in ("sha256", "title", "collection", "region", "terms", "commission_bps")
    ]
    agreement.extend((s["artist"], s["bps"]) for s in credits)
    terms["restricted"] = terms["restricted"] or bool(row["flagged"])
    if not private:
        terms.pop("rights_note")
    photos = [
        dict(r)
        for r in conn.execute(
            "SELECT kind, caption FROM listing_photos WHERE work=? ORDER BY kind",
            (row["id"],),
        )
    ]
    for photo in photos:
        photo["url"] = f"/api/market/works/{row['id']}/photos/{photo['kind']}"
    return {
        "photos": photos,
        "collection_id": hashlib.sha256(
            json.dumps([row["owner"], row["collection"]]).encode()
        ).hexdigest()[:24],
        "id": row["id"],
        "title": row["title"],
        "owner": row["owner"],
        "collection": row["collection"],
        "region": row["region"],
        "commission_bps": row["commission_bps"],
        "sha256": row["sha256"],
        "terms": terms,
        "status": row["status"],
        "review_note": row["review_note"] if private else "",
        "shares": credits
        if private
        else [{"artist": c["artist"], "name": c["name"]} for c in credits],
        "agreement_id": hashlib.sha256(json.dumps(agreement).encode()).hexdigest()
        if private
        else None,
        "image": f"/api/market/works/{row['id']}/preview",
    }


def checked_shares(conn, listing, owner):
    artists = {s.artist for s in listing.shares}
    if owner not in artists:
        raise HTTPException(422, "Include your account among the contributors.")
    for artist in artists:
        if not conn.execute(
            "SELECT 1 FROM members WHERE handle=? AND role='artist'", (artist,)
        ).fetchone():
            raise HTTPException(
                422,
                "Each contributor needs an artist account. Check the handle "
                + artist
                + ".",
            )


def save_shares(conn, key, listing, owner):
    conn.execute("DELETE FROM artwork_shares WHERE work=?", (key,))
    conn.executemany(
        "INSERT INTO artwork_shares VALUES (?,?,?,?)",
        [(key, s.artist, s.bps, s.artist == owner) for s in listing.shares],
    )


def metadata(raw):
    try:
        return Listing.model_validate_json(raw)
    except ValidationError as exc:
        raise HTTPException(422, exc.errors()[0]["msg"]) from exc


def file_bytes(file):
    raw = file.file.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise HTTPException(413, "Each file may be up to 3 MiB.")
    return raw


@router.post("/works", status_code=201)
def upload_collection(
    files: Annotated[list[UploadFile], File()],
    details: Annotated[str, Form()],
    member: Artist,
):
    listing = metadata(details)
    if listing.commission_bps != commission_rate():
        raise HTTPException(
            409, "The platform fee changed. Refresh the desk and review the new rate."
        )
    if not 1 <= len(files) <= 12:
        raise HTTPException(422, "Upload one to twelve artworks at a time.")
    items = []
    try:
        for upload in files:
            raw = file_bytes(upload)
            image, ext = decode_master(raw)
            title = (
                (upload.filename or "Untitled")
                .replace("\\", "/")
                .rsplit("/", 1)[-1]
                .rsplit(".", 1)[0]
                .strip()
            )
            items.append(
                (
                    uuid.uuid4().hex,
                    (title or "Untitled")[:120],
                    hashlib.sha256(raw).hexdigest(),
                    ext,
                    raw,
                    preview(image),
                )
            )
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    with db.connection() as conn:
        checked_shares(conn, listing, member["handle"])
        try:
            for key, title, digest, ext, raw, thumb in items:
                conn.execute(
                    """INSERT INTO artworks(id,owner,title,collection,region,sha256,extension,master,
                    preview,terms,commission_bps,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (
                        key,
                        member["handle"],
                        title,
                        listing.collection,
                        listing.region,
                        digest,
                        ext,
                        raw,
                        thumb,
                        listing.terms.model_dump_json(),
                        listing.commission_bps,
                        now(),
                    ),
                )
                save_shares(conn, key, listing, member["handle"])
        except sqlite3.IntegrityError as exc:
            raise HTTPException(
                409,
                "An original already exists in the portfolio system. The batch was not added.",
            ) from exc
        return [describe_work(conn, get_work(conn, item[0]), True) for item in items]


@router.put("/works/{key}")
def edit_work(key: str, data: Edit, member: Artist):
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = get_work(conn, key)
        if row["owner"] != member["handle"] or row["status"] != "draft":
            raise HTTPException(409, "Only the owner can edit a draft.")
        if data.commission_bps != row["commission_bps"]:
            raise HTTPException(409, "Use the commission agreed for this artwork.")
        checked_shares(conn, data, member["handle"])
        conn.execute(
            "UPDATE artworks SET title=?,collection=?,region=?,terms=? WHERE id=?",
            (
                data.title,
                data.collection,
                data.region,
                data.terms.model_dump_json(),
                key,
            ),
        )
        save_shares(conn, key, data, member["handle"])
        return describe_work(conn, get_work(conn, key), True)


@router.post("/works/{key}/consent")
def consent(key: str, data: Consent, member: Artist):
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = get_work(conn, key)
        if row["status"] not in ("draft", "review"):
            raise HTTPException(409, "The contributor agreement is closed.")
        if data.agreement_id != describe_work(conn, row, True)["agreement_id"]:
            raise HTTPException(
                409, "The offer changed. Refresh the desk and review the current split."
            )
        updated = conn.execute(
            "UPDATE artwork_shares SET accepted=1 WHERE work=? AND artist=?",
            (key, member["handle"]),
        )
        if not updated.rowcount:
            raise HTTPException(403, "Only a named contributor can accept their share.")
        return describe_work(conn, get_work(conn, key), True)


@router.post("/works/{key}/submit")
def submit(key: str, member: Artist):
    with db.connection() as conn:
        row = get_work(conn, key)
        if row["owner"] != member["handle"] or row["status"] != "draft":
            raise HTTPException(409, "Submit a draft you own.")
        image = decode_master(row["master"])[0]
        source = SimpleNamespace(
            id=key,
            name=row["title"],
            family="",
            kind="upload",
            restricted=json.loads(row["terms"])["restricted"],
        )
        _, _, guard = classify([source], [np.array(ImageOps.fit(image, (512, 512)))])
        # Recheck the exact draft after the image analysis, before changing its state.
        conn.execute("BEGIN IMMEDIATE")
        latest = get_work(conn, key)
        if any(
            latest[k] != row[k]
            for k in ("title", "terms", "status", "region", "collection")
        ):
            raise HTTPException(409, "This draft changed. Review it and submit again.")
        if any(not s["accepted"] for s in shares(conn, key)):
            raise HTTPException(
                409, "Each named artist must accept the split before submission."
            )
        conn.execute(
            "UPDATE artworks SET status='review',flagged=?,review_note=? WHERE id=?",
            (
                guard.is_restricted,
                guard.explanation if guard.is_restricted else "",
                key,
            ),
        )
        return describe_work(conn, get_work(conn, key), True)


@router.post("/works/{key}/review")
def review(key: str, data: Review, member: Operator):
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = get_work(conn, key)
        if row["status"] != "review":
            raise HTTPException(409, "This work is outside the review queue.")
        terms = json.loads(row["terms"])
        if (
            data.decision == "publish"
            and (row["flagged"] or terms["restricted"] or terms["exclusive"])
            and not data.clearance
        ):
            raise HTTPException(
                422, "Record the custodian or exclusivity authorisation reference."
            )
        conn.execute(
            "UPDATE artworks SET status=?,review_note=?,reviewer=? WHERE id=?",
            (
                "published" if data.decision == "publish" else "draft",
                " · ".join(filter(None, (data.note, data.clearance))),
                member["handle"],
                key,
            ),
        )
        return describe_work(conn, get_work(conn, key), True)


@router.post("/works/{key}/withdraw")
def withdraw(key: str, member: Artist):
    with db.connection() as conn:
        result = conn.execute(
            "UPDATE artworks SET status='withdrawn' WHERE id=? AND owner=? AND status='published'",
            (key, member["handle"]),
        )
        if not result.rowcount:
            raise HTTPException(409, "Choose a published work that you own.")
        return describe_work(conn, get_work(conn, key), True)


@router.get("/catalogue")
def catalogue():
    with db.connection() as conn:
        rows = conn.execute(f"""SELECT {WORK_COLUMNS}
            FROM artworks WHERE status='published' AND id NOT IN (SELECT work FROM exclusive_reservations)
            ORDER BY created_at DESC""")
        works = [describe_work(conn, row) for row in rows]
        available = {w["id"] for w in works}
        artists = {c["artist"] for w in works for c in w["shares"]}
        profiles = {
            p["handle"]: p["biography"]
            for p in conn.execute("SELECT * FROM artist_profiles")
            if p["handle"] in artists
        }
        stories = [
            dict(r)
            for r in conn.execute("""
           SELECT id,work,title,concept,making,result,published_at
           FROM published_stories ORDER BY published_at DESC""")
            if r["work"] in available
        ]
        return {
            "commission_bps": commission_rate(),
            "works": works,
            "profiles": profiles,
            "stories": stories,
        }


@router.get("/works/{key}/preview")
def artwork_preview(key: str, member: OptionalMember):
    with db.connection() as conn:
        row = get_work(conn, key)
        if row["status"] != "published" and not participant(conn, row, member):
            raise HTTPException(404, "Artwork not found.")
        return Response(
            row["preview"],
            media_type="image/png",
            headers={"Cache-Control": "private, no-store"},
        )
