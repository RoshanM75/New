"""Optional server-selected HTTP adapter for a self-hosted neural renderer."""

import base64
import io
import os

import httpx
import numpy as np
from PIL import Image

from .schemas import Generate
from .vision_pipeline import (
    SIZE,
    ProceduralAdapter,
    SynthesisAdapter,
    symmetric_edge_blend,
)


class RendererError(RuntimeError):
    """The configured endpoint returned unusable image data."""


class EndpointAdapter:
    def __init__(self, endpoint: str, version: str):
        self.endpoint, self.version = endpoint, "gpu-http/" + version

    def render(self, images: list[np.ndarray], plan: Generate) -> np.ndarray:
        references = []
        for img in images:
            data = io.BytesIO()
            Image.fromarray(img).save(data, format="PNG")
            references.append(base64.b64encode(data.getvalue()).decode("ascii"))
        payload = {
            "context_png_base64": references,
            "constraints": plan.model_dump(
                exclude={"layout", "density", "rotation", "colours", "recolour_of"}
            ),
            "size_px": SIZE,
        }
        with httpx.stream("POST", self.endpoint, json=payload, timeout=45) as res:
            res.raise_for_status()
            body = bytearray()
            for chunk in res.iter_bytes():
                body.extend(chunk)
                if len(body) > 8 * 1024 * 1024:
                    raise RendererError("The renderer returned an oversized image.")
        try:
            with Image.open(io.BytesIO(body)) as im:
                if im.format != "PNG" or im.size != (SIZE, SIZE):
                    raise RendererError(
                        "Renderer must return the requested square PNG."
                    )
                return symmetric_edge_blend(np.asarray(im.convert("RGB")))
        except (OSError, Image.DecompressionBombError) as exc:
            raise RendererError("The renderer did not return a readable PNG.") from exc


def configured_adapter() -> SynthesisAdapter:
    url = os.getenv("BATIK_GPU_ENDPOINT")
    if not url:
        return ProceduralAdapter()
    revision = os.getenv("BATIK_GPU_REVISION")
    if not revision:
        raise RuntimeError(
            "Set BATIK_GPU_REVISION to the endpoint's model and configuration revision."
        )
    return EndpointAdapter(url, revision)
