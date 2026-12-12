"""Package only application code, public seed art, and an instant reference proof."""

import hashlib
import importlib.metadata
import json
import os
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from pages_runtime import prepare as prepare_runtime

from backend import database
from backend.classifier import calibrated_model
from backend.main import build
from backend.schemas import Generate


def emit():
    output = Path(sys.argv[1])
    prepare_runtime()
    database.initialize()
    rows, scaler, model, temp, report = calibrated_model()
    fitted = {
        "classes": [s.id for s in rows],
        "mean": scaler.mean_.tolist(),
        "scale": scaler.scale_.tolist(),
        "coef": model.coef_.tolist(),
        "intercept": model.intercept_.tolist(),
        "temperature": temp,
        "report": report.model_dump(),
    }
    files = {"model.json": json.dumps(fitted).encode()}
    backend = ROOT / "backend"
    for p in [
        *backend.glob("*.py"),
        backend / "licensing.sql",
        backend / "assets/swatches/catalog.json",
        *sorted((backend / "assets/swatches").glob("*.png")),
    ]:
        if p.name != "make_specimens.py":
            files[str(p.relative_to(ROOT))] = p.read_bytes()
    files["bridge.py"] = (ROOT / "frontend/pages-site/bridge.py").read_bytes()
    for package in ("defusedxml", "python-multipart"):
        dist = importlib.metadata.distribution(package)
        for item in dist.files:
            native = str(item)
            if (
                native.endswith(".py")
                and ".dist-info/" not in native
                and not native.startswith("..")
            ) or "LICENSE" in native:
                files[native] = Path(dist.locate_file(item)).read_bytes()

    def pack(name, contents):
        with zipfile.ZipFile(output / name, "w", zipfile.ZIP_DEFLATED) as archive:
            for key, body in sorted(contents.items()):
                entry = zipfile.ZipInfo(key, (2026, 1, 1, 0, 0, 0))
                archive.writestr(entry, body, compress_type=zipfile.ZIP_DEFLATED)

    proof = build(Generate(swatch_ids=["kawung-beton"], density=2))
    folder = database.data_dir() / "generations" / proof.id
    pack(
        "reference.zip",
        {p.name: p.read_bytes() for p in folder.iterdir() if p.name != "bundle.zip"},
    )
    for item in [folder / "manufacturing.json", *folder.glob("bath-*-mask.png")]:
        files["reference/" + item.name] = item.read_bytes()
    pack("engine.zip", files)
    meta = {
        "id": proof.id,
        "constraints": proof.constraints.model_dump(),
        "catalogue": [s.model_dump() for s in database.swatches()],
        "engineHash": hashlib.sha256((output / "engine.zip").read_bytes()).hexdigest(),
        "proofHash": hashlib.sha256(
            (output / "reference.zip").read_bytes()
        ).hexdigest(),
    }
    (output / "build.json").write_text(json.dumps(meta))


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as empty:
        os.environ["BATIK_DATA_DIR"] = empty
        os.environ.pop("BATIK_GPU_ENDPOINT", None)
        os.environ.pop("BATIK_FROZEN_MODEL", None)
        emit()
