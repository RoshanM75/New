"""ASGI transport inside a dedicated browser worker. This module is never served by the hosted API."""

import anyio.to_thread
import httpx
import os
import secrets
import sqlite3
from fastapi import HTTPException, Request, Response

from backend import database as db
from backend.main import app
from backend.market_accounts import Credentials, issue_session, password_key
from backend.schemas import ShortText


async def in_this_worker(fn, *args, **kwargs):
    return fn(*args)


# Emscripten has one Python thread. Synchronous FastAPI handlers already run off the UI thread.
anyio.to_thread.run_sync = in_this_worker


class LocalOperator(Credentials):
    name: ShortText


@app.post("/api/market/local-operator", status_code=201)
def first_operator(data: LocalOperator, request: Request, response: Response):
    salt = secrets.token_bytes(16)
    with db.connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        if conn.execute("SELECT 1 FROM members WHERE role='operator'").fetchone():
            raise HTTPException(
                409, "This browser already has an operator. Use its existing sign-in."
            )
        try:
            conn.execute(
                "INSERT INTO members VALUES (?,?,?,?,?)",
                (
                    data.handle,
                    data.name,
                    "operator",
                    salt,
                    password_key(data.password, salt),
                ),
            )
        except sqlite3.IntegrityError as exc:
            raise HTTPException(409, "Choose a new operator handle.") from exc
        return issue_session(
            conn, {**data.model_dump(), "role": "operator"}, request, response
        )


async def dispatch(method, path, body, content_type, session):
    headers = {"X-Batik-Action": "1"}
    if content_type:
        headers["content-type"] = content_type
    if session:
        headers["cookie"] = "batik_member=" + session
    # Each request has its own cookie jar. Browser tabs keep their session keys separately.
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="https://local.batik"
    ) as client:
        res = await client.request(
            method, path, content=body.to_bytes(), headers=headers
        )
    return [
        res.status_code,
        res.headers.get("content-type", ""),
        res.headers.get("content-disposition", ""),
        res.headers.get("set-cookie", ""),
        res.content,
    ]
