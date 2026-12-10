"""Verify the optional renderer's HTTP payload without needing GPU hardware."""

import base64
import io
import json
from unittest import TestCase
from unittest.mock import patch

import httpx
import numpy as np
from PIL import Image

from backend.adapters import EndpointAdapter, RendererError
from backend.schemas import Generate


class NeuralAdapterContract(TestCase):
    def test_conditioning_and_returned_png(self):
        source = np.full((36, 36, 3), 128, np.uint8)
        plan = Generate(swatch_ids=["parang-kusumo"])

        def render(request):
            payload = json.loads(request.content)
            with Image.open(
                io.BytesIO(base64.b64decode(payload["context_png_base64"][0]))
            ) as uploaded:
                np.testing.assert_array_equal(np.array(uploaded), source)
            self.assertEqual(payload["constraints"], plan.model_dump())
            size = payload["size_px"]
            encoded = io.BytesIO()
            Image.new("RGB", (size, size), "#21334c").save(encoded, format="PNG")
            return httpx.Response(200, content=encoded.getvalue())

        adapter = EndpointAdapter("http://renderer.test/render", "model-r1")
        with httpx.Client(transport=httpx.MockTransport(render)) as service:
            with patch("backend.adapters.httpx.stream", side_effect=service.stream):
                self.assertEqual(adapter.render([source], plan).shape, (512, 512, 3))
        with httpx.Client(
            transport=httpx.MockTransport(
                lambda _: httpx.Response(200, content=b"empty")
            )
        ) as service:
            with patch("backend.adapters.httpx.stream", side_effect=service.stream):
                with self.assertRaises(RendererError):
                    adapter.render([source], plan)
