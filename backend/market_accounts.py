"""Pilot identities shared by the portfolio, buying desk and settlement ledger."""

import hashlib
import hmac
import os
import secrets
import sqlite3
import time
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import Field, StringConstraints

from . import database as db
from .schemas import Contract, ShortText

router = APIRouter(prefix="/api/market", tags=["Artist licensing"])
Handle = Annotated[str, Field(pattern=r"^[a-z0-9][a-z0-9_-]{2,39}$")]
COOKIE = "batik_member"
SESSION_SECONDS = 7 * 24 * 3600


def now():
    return datetime.now(UTC).isoformat()


class Credentials(Contract):
    handle: Handle
    password: Annotated[
        str, StringConstraints(strip_whitespace=False, min_length=10, max_length=128)
    ]


class Registration(Credentials):
    name: ShortText
    role: Literal["artist", "buyer", "workshop"]


def password_key(password, salt):
    return hashlib.scrypt(
        password.encode(), salt=salt, n=2**15, r=8, p=1, dklen=32, maxmem=64 * 1024**2
    )


def token_hash(value):
    return hashlib.sha256(value.encode()).hexdigest()


def public_member(row):
    return {k: row[k] for k in ("handle", "name", "role")}


def current(request: Request):
    cookie = request.cookies.get(COOKIE)
    if cookie:
        with db.connection() as conn:
            row = conn.execute(
                """SELECT m.* FROM members m JOIN member_sessions s ON s.handle=m.handle
                   WHERE s.token_hash=? AND s.expires>?""",
                (token_hash(cookie), int(time.time())),
            ).fetchone()
            if row:
                return public_member(row)
    return None


OptionalMember = Annotated[dict | None, Depends(current)]


def require(*roles):
    def check(member: OptionalMember):
        if not member:
            raise HTTPException(401, "Sign in to continue.")
        if roles and member["role"] not in roles:
            raise HTTPException(403, "This action requires a different account role.")
        return member

    return check


Artist = Annotated[dict, Depends(require("artist"))]
Buyer = Annotated[dict, Depends(require("buyer"))]
Operator = Annotated[dict, Depends(require("operator"))]
BuyerOrOperator = Annotated[dict, Depends(require("buyer", "operator"))]
ProductionMember = Annotated[dict, Depends(require("buyer", "workshop", "operator"))]
SignedInMember = Annotated[dict, Depends(require())]


def issue_session(conn, account, request, response):
    raw = secrets.token_urlsafe(32)
    conn.execute("DELETE FROM member_sessions WHERE expires<=?", (int(time.time()),))
    old = request.cookies.get(COOKIE)
    if old:
        conn.execute(
            "DELETE FROM member_sessions WHERE token_hash=?", (token_hash(old),)
        )
    conn.execute(
        "INSERT INTO member_sessions VALUES (?,?,?)",
        (token_hash(raw), account["handle"], int(time.time()) + SESSION_SECONDS),
    )
    secure = (
        os.getenv("BATIK_COOKIE_SECURE", "").lower() in {"true", "1"}
        or request.url.scheme == "https"
    )
    response.set_cookie(
        COOKIE,
        raw,
        httponly=True,
        secure=secure,
        samesite="strict",
        max_age=SESSION_SECONDS,
        path="/api/market",
    )
    response.headers["Cache-Control"] = "no-store"
    return public_member(account)


@router.get("/session")
def session(member: OptionalMember):
    return {"member": member}


@router.post("/register", status_code=201)
def register(data: Registration, request: Request, response: Response):
    salt = secrets.token_bytes(16)
    key = password_key(data.password, salt)
    with db.connection() as conn:
        try:
            conn.execute(
                "INSERT INTO members VALUES (?,?,?,?,?)",
                (data.handle, data.name, data.role, salt, key),
            )
        except sqlite3.IntegrityError as exc:
            raise HTTPException(409, "That account handle is already in use.") from exc
        return issue_session(conn, data.model_dump(), request, response)


@router.post("/login")
def login(data: Credentials, request: Request, response: Response):
    with db.connection() as conn:
        row = conn.execute(
            "SELECT * FROM members WHERE handle=?", (data.handle,)
        ).fetchone()
        actual = password_key(data.password, row["salt"] if row else bytes(16))
        if not row or not hmac.compare_digest(actual, row["password_hash"]):
            raise HTTPException(401, "Check your handle and password.")
        return issue_session(conn, row, request, response)


@router.post("/logout")
def logout(request: Request, response: Response):
    with db.connection() as conn:
        conn.execute(
            "DELETE FROM member_sessions WHERE token_hash=?",
            (token_hash(request.cookies.get(COOKIE, "")),),
        )
    response.delete_cookie(COOKIE, path="/api/market")
    return {"signed_out": True}


def main():
    """Create a dedicated operator locally, without enabling public role escalation."""
    import argparse
    from getpass import getpass

    from pydantic import TypeAdapter

    parser = argparse.ArgumentParser(description="Create a licensing operator")
    parser.add_argument("handle", help="New operator's login handle")
    parser.add_argument("name", help="Operator's display name")
    args = parser.parse_args()
    handle = TypeAdapter(Handle).validate_python(args.handle)
    name = TypeAdapter(ShortText).validate_python(args.name.strip())
    password = getpass("New password (10–128 characters): ")
    Credentials(handle=handle, password=password)
    if password != getpass("Repeat password: "):
        parser.exit(1, "Passwords differ.\n")
    salt = secrets.token_bytes(16)
    db.initialize()
    with db.connection() as conn:
        try:
            conn.execute(
                "INSERT INTO members VALUES (?,?,?,?,?)",
                (handle, name, "operator", salt, password_key(password, salt)),
            )
        except sqlite3.IntegrityError:
            parser.exit(1, "Choose a new handle for the dedicated operator account.\n")
    print("Operator created.")


if __name__ == "__main__":
    main()
