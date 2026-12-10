"""Test transport for the headless React suite, using the actual local ASGI app."""

import base64
import json
import os
import sys
import tempfile
from fastapi.testclient import TestClient
from backend.main import app

if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        os.environ["BATIK_DATA_DIR"] = folder
        with TestClient(app) as client:
            for line in sys.stdin:
                data = json.loads(line)
                try:
                    kwargs = {}
                    if "multipart" in data:
                        f = data["multipart"]
                        kwargs = {
                            "data": {"metadata": f["metadata"]},
                            "files": {
                                "file": (
                                    f["name"],
                                    base64.b64decode(f["file"]),
                                    f["type"],
                                )
                            },
                        }
                    elif "body" in data:
                        kwargs = {"json": data["body"]}
                    res = client.request(data["method"], data["path"], **kwargs)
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
