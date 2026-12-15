"""Guest enquiries and the shared order view on the existing proof ledger."""

import hmac
import json
import secrets
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import Field

from . import database as db
from .market_accounts import (
    Buyer,
    Handle,
    Operator,
    OptionalMember,
    SignedInMember,
    now,
    token_hash,
)
from .market_art import prepared_plate
from .market_orders import Brief, check_available, sheet_row, sheet_view, store_sheet
from .market_portfolio import get_work
from .schemas import Contract, Identifier, Method, ShortText

router = APIRouter(prefix="/api/market", tags=["Quotes and shared orders"])
Token = Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]


class Visit(Contract):
    view_id: Token


class Enquiry(Contract):
    work: Identifier
    view_id: Token | None = None
    secret: Token
    contact: ShortText
    email: Annotated[str, Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    project: ShortText
    use: ShortText
    territory: ShortText
    units: int = Field(ge=1, le=1_000_000)
    method: Method
    scale_mm: int = Field(ge=20, le=150)
    garment: Literal["kemeja", "kebaya", "tunic"]


class Access(Contract):
    secret: Token | None = None


class Assignment(Contract):
    workshop: Handle


class Decline(Contract):
    reason: ShortText


@router.post("/works/{key}/view")
def view(key: str, data: Visit):
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        work = conn.execute(
            """SELECT 1 FROM artworks a WHERE a.id=? AND status='published'
                            AND NOT EXISTS (SELECT 1 FROM exclusive_reservations r WHERE r.work=a.id)""",
            (key,),
        ).fetchone()
        if not work:
            raise HTTPException(404, "Design unavailable.")
        conn.execute(
            "INSERT OR IGNORE INTO design_views VALUES (?,?,?)",
            (data.view_id, key, now()),
        )
    return {"recorded": True}


@router.post("/quotes", status_code=201)
def request_quote(data: Enquiry, member: OptionalMember):
    private = token_hash(data.secret)
    payload = data.model_dump(exclude={"secret", "view_id", "contact", "email", "work"})
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        replay = conn.execute(
            "SELECT * FROM quote_requests WHERE guest_hash=?", (private,)
        ).fetchone()
        if replay:
            if (
                replay["work"],
                replay["email"],
                replay["contact"],
                json.loads(replay["brief"]),
            ) != (data.work, data.email, data.contact, payload):
                raise HTTPException(
                    409, "This order link already has a different brief."
                )
            return {"id": replay["id"], "guest": replay["buyer"] is None}
        work = get_work(conn, data.work)
        key = uuid.uuid4().hex
        brief = Brief(**payload, work_ids=[data.work], request_id="guest-" + key)
        check_available(conn, [work], brief)
        buyer = member["handle"] if member and member["role"] == "buyer" else None
        # A missing view beacon never blocks a quote or invents a visit.
        conn.execute(
            """INSERT INTO quote_requests(id,work,buyer,guest_hash,contact,email,brief,requested_at,view_id)
          VALUES(?,?,?,?,?,?,?,?,(SELECT id FROM design_views WHERE id=? AND work=?))""",
            (
                key,
                data.work,
                buyer,
                private,
                data.contact,
                data.email,
                json.dumps(payload),
                now(),
                data.view_id,
                data.work,
            ),
        )
        return {"id": key, "guest": buyer is None}


def enquiry(conn, key):
    row = conn.execute("SELECT * FROM quote_requests WHERE id=?", (key,)).fetchone()
    if not row:
        raise HTTPException(404, "Order unavailable.")
    return row


def holder(row, secret):
    return bool(
        secret
        and not row["buyer"]
        and hmac.compare_digest(row["guest_hash"], token_hash(secret))
    )


def summary(conn, row):
    work = conn.execute(
        "SELECT title,terms FROM artworks WHERE id=?", (row["work"],)
    ).fetchone()
    sheet = sheet_row(conn, row["sheet"]) if row["sheet"] else None
    latest = conn.execute(
        "SELECT verdict FROM fabric_samples WHERE sheet=? ORDER BY created_at DESC LIMIT 1",
        (row["sheet"],),
    ).fetchone()
    state = (
        sheet["state"] if sheet else ("declined" if row["declined"] else "requested")
    )
    return {
        "id": row["id"],
        "title": work["title"],
        "work": row["work"],
        "state": state,
        "requested_at": row["requested_at"],
        "brief": json.loads(row["brief"]),
        "sample": latest[0] if latest else None,
        "total_minor": json.loads(sheet["snapshot"])["total_minor"]
        if sheet
        else json.loads(work["terms"])["fee_minor"],
    }


@router.get("/orders")
def orders(member: SignedInMember):
    with db.connection() as conn:
        handle = member["handle"]
        rows = conn.execute(
            """SELECT q.* FROM quote_requests q LEFT JOIN buyer_sheets s ON s.id=q.sheet
            WHERE ?='operator' OR q.buyer=? OR s.workshop=? OR EXISTS(
               SELECT 1 FROM artwork_shares a WHERE a.work=q.work AND a.artist=? AND a.accepted=1
            ) ORDER BY q.requested_at DESC""",
            (member["role"], handle, handle, handle),
        )
        return [summary(conn, r) for r in rows]


@router.post("/orders/{key}/open")
def open_order(key: str, data: Access, member: OptionalMember):
    with db.connection() as conn:
        row = enquiry(conn, key)
        name = member["handle"] if member else None
        sheet = sheet_row(conn, row["sheet"]) if row["sheet"] else None
        if member and member["role"] == "operator":
            role = "operator"
        elif name and name == row["buyer"]:
            role = "buyer"
        elif name and sheet and sheet["workshop"] == name:
            role = "workshop"
        elif (
            name
            and conn.execute(
                "SELECT 1 FROM artwork_shares WHERE work=? AND artist=? AND accepted=1",
                (row["work"], name),
            ).fetchone()
        ):
            role = "artist"
        elif holder(row, data.secret):
            role = "guest"
        else:
            raise HTTPException(
                404,
                "Order unavailable. Sign in as a participant or use the private order link.",
            )
        result = {**summary(conn, row), "role": role, "declined": row["declined"]}
        if role == "operator":
            result.update(contact=row["contact"], email=row["email"])
        if sheet and role != "artist":
            if role == "guest":
                result["approval_code"] = sheet["share_code"]
            else:
                result["sheet"] = sheet_view(conn, sheet, workshop=role == "workshop")
        if role == "artist":
            result.pop("declined", None)
        return result


@router.post("/orders/{key}/claim")
def claim(key: str, data: Access, member: Buyer):
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = enquiry(conn, key)
        if not holder(row, data.secret):
            raise HTTPException(
                404, "Use the original private order link before attaching this order."
            )
        conn.execute(
            "UPDATE quote_requests SET buyer=? WHERE id=?", (member["handle"], key)
        )
        if row["sheet"]:
            conn.execute(
                "UPDATE buyer_sheets SET buyer=? WHERE id=?",
                (member["handle"], row["sheet"]),
            )
            conn.execute(
                "DELETE FROM members WHERE handle=? AND role='guest'", ("guest:" + key,)
            )
        return {"id": key}


@router.post("/orders/{key}/decline")
def decline(key: str, data: Decline, member: Operator):
    with db.connection() as conn:
        changed = conn.execute(
            "UPDATE quote_requests SET declined=? WHERE id=? AND declined IS NULL AND sheet IS NULL",
            (data.reason, key),
        )
        if not changed.rowcount:
            raise HTTPException(409, "Only an open enquiry can be declined.")
        return {"id": key}


@router.post("/orders/{key}/issue")
def issue(key: str, data: Assignment, member: Operator):
    with db.connection() as conn:
        row = enquiry(conn, key)
        if row["declined"]:
            raise HTTPException(409, "This enquiry has been declined.")
        if row["sheet"]:
            return {"id": key}
        work = get_work(conn, row["work"])
        brief = Brief(
            **json.loads(row["brief"]),
            work_ids=[row["work"]],
            request_id="guest-" + key,
            workshop=data.workshop,
        )
        check_available(conn, [work], brief)
        try:
            prepared = prepared_plate(
                [work], brief, json.loads(work["terms"])["recolour"]
            )
        except ValueError as e:
            raise HTTPException(422, str(e)) from e
        conn.execute("BEGIN IMMEDIATE")
        row = enquiry(conn, key)
        if row["sheet"] or row["declined"]:
            raise HTTPException(409, "The enquiry changed. Refresh this order.")
        if not conn.execute(
            "SELECT 1 FROM members WHERE role='workshop' AND handle=?",
            (data.workshop,),
        ).fetchone():
            raise HTTPException(422, "Use a registered workshop handle.")
        work = get_work(conn, row["work"])
        check_available(conn, [work], brief)
        buyer = row["buyer"]
        if not buyer:
            # Legacy sheets require a buyer FK. This guest contact cannot log in:
            # the namespace is outside the account handle grammar and has no password.
            buyer = "guest:" + key
            conn.execute(
                "INSERT INTO members VALUES (?,?,?,?,?)",
                (buyer, row["contact"], "guest", secrets.token_bytes(16), b""),
            )
        store_sheet(conn, key, buyer, brief, [work], prepared)
        conn.execute("UPDATE quote_requests SET sheet=? WHERE id=?", (key, key))
        return {"id": key}


@router.get("/funnel")
def funnel(member: Operator):
    with db.connection() as conn:
        # Count distinct view IDs at each step. Never trust client-reported sales.
        return [
            dict(row)
            for row in conn.execute("""
          SELECT a.id,a.title,
             (SELECT COUNT(*) FROM design_views v WHERE v.work=a.id) AS views,
             COUNT(q.id) AS requests,
             COUNT(DISTINCT q.view_id) AS quoted_views,
             COUNT(DISTINCT CASE WHEN s.state='paid' THEN q.view_id END) AS paid_views,
             SUM(CASE WHEN s.state='paid' THEN 1 ELSE 0 END) AS paid
          FROM artworks a LEFT JOIN quote_requests q ON q.work=a.id LEFT JOIN buyer_sheets s ON s.id=q.sheet
          WHERE a.status IN ('published','withdrawn')
          GROUP BY a.id ORDER BY views DESC,a.title""")
        ]
