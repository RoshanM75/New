import hashlib
import io
import json
import re
import shutil
import tempfile
import uuid
import zipfile
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated

import httpx
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from PIL import Image
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool

from . import database as db
from . import (
    market_accounts,
    market_orders,
    market_portfolio,
    market_quotes,
    market_showcase,
)
from .adapters import RendererError, configured_adapter
from .classifier import classify
from .schemas import (
    Generate,
    Generation,
    HistoryItem,
    ManufacturingSpec,
    Swatch,
    UploadInfo,
)
from .uploads import LIMIT, normalize
from .vision_pipeline import SIZE, recolour_assets, write_assets


@asynccontextmanager
async def lifespan(app):
    market_portfolio.commission_rate()
    db.initialize()
    yield


app = FastAPI(
    title="BatikFoundation Textile Studio",
    version="1.0",
    lifespan=lifespan,
    docs_url=None,
    openapi_url="/api/openapi.json",
    redoc_url=None,
)
for market_router in (
    market_accounts.router,
    market_portfolio.router,
    market_orders.router,
    market_showcase.router,
    market_quotes.router,
):
    app.include_router(market_router)


@app.middleware("http")
async def market_requests(request: Request, call_next):
    if not request.url.path.startswith("/api/market/"):
        return await call_next(request)
    if (
        request.method not in {"GET", "HEAD", "OPTIONS"}
        and request.headers.get("X-Batik-Action") != "1"
    ):
        return JSONResponse(
            {"detail": "Submit this action from the licensing desk."}, status_code=403
        )
    response = await call_next(request)
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.get("/api/health")
def health():
    return {"status": "ready", "engine": configured_adapter().version}


@app.get("/api/swatches", response_model=list[Swatch])
def archive():
    return db.swatches()


def swatch_or_404(key: str) -> Swatch:
    swatch = db.get_swatch(key)
    if not swatch:
        raise HTTPException(404, "Unknown swatch.")
    return swatch


@app.get("/api/swatches/{key}/image")
def swatch_image(key: str):
    return FileResponse(db.image_path(swatch_or_404(key)), media_type="image/png")


def store_upload(info: UploadInfo, body: bytes):
    normalized = normalize(body)
    key = "up-" + uuid.uuid4().hex
    with Image.open(io.BytesIO(normalized)) as im:
        small = im.resize((96, 96)).quantize(colors=4)
        counts = sorted(small.getcolors(), reverse=True)
        palette = small.getpalette()
        colors = [
            "#" + "".join(f"{v:02X}" for v in palette[3 * i : 3 * i + 3])
            for _, i in counts
        ]
    swatch = Swatch(
        id=key,
        accession="UP." + key[3:13].upper(),
        name=info.name,
        region=info.region,
        country=info.country,
        family="Uncatalogued upload",
        description="Operator-supplied visual context.",
        source_url=None,
        source_title="Local upload",
        palette=colors,
        credit=", ".join(c.artisan for c in info.credits),
        restricted=info.restricted,
        cultural_note="Use and contributor information supplied by the uploader.",
        kind="upload",
        rights_basis=info.usage,
        credits=info.credits,
        image_url=f"/api/swatches/{key}/image",
        sha256=hashlib.sha256(normalized).hexdigest(),
    )
    path = db.image_path(swatch)
    try:
        path.write_bytes(normalized)
        with db.connection() as conn:
            db.save_swatch(conn, swatch)
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return swatch


@app.post("/api/swatches", response_model=Swatch, status_code=201)
async def upload(file: Annotated[UploadFile, File()], metadata: Annotated[str, Form()]):
    try:
        info = UploadInfo.model_validate_json(metadata)
        body = await file.read(LIMIT + 1)
        if len(body) > LIMIT:
            raise HTTPException(413, "Upload limit is 3 MiB.")
        return await run_in_threadpool(store_upload, info, body)
    except (ValueError, ValidationError) as exc:
        raise HTTPException(422, str(exc)) from exc
    finally:
        await file.close()


@app.get("/api/generations", response_model=list[HistoryItem])
def generations(limit: int = Query(40, ge=1, le=200)):
    return db.history(limit)


def retrieve(key: str) -> Generation:
    result = db.get_generation(key)
    if not result:
        raise HTTPException(404, "Unknown generation.")
    return result


@app.get("/api/generations/{key}", response_model=Generation)
def generation(key: str):
    return retrieve(key)


def build(plan: Generate) -> Generation:
    sources = [swatch_or_404(k) for k in plan.swatch_ids]
    adapter = configured_adapter()
    # Include reference pixels, metadata and calibration library in cache identity.
    refs = [s.sha256 for s in db.swatches() if s.kind == "study"]
    identity = [
        adapter.version,
        "spec-1.0.1",
        plan.model_dump(),
        [s.model_dump() for s in sources],
        refs,
    ]
    digest = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
    key = "bf-" + digest[:24]
    parent = db.data_dir() / "generations"
    final = parent / key
    if (final / "manufacturing.json").exists():
        return db.record_generation(
            Generation.model_validate_json((final / "manufacturing.json").read_bytes())
        )
    folder = Path(tempfile.mkdtemp(prefix=".work-", dir=parent))
    try:
        images = []
        for s in sources:
            with Image.open(db.image_path(s)) as im:
                images.append(np.asarray(im.convert("RGB")))
        classification, calibration, guard = classify(sources, images)
        if plan.recolour_of:
            original = parent / plan.recolour_of
            if not (original / "manufacturing.json").exists():
                # The instant Pages proof lives in the read-only application bundle.
                original = Path(__file__).resolve().parents[1] / "reference"
            spec = original / "manufacturing.json"
            if not spec.exists():
                raise ValueError("Open the original proof before applying a colourway.")
            base_proof = Generation.model_validate_json(spec.read_bytes())
            edits = {"colours", "recolour_of"}
            if base_proof.id != plan.recolour_of or base_proof.constraints.model_dump(
                exclude=edits
            ) != plan.model_dump(exclude=edits):
                raise ValueError(
                    "Generate your composition before changing its colours."
                )
            layers, rewards = recolour_assets(
                folder, key, plan, original, base_proof.layers
            )
        else:
            rendered = adapter.render(images, plan)
            layers, rewards = write_assets(folder, key, plan, rendered)
        ok = (
            rewards.seam_pass
            and rewards.wax_pass is not False
            and rewards.containment_pass is not False
        )
        base = f"/api/generations/{key}"
        result = Generation(
            schema_version="1.0",
            id=key,
            created_at=datetime.now(UTC).isoformat(),
            constraints=plan,
            source_names=[s.name for s in sources],
            adapter=adapter.version,
            tile_size_px=SIZE,
            motif_classification=classification,
            calibration=calibration,
            cultural_guardrail=guard,
            verifiable_rewards=rewards,
            decision="sample_ready" if ok and not guard.is_restricted else "review",
            manufacturing=ManufacturingSpec(
                repeat_width_mm=plan.motif_scale_mm,
                repeat_height_mm=plan.motif_scale_mm,
                nominal_dpi=round(SIZE * 25.4 / plan.motif_scale_mm, 2),
                working_space="sRGB",
                quantization_space="CIELAB D65",
                proposed_reserve_bath=len(layers) if rewards.wax_applicable else None,
                repeat_file="repeat.png",
                wax_mask_file="wax-mask.png",
                channel_files=[
                    url.rsplit("/", 1)[-1]
                    for layer in layers
                    for url in (layer.svg_url, layer.mask_url, layer.overlay_url)
                ],
                process_note=(
                    "The final channel marks the proposed cloth reserve. A maker sets wax and dye order after a strike-off."
                    if rewards.wax_applicable
                    else "Digital textile print. Wax diagnostics are advisory only. Apply the mill's device profile and obtain a color proof."
                ),
            ),
            layers=layers,
            attribution=db.allocate(sources),
            repeat_url=base + "/assets/repeat.png",
            wax_mask_url=base + "/assets/wax-mask.png",
            bundle_url=base + "/bundle",
        )
        (folder / "manufacturing.json").write_text(result.model_dump_json(indent=2))
        (folder / "provenance.json").write_text(
            json.dumps([s.model_dump() for s in sources], ensure_ascii=False, indent=2)
        )
        with zipfile.ZipFile(
            folder / "bundle.zip", "w", compression=zipfile.ZIP_DEFLATED
        ) as z:
            for path in sorted(folder.iterdir()):
                if path.name != "bundle.zip":
                    z.write(path, path.name)
        try:
            folder.rename(final)
        except OSError:
            if not (final / "bundle.zip").exists():
                raise
            result = Generation.model_validate_json(
                (final / "manufacturing.json").read_bytes()
            )
        return db.record_generation(result)
    finally:
        shutil.rmtree(folder, ignore_errors=True)


@app.post("/api/generations", response_model=Generation)
def generate(plan: Generate):
    try:
        return build(plan)
    except (httpx.HTTPError, RendererError) as exc:
        raise HTTPException(
            502, "The configured GPU endpoint did not complete the request."
        ) from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@app.get("/api/generations/{key}/bundle")
def bundle(key: str):
    result = retrieve(key)
    return FileResponse(
        db.data_dir() / "generations" / result.id / "bundle.zip",
        media_type="application/zip",
        filename=f"BatikFoundation-{result.id}.zip",
    )


@app.get("/api/generations/{key}/assets/{name}")
def asset(key: str, name: str):
    result = retrieve(key)
    pattern = r"(repeat|wax-mask|bath-0[1-6](-mask)?)\.png|bath-0[1-6]\.svg|manufacturing\.json|provenance\.json"
    if not re.fullmatch(pattern, name):
        raise HTTPException(404, "Unknown asset.")
    path = db.data_dir() / "generations" / result.id / name
    if not path.is_file():
        raise HTTPException(404, "Unknown asset.")
    return FileResponse(path)
