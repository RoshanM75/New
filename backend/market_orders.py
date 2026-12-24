"""Buyer sheets, scoped licences and manually reconciled maker earnings."""

import json
import secrets
import sqlite3
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile
from pydantic import Field, model_validator

from . import database as db
from .market_accounts import (
    Buyer,
    BuyerOrOperator,
    Handle,
    Operator,
    ProductionMember,
    SignedInMember,
    now,
)
from .market_art import fabric_photo, prepared_plate, production_zip
from .market_portfolio import (
    WORK_COLUMNS,
    describe_work,
    file_bytes,
    get_work,
    shares,
)
from .schemas import Contract, Identifier, Method, ShortText

router = APIRouter(prefix="/api/market", tags=["Buyer sheets and settlement"])


class Brief(Contract):
    request_id: Annotated[str, Field(pattern=r"^[A-Za-z0-9-]{12,64}$")]
    work_ids: list[Identifier] = Field(min_length=1, max_length=3)
    mode: Literal["finished", "remix"] = "finished"
    project: ShortText
    use: ShortText
    territory: ShortText
    units: int = Field(ge=1, le=1_000_000)
    method: Method
    scale_mm: int = Field(ge=20, le=150)
    garment: Literal["kemeja", "kebaya", "tunic"] = "kemeja"
    workshop: Handle | None = None

    @model_validator(mode="after")
    def valid_selection(self):
        if len(set(self.work_ids)) != len(self.work_ids) or (
            self.mode == "finished" and len(self.work_ids) != 1
        ):
            raise ValueError(
                "Use one finished design or select distinct sources for a remix."
            )
        return self


class Approval(Contract):
    option: int = Field(ge=0, le=2)
    name: ShortText


class Receipt(Contract):
    reference: ShortText
    amount_minor: int = Field(ge=0, le=300_000_000)
    clearance: Annotated[str, Field(max_length=250)] = ""


def check_available(conn, rows, brief):
    for row in rows:
        terms = json.loads(row["terms"])
        reserved = conn.execute(
            "SELECT 1 FROM exclusive_reservations WHERE work=?", (row["id"],)
        ).fetchone()
        if row["status"] != "published" or reserved:
            raise HTTPException(
                409, "An artwork is no longer available for a new licence."
            )
        if brief.units > terms["max_run"]:
            raise HTTPException(
                422,
                f"The permitted run for {row['title']} is {terms['max_run']} units.",
            )
        if brief.mode == "remix" and not terms["remix"]:
            raise HTTPException(
                422, f"{row['title']} is offered as a finished design only."
            )


def split_fee(net, credits):
    portions = [(s, *divmod(net * s["bps"], 10000)) for s in credits]
    remaining = net - sum(base for _, base, _ in portions)
    ranked = sorted(portions, key=lambda p: (-p[2], p[0]["artist"]))
    return [
        {**s, "amount_minor": base + (index < remaining)}
        for index, (s, base, _) in enumerate(ranked)
    ]


def quote(conn, rows, options):
    sources = []
    for row in rows:
        terms = json.loads(row["terms"])
        fee = terms["fee_minor"]
        commission = (fee * row["commission_bps"] + 5000) // 10000
        sources.append(
            {
                "work_id": row["id"],
                "title": row["title"],
                "collection": row["collection"],
                "region": row["region"],
                "sha256": row["sha256"],
                "fee_minor": fee,
                "platform_minor": commission,
                "commission_bps": row["commission_bps"],
                "exclusive": terms["exclusive"],
                "include_source": terms.get("include_source", False),
                "restricted": terms["restricted"] or bool(row["flagged"]),
                "max_run": terms["max_run"],
                "remix_permitted": terms["remix"],
                "recolour_permitted": terms["recolour"],
                "credits": split_fee(fee - commission, shares(conn, row["id"])),
            }
        )
    return {
        "sources": sources,
        "options": options,
        "currency": "MYR",
        "total_minor": sum(s["fee_minor"] for s in sources),
        "platform_minor": sum(s["platform_minor"] for s in sources),
    }


def sheet_row(conn, key, shared=False):
    column = "share_code" if shared else "id"
    row = conn.execute(
        "SELECT * FROM buyer_sheets WHERE " + column + "=?", (key,)
    ).fetchone()
    if not row:
        raise HTTPException(404, "Buyer sheet not found.")
    return row


def can_read(row, member):
    return member["role"] == "operator" or member["handle"] in (
        row["buyer"],
        row["workshop"],
    )


def sheet_view(conn, row, shared=False, *, workshop=False):
    brief = json.loads(row["brief"])
    result = {
        "id": row["id"],
        "brief": {
            k: v for k, v in brief.items() if k not in ("request_id", "workshop")
        },
        "quote": json.loads(row["snapshot"]),
        "state": row["state"],
        "choice": row["choice"],
        "signed_by": row["signed_by"],
        "created_at": row["created_at"],
        "approved_at": row["approved_at"],
        "paid_at": row["paid_at"],
    }
    if shared or workshop:
        # Contributors appear by name on team copies. Internal splits stay with the desk.
        for src in result["quote"]["sources"]:
            src["credits"] = [{"name": c["name"]} for c in src["credits"]]
    if not shared:
        result.update(
            buyer=row["buyer"],
            workshop=row["workshop"],
            share_code=row["share_code"],
            samples=[
                dict(s)
                for s in conn.execute(
                    "SELECT id,author,verdict,note,created_at,(SELECT id FROM published_stories p WHERE p.sample=fabric_samples.id) AS story_id FROM fabric_samples WHERE sheet=? ORDER BY created_at DESC",
                    (row["id"],),
                )
            ],
        )
    if workshop:
        result.pop("share_code", None)
    return result


@router.post("/sheets", status_code=201)
def create_sheet(brief: Brief, member: Buyer):
    with db.connection() as conn:

        def replay():
            row = conn.execute(
                "SELECT * FROM buyer_sheets WHERE buyer=? AND request_id=?",
                (member["handle"], brief.request_id),
            ).fetchone()
            if row and json.loads(row["brief"]) != brief.model_dump():
                raise HTTPException(
                    409, "This request identifier already belongs to another brief."
                )
            return sheet_view(conn, row) if row else None

        existing = replay()
        if existing:
            return existing
        if (
            brief.workshop
            and not conn.execute(
                "SELECT 1 FROM members WHERE handle=? AND role='workshop'",
                (brief.workshop,),
            ).fetchone()
        ):
            raise HTTPException(422, "Check the assigned workshop's account handle.")
        rows = [get_work(conn, key) for key in brief.work_ids]
        check_available(conn, rows, brief)
        try:
            image, labels, options, plates, size = prepared_plate(
                rows, brief, all(json.loads(r["terms"])["recolour"] for r in rows)
            )
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        conn.execute("BEGIN IMMEDIATE")
        existing = replay()
        if existing:
            return existing
        rows = [get_work(conn, key) for key in brief.work_ids]
        check_available(conn, rows, brief)
        return store_sheet(
            conn,
            uuid.uuid4().hex,
            member["handle"],
            brief,
            rows,
            (image, labels, options, plates, size),
        )


def store_sheet(conn, key, buyer, brief, rows, prepared):
    """One transaction captures an immutable quote, its masks and the approval link."""
    image, labels, options, plates, size = prepared
    snapshot = quote(conn, rows, options)
    snapshot["size_px"] = size
    conn.execute(
        """INSERT INTO buyer_sheets(id,buyer,workshop,share_code,request_id,brief,snapshot,created_at)
                    VALUES (?,?,?,?,?,?,?,?)""",
        (
            key,
            buyer,
            brief.workshop,
            secrets.token_urlsafe(32),
            brief.request_id,
            brief.model_dump_json(),
            json.dumps(snapshot),
            now(),
        ),
    )
    conn.executemany(
        "INSERT INTO sheet_sources VALUES (?,?)", [(key, r["id"]) for r in rows]
    )
    conn.execute("INSERT INTO sheet_art VALUES (?,?,?)", (key, image, labels))
    conn.executemany(
        "INSERT INTO sheet_plates VALUES (?,?,?)",
        [(key, i, plate) for i, plate in enumerate(plates)],
    )
    return sheet_view(conn, sheet_row(conn, key))


@router.get("/review/{code}")
def shared_sheet(code: str):
    with db.connection() as conn:
        row = sheet_row(conn, code, True)
        if row["state"] == "cancelled":
            raise HTTPException(410, "This buyer sheet was cancelled.")
        return sheet_view(conn, row, True)


@router.get("/review/{code}/plates/{option}")
def plate(code: str, option: int):
    with db.connection() as conn:
        row = sheet_row(conn, code, True)
        data = conn.execute(
            "SELECT preview FROM sheet_plates WHERE sheet=? AND option=?",
            (row["id"], option),
        ).fetchone()
        if not data or row["state"] == "cancelled":
            raise HTTPException(404, "Preview not found.")
        return Response(
            data[0],
            media_type="image/png",
            headers={"Cache-Control": "private, no-store"},
        )


@router.post("/review/{code}/approve")
def approve(code: str, data: Approval):
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = sheet_row(conn, code, True)
        if row["state"] != "draft":
            if (
                row["state"] in ("invoiced", "paid")
                and row["choice"] == data.option
                and row["signed_by"] == data.name
            ):
                return sheet_view(conn, row, True)
            raise HTTPException(409, "This sheet is already closed for approval.")
        brief = Brief.model_validate_json(row["brief"])
        rows = [get_work(conn, k) for k in brief.work_ids]
        check_available(conn, rows, brief)
        snapshot = json.loads(row["snapshot"])
        if data.option >= len(snapshot["options"]):
            raise HTTPException(422, "Select an available colourway.")
        for src in snapshot["sources"]:
            if src["exclusive"]:
                conn.execute(
                    "INSERT INTO exclusive_reservations VALUES (?,?)",
                    (src["work_id"], row["id"]),
                )
        conn.execute(
            "UPDATE buyer_sheets SET state='invoiced', choice=?, signed_by=?, approved_at=? WHERE id=?",
            (data.option, data.name, now(), row["id"]),
        )
        return sheet_view(conn, sheet_row(conn, row["id"]), True)


@router.post("/sheets/{key}/cancel")
def cancel(key: str, member: BuyerOrOperator):
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = sheet_row(conn, key)
        if not can_read(row, member) or row["state"] not in ("draft", "invoiced"):
            raise HTTPException(
                409,
                "Only an open, unpaid sheet can be cancelled by its buyer or operator.",
            )
        conn.execute("UPDATE buyer_sheets SET state='cancelled' WHERE id=?", (key,))
        conn.execute("DELETE FROM exclusive_reservations WHERE sheet=?", (key,))
        return sheet_view(conn, sheet_row(conn, key))


@router.post("/sheets/{key}/settle")
def settle(key: str, data: Receipt, member: Operator):
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = sheet_row(conn, key)
        quote_data = json.loads(row["snapshot"])
        if data.amount_minor != quote_data["total_minor"]:
            raise HTTPException(
                422, "The cleared amount must match the approved licence fee."
            )
        if row["state"] == "paid" and row["payment_ref"] == data.reference:
            return sheet_view(conn, row)
        if row["state"] != "invoiced":
            raise HTTPException(409, "Only an approved, unpaid licence can be settled.")
        restricted = any(s["restricted"] for s in quote_data["sources"])
        if restricted and not data.clearance:
            raise HTTPException(
                422, "Record the custodian's clearance for this production use."
            )
        try:
            conn.execute(
                """UPDATE buyer_sheets SET state='paid', payment_ref=?, paid_at=?,
                            payment_operator=?, use_clearance=? WHERE id=?""",
                (data.reference, now(), member["handle"], data.clearance, key),
            )
        except sqlite3.IntegrityError as exc:
            raise HTTPException(
                409, "That payment reference belongs to another licence."
            ) from exc
        totals = {}
        for src in quote_data["sources"]:
            for credit in src["credits"]:
                totals[credit["artist"]] = (
                    totals.get(credit["artist"], 0) + credit["amount_minor"]
                )
        conn.executemany(
            "INSERT INTO earnings(sheet,artist,amount_minor) VALUES (?,?,?)",
            [(key, artist, amount) for artist, amount in totals.items()],
        )
        return sheet_view(conn, sheet_row(conn, key))


@router.post("/sheets/{key}/payout/{artist}")
def payout(key: str, artist: str, data: Receipt, member: Operator):
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT * FROM earnings WHERE sheet=? AND artist=?", (key, artist)
        ).fetchone()
        if not row:
            raise HTTPException(404, "Earning not found.")
        if row["amount_minor"] != data.amount_minor:
            raise HTTPException(
                422, "The transfer must match the artist's recorded share."
            )
        if row["payout_ref"] and row["payout_ref"] != data.reference:
            raise HTTPException(409, "A payout reference is already recorded.")
        if not row["payout_ref"]:
            try:
                conn.execute(
                    "UPDATE earnings SET payout_ref=?, paid_at=?, operator=? WHERE sheet=? AND artist=?",
                    (data.reference, now(), member["handle"], key, artist),
                )
            except sqlite3.IntegrityError as exc:
                raise HTTPException(
                    409, "That transfer reference belongs to another earning."
                ) from exc
        return {"recorded": True}


@router.get("/sheets/{key}/bundle")
def download(key: str, member: ProductionMember):
    with db.connection() as conn:
        row = sheet_row(conn, key)
        if not can_read(row, member) or row["state"] != "paid":
            raise HTTPException(
                403,
                "A settled licence and an assigned production account are required.",
            )
        info = sheet_view(conn, row, workshop=member["role"] == "workshop")
        receipt = {
            k: info[k]
            for k in (
                "id",
                "buyer",
                "brief",
                "quote",
                "choice",
                "signed_by",
                "approved_at",
                "paid_at",
            )
        }
        receipt["approved_colourway"] = info["quote"]["options"][row["choice"]]["name"]
        receipt["payment_reference"] = row["payment_ref"]
        art = conn.execute("SELECT * FROM sheet_art WHERE sheet=?", (key,)).fetchone()
        original = None
        # Only the signed offer can grant source-file access. Older offers
        # include manufacturing files but do not grant this separate right.
        if (
            info["brief"]["mode"] == "finished"
            and row["choice"] == 0
            and info["quote"]["sources"][0].get("include_source") is True
        ):
            original = get_work(conn, info["brief"]["work_ids"][0])
        option = info["quote"]["options"][row["choice"]]
    blob = production_zip(receipt, art, option, original)
    return Response(
        blob,
        media_type="application/zip",
        headers={
            "Cache-Control": "private, no-store",
            "Content-Disposition": f'attachment; filename="SEASIGN-Licence-{key[:8]}.zip"',
        },
    )


@router.post("/sheets/{key}/samples", status_code=201)
def sample(
    key: str,
    verdict: Annotated[Literal["accepted", "revise"], Form()],
    note: Annotated[str, Form(min_length=1, max_length=500)],
    photo: Annotated[UploadFile, File()],
    member: ProductionMember,
):
    with db.connection() as conn:
        row = sheet_row(conn, key)
        if not can_read(row, member) or row["state"] == "cancelled":
            raise HTTPException(403, "This account cannot add a sample to this sheet.")
        try:
            image = fabric_photo(file_bytes(photo))
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        if not note.strip():
            raise HTTPException(422, "Enter the workshop's observation.")
        conn.execute("BEGIN IMMEDIATE")
        row = sheet_row(conn, key)
        if row["state"] == "cancelled":
            raise HTTPException(409, "This sheet was cancelled.")
        conn.execute(
            "INSERT INTO fabric_samples VALUES (?,?,?,?,?,?,?)",
            (
                uuid.uuid4().hex,
                key,
                member["handle"],
                verdict,
                note.strip(),
                image,
                now(),
            ),
        )
        return sheet_view(conn, row, workshop=member["role"] == "workshop")


@router.get("/sheets/{key}/samples/{sample_id}")
def sample_photo(key: str, sample_id: str, member: SignedInMember):
    with db.connection() as conn:
        if not can_read(sheet_row(conn, key), member):
            raise HTTPException(403, "This account is outside the production team.")
        row = conn.execute(
            "SELECT photo FROM fabric_samples WHERE sheet=? AND id=?", (key, sample_id)
        ).fetchone()
        if not row:
            raise HTTPException(404, "Sample not found.")
        return Response(
            row[0],
            media_type="image/jpeg",
            headers={"Cache-Control": "private, no-store"},
        )


@router.get("/desk")
def desk(member: SignedInMember):
    with db.connection() as conn:
        name, role = member["handle"], member["role"]
        select = f"SELECT {WORK_COLUMNS} FROM artworks "
        if role == "operator":
            works = conn.execute(select + "WHERE status='review' ORDER BY created_at")
            orders = conn.execute("SELECT * FROM buyer_sheets ORDER BY created_at DESC")
        else:
            works = conn.execute(
                select
                + "WHERE id IN (SELECT work FROM artwork_shares WHERE artist=?) ORDER BY created_at DESC",
                (name,),
            )
            orders = conn.execute(
                "SELECT * FROM buyer_sheets WHERE buyer=? OR workshop=? ORDER BY created_at DESC",
                (name, name),
            )
        query = """SELECT e.sheet,e.artist,e.amount_minor,e.payout_ref,e.paid_at AS payout_date,
                          s.brief,s.snapshot,s.paid_at FROM earnings e JOIN buyer_sheets s ON e.sheet=s.id"""
        rows = (
            conn.execute(query + " ORDER BY s.paid_at DESC")
            if role == "operator"
            else conn.execute(
                query + " WHERE e.artist=? ORDER BY s.paid_at DESC", (name,)
            )
        )
        earnings = []
        for item in rows:
            brief = json.loads(item["brief"])
            source_list = [
                s["title"]
                for s in json.loads(item["snapshot"])["sources"]
                if any(c["artist"] == item["artist"] for c in s["credits"])
            ]
            earnings.append(
                {
                    "sheet": item["sheet"],
                    "artist": item["artist"],
                    "amount_minor": item["amount_minor"],
                    "payout_ref": item["payout_ref"],
                    "payout_date": item["payout_date"],
                    "earned_at": item["paid_at"],
                    "project": brief["project"],
                    "use": brief["use"],
                    "units": brief["units"],
                    "works": source_list,
                }
            )
        return {
            "works": [describe_work(conn, w, True) for w in works],
            "sheets": [
                sheet_view(conn, r, workshop=role == "workshop") for r in orders
            ],
            "earnings": earnings,
        }
