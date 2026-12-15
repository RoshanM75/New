"""Public profiles, approved editorial photographs and physical sample stories."""

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile
from pydantic import Field

from . import database as db
from .market_accounts import Artist, Operator, OptionalMember, now
from .market_art import fabric_photo
from .market_portfolio import file_bytes, get_work, participant
from .schemas import Contract, ShortText

router = APIRouter(prefix="/api/market", tags=["Artist collection"])
PhotoKind = Literal["cloth", "wax", "garment"]
Paragraph = Annotated[str, Field(min_length=1, max_length=800)]


class Biography(Contract):
    biography: Annotated[str, Field(max_length=600)]


@router.get("/profile")
def profile(member: Artist):
    with db.connection() as conn:
        row = conn.execute(
            "SELECT biography FROM artist_profiles WHERE handle=?", (member["handle"],)
        ).fetchone()
        return {"biography": row[0] if row else ""}


@router.put("/profile")
def save_profile(data: Biography, member: Artist):
    with db.connection() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO artist_profiles VALUES (?,?)",
            (member["handle"], data.biography),
        )
        return data


@router.post("/works/{key}/photos/{kind}")
def attach(
    key: str,
    kind: PhotoKind,
    member: Artist,
    caption: Annotated[str, Form(min_length=1, max_length=150)],
    authorised: Annotated[bool, Form()],
    photo: Annotated[UploadFile, File()],
):
    if not authorised or not caption.strip():
        raise HTTPException(
            422, "Confirm permission for public display and add a caption."
        )
    try:
        jpeg = fabric_photo(file_bytes(photo))
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = get_work(conn, key)
        if row["status"] != "draft" or row["owner"] != member["handle"]:
            raise HTTPException(403, "Only the owner can add photos to a draft.")
        conn.execute(
            "INSERT OR REPLACE INTO listing_photos VALUES (?,?,?,?,?,?)",
            (key, kind, jpeg, caption.strip(), member["handle"], now()),
        )
        return {"kind": kind, "caption": caption.strip()}


def public_photo(content):
    return Response(
        content, media_type="image/jpeg", headers={"Cache-Control": "private, no-store"}
    )


@router.get("/works/{key}/photos/{kind}")
def get_photo(key: str, kind: PhotoKind, member: OptionalMember):
    with db.connection() as conn:
        work = get_work(conn, key)
        photo = conn.execute(
            "SELECT photo FROM listing_photos WHERE work=? AND kind=?", (key, kind)
        ).fetchone()
        if not photo or (
            work["status"] != "published" and not participant(conn, work, member)
        ):
            raise HTTPException(404, "Photo unavailable.")
        return public_photo(photo[0])


class SampleStory(Contract):
    title: ShortText
    concept: Paragraph
    making: Paragraph
    result: Paragraph
    permission_ref: ShortText
    authorised: Literal[True]


@router.post("/sheets/{key}/samples/{sample}/story")
def publish_story(key: str, sample: str, data: SampleStory, member: Operator):
    # Never expose original job notes, contacts, approval links or permission references.
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            """
          SELECT w.id FROM artworks w JOIN sheet_sources ss ON w.id=ss.work
          JOIN buyer_sheets s ON s.id=ss.sheet JOIN fabric_samples f ON f.sheet=s.id
          WHERE s.id=? AND f.id=? AND s.state='paid' AND f.verdict='accepted'
          AND w.status='published' AND json_extract(s.brief,'$.mode')='finished'
          AND NOT EXISTS(SELECT 1 FROM exclusive_reservations x WHERE x.work=w.id)
          AND EXISTS(SELECT 1 FROM listing_photos p WHERE p.work=w.id AND p.kind='cloth')
          AND f.created_at=(SELECT MAX(created_at) FROM fabric_samples WHERE sheet=s.id)
        """,
            (key, sample),
        ).fetchone()
        if not row:
            raise HTTPException(
                409,
                "Use the latest accepted sample from a paid, available finished design with a cloth photo.",
            )
        existing = conn.execute(
            "SELECT id FROM published_stories WHERE sample=?", (sample,)
        ).fetchone()
        story = existing[0] if existing else uuid.uuid4().hex
        conn.execute(
            "INSERT OR REPLACE INTO published_stories VALUES (?,?,?,?,?,?,?,?,?,?)",
            (
                story,
                sample,
                row[0],
                data.title,
                data.concept,
                data.making,
                data.result,
                data.permission_ref,
                member["handle"],
                now(),
            ),
        )
        return {"id": story}


@router.delete("/sheets/{key}/samples/{sample}/story")
def hide_story(key: str, sample: str, member: Operator):
    with db.connection() as conn:
        conn.execute(
            "DELETE FROM published_stories WHERE sample=? AND EXISTS(SELECT 1 FROM fabric_samples WHERE id=? AND sheet=?)",
            (sample, sample, key),
        )
        return {"published": False}


@router.get("/stories/{key}/photo")
def story_photo(key: str):
    with db.connection() as conn:
        row = conn.execute(
            """SELECT f.photo FROM published_stories p
          JOIN fabric_samples f ON f.id=p.sample JOIN artworks w ON w.id=p.work
          WHERE p.id=? AND w.status='published'
          AND NOT EXISTS(SELECT 1 FROM exclusive_reservations x WHERE x.work=w.id)""",
            (key,),
        ).fetchone()
        if not row:
            raise HTTPException(404, "Sample story unavailable.")
        return public_photo(row[0])
