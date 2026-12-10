"""Test transport for the headless React suite, using the actual local ASGI app."""

import base64
import json
import os
import sys
import tempfile
from fastapi.testclient import TestClient
from backend.main import app
from backend import database
from backend.market_accounts import password_key

if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        os.environ["BATIK_DATA_DIR"] = folder
        with TestClient(app) as client:
            if password := os.environ.get("BATIK_TEST_OPERATOR_PASSWORD"):
                salt = os.urandom(16)
                with database.connection() as db:
                    db.execute(
                        "INSERT INTO members VALUES (?,?,?,?,?)",
                        (
                            "qa-operator",
                            "Test operator",
                            "operator",
                            salt,
                            password_key(password, salt),
                        ),
                    )
            for line in sys.stdin:
                data = json.loads(line)
                try:
                    kwargs = {}
                    if "form" in data:
                        form = data["form"]
                        kwargs = {
                            "data": form["fields"],
                            "files": [
                                (
                                    f["key"],
                                    (
                                        f["name"],
                                        base64.b64decode(f["content"]),
                                        f["type"],
                                    ),
                                )
                                for f in form["files"]
                            ],
                        }
                    elif "body" in data:
                        kwargs = {"json": data["body"]}
                    res = client.request(
                        data["method"],
                        data["path"],
                        headers=data.get("headers"),
                        **kwargs,
                    )
                    body = (
                        res.json()
                        if res.headers.get("content-type", "").startswith(
                            "application/json"
                        )
                        else None
                    )
                    print(
                        json.dumps(
                            {"id": data["id"], "status": res.status_code, "body": body}
                        ),
                        flush=True,
                    )
                except Exception as exc:
                    print(
                        json.dumps(
                            {
                                "id": data["id"],
                                "status": 500,
                                "body": {"detail": str(exc)},
                            }
                        ),
                        flush=True,
                    )
