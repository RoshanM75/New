"""Run with python -m unittest discover -s backend/tests from the repo root."""

import hashlib
import io
import json
import os
import tempfile
import unittest
import zipfile
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import cairosvg
import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

from backend import database
from backend.classifier import calibrated_model
from backend.main import app
from backend.schemas import Generate, Generation
from backend.vision_pipeline import (
    containment,
    polygon_path,
    seam_quality,
    wax_measurements,
)


def pixels(blob, mode):
    with Image.open(io.BytesIO(blob)) as im:
        return np.array(im.convert(mode))


class StudioAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.TemporaryDirectory()
        cls.env = patch.dict(
            os.environ, {"BATIK_DATA_DIR": cls.dir.name, "LOKY_MAX_CPU_COUNT": "2"}
        )
        cls.env.start()
        calibrated_model.cache_clear()
        cls.session = TestClient(app)
        cls.http = cls.session.__enter__()
        cls.plan = {
            "swatch_ids": ["kawung-beton", "mega-mendung"],
            "method": "mill_digital",
            "max_dye_baths": 4,
            "motif_scale_mm": 80,
            "seed": 21,
        }
        resp = cls.http.post("/api/generations", json=cls.plan)
        if resp.status_code != 200:
            raise AssertionError(resp.text)
        cls.proof = resp.json()

    @classmethod
    def tearDownClass(cls):
        cls.session.__exit__(None, None, None)
        calibrated_model.cache_clear()
        cls.env.stop()
        cls.dir.cleanup()

    def test_catalog_and_calibration(self):
        rows = self.http.get("/api/swatches").json()
        studies = {s["id"]: s for s in rows if s["kind"] == "study"}
        self.assertEqual(len(studies), 12)
        self.assertEqual(len({s["accession"] for s in studies.values()}), 12)
        for row in studies.values():
            image = self.http.get(row["image_url"])
            self.assertEqual(image.status_code, 200)
            self.assertEqual(hashlib.sha256(image.content).hexdigest(), row["sha256"])
            self.assertTrue(
                row["profile_types"] and row["crafts"] and row["source_url"]
            )
        self.assertEqual(studies["peranakan-buketan"]["accession"], "BF.005")
        self.assertEqual(studies["awan-larat"]["profile_types"], ["Shared motif"])
        self.assertIn("Songket weaving", studies["bunga-cengkih"]["crafts"])
        motif_families = {
            s["family"]
            for s in studies.values()
            if {"Shared motif", "Batik motif"}.intersection(s["profile_types"])
        }
        self.assertEqual(len(motif_families), 8)
        r = Generation.model_validate(self.proof)
        self.assertEqual(r.constraints, Generate(**self.plan))
        self.assertEqual(r.calibration.evaluation_count, 12 * len(motif_families))
        self.assertTrue(0 <= r.calibration.multiclass_brier <= 2)
        for src in r.constraints.swatch_ids:
            probs = [
                c.probability for c in r.motif_classification if c.source_id == src
            ]
            self.assertEqual(len(probs), len(motif_families))
            self.assertEqual(
                {c.motif for c in r.motif_classification if c.source_id == src},
                motif_families,
            )
            self.assertAlmostEqual(sum(probs), 1, places=6)
        self.assertFalse(r.verifiable_rewards.wax_applicable)
        self.assertIsNone(r.verifiable_rewards.wax_pass)
        self.assertEqual(r.decision, "sample_ready")

    def test_bundle_reconstructs_exactly(self):
        resp = self.http.get(self.proof["bundle_url"])
        self.assertEqual(resp.status_code, 200)
        with zipfile.ZipFile(io.BytesIO(resp.content)) as z:
            spec = json.loads(z.read("manufacturing.json"))
            self.assertEqual(spec, self.proof)
            self.assertEqual(len(json.loads(z.read("provenance.json"))), 2)
            for filename in spec["manufacturing"]["channel_files"]:
                self.assertIn(filename, z.namelist())
            tile = pixels(z.read("repeat.png"), "RGB")
            self.assertTrue(np.array_equal(tile[0], tile[-1]))
            self.assertTrue(np.array_equal(tile[:, 0], tile[:, -1]))
            counts = np.zeros(tile.shape[:2], dtype=np.int32)
            composite = np.zeros_like(tile)
            for layer in spec["layers"]:
                prefix = f"bath-{layer['index']:02d}"
                mask = pixels(z.read(prefix + "-mask.png"), "L")
                colored = pixels(z.read(prefix + ".png"), "RGBA")
                svg = pixels(
                    cairosvg.svg2png(
                        bytestring=z.read(prefix + ".svg"),
                        output_width=512,
                        output_height=512,
                    ),
                    "RGBA",
                )
                self.assertTrue(np.array_equal(mask, svg[:, :, 3]))
                self.assertTrue(np.array_equal(colored[:, :, 3], mask))
                counts += mask > 0
                composite[mask > 0] = colored[:, :, :3][mask > 0]
            self.assertTrue(np.all(counts == 1))
            self.assertTrue(np.array_equal(composite, tile))
        self.assertEqual(self.http.get(self.proof["repeat_url"]).status_code, 200)

    def test_composition_and_recolour_preserve_seams_masks_and_exports(self):
        def post(**edits):
            return self.http.post("/api/generations", json={**self.plan, **edits})

        for layout in ("mirror", "half_drop"):
            resp = post(layout=layout, rotation=90, density=2, colours=["#AB1200"])
            self.assertEqual(resp.status_code, 200, resp.text[:180])
            run = resp.json()
            tile = pixels(self.http.get(run["repeat_url"]).content, "RGB")
            self.assertTrue(np.array_equal(tile[0], tile[-1]))
            self.assertTrue(np.array_equal(tile[:, 0], tile[:, -1]))
            self.assertEqual(run["layers"][0]["hex"], "#AB1200")
            self.assertNotEqual(run["id"], self.proof["id"])

        edits = {"recolour_of": self.proof["id"], "colours": ["#123ABC"]}
        response = post(**edits)
        self.assertEqual(response.status_code, 200, response.text[:180])
        run = response.json()
        self.assertEqual(post(**edits, density=2).status_code, 422)
        with zipfile.ZipFile(io.BytesIO(self.http.get(run["bundle_url"]).content)) as z:
            self.assertEqual(json.loads(z.read("manufacturing.json")), run)
            tile = pixels(z.read("repeat.png"), "RGB")
            for i, layer in enumerate(self.proof["layers"]):
                mask = pixels(self.http.get(layer["mask_url"]).content, "L")
                name = f"bath-{i + 1:02d}"
                self.assertTrue(
                    np.array_equal(pixels(z.read(name + "-mask.png"), "L"), mask)
                )
                colour = layer["hex"] if i else "#123ABC"
                self.assertIn(colour.encode(), z.read(name + ".svg"))
                self.assertTrue(
                    np.all(tile[mask > 0] == list(bytes.fromhex(colour[1:])))
                )
        self.assertEqual(run["verifiable_rewards"]["seamless_continuity_score"], 1.0)

    def test_validation_and_duplicate_inputs(self):
        for changes in [
            {"swatch_ids": []},
            {"swatch_ids": ["a", "a"]},
            {"swatch_ids": ["a", "b", "c", "d"]},
            {"method": "screen"},
            {"max_dye_baths": 7},
            {"motif_scale_mm": 19},
            {"max_dye_baths": "3"},
            {"seed": -1},
            {"rotation": 45},
            {"density": 4},
            {"layout": "arbitrary"},
            {"colours": ["#123456"] * 5},
            {"colours": ["#000000", "#000000"]},
            {"colours": ["#invalid"]},
            {"unrecognized": 1},
        ]:
            self.assertEqual(
                self.http.post(
                    "/api/generations", json={**self.plan, **changes}
                ).status_code,
                422,
            )
        self.assertEqual(
            self.http.post(
                "/api/generations", json={**self.plan, "swatch_ids": ["unknown-swatch"]}
            ).status_code,
            404,
        )
        self.assertEqual(
            self.http.get("/api/generations/bf-missing/bundle").status_code, 404
        )

    def test_upload_rights_guardrail_and_history(self):
        meta = {
            "name": "Parang Rusak Barong",
            "region": "Test region",
            "country": "Indonesia",
            "usage": "operator_declared",
            "credits": [
                {"artisan": "Contributor A", "basis_points": 6000},
                {"artisan": "Contributor B", "basis_points": 4000},
            ],
        }
        svg = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50"><rect width="50" height="50" fill="#83502b"/><circle cx="25" cy="25" r="15" fill="#eddab1"/></svg>'

        def upload(meta, raw, mime):
            return self.http.post(
                "/api/swatches",
                data={"metadata": json.dumps(meta)},
                files={"file": ("context", raw, mime)},
            )

        saved = upload(meta, svg, "image/svg+xml")
        self.assertEqual(saved.status_code, 201, saved.text)
        up = saved.json()
        self.assertEqual(
            self.http.get(up["image_url"]).headers["content-type"], "image/png"
        )
        response = self.http.post(
            "/api/generations",
            json={
                **self.plan,
                "swatch_ids": [up["id"], "bunga-cengkih", "pucuk-rebung"],
                "method": "batik_tulis",
            },
        )
        self.assertEqual(response.status_code, 200, response.text)
        run = response.json()
        self.assertTrue(run["cultural_guardrail"]["is_restricted"])
        self.assertEqual(run["decision"], "review")
        self.assertEqual(run["verifiable_rewards"]["minimum_required_wax_mm"], 0.8)
        self.assertEqual(sum(a["share_bps"] for a in run["attribution"]), 10000)
        self.assertEqual(len(run["attribution"]), 4)
        self.assertIn(
            run["id"],
            [record["id"] for record in self.http.get("/api/generations").json()],
        )
        database.initialize()
        self.assertEqual(self.http.get("/api/generations/" + run["id"]).json(), run)
        self.assertEqual(
            upload(
                {**meta, "credits": [{"artisan": "A", "basis_points": 1}]},
                svg,
                "image/svg+xml",
            ).status_code,
            422,
        )
        self.assertEqual(
            upload(meta, b"<text>Not a swatch</text>", "image/svg+xml").status_code, 422
        )
        self.assertEqual(
            upload(
                meta, (database.ARCHIVE / "mega-mendung.png").read_bytes(), "image/png"
            ).status_code,
            201,
        )

    def test_distinct_inputs_and_concurrent_retry(self):
        variant = {**self.plan, "method": "batik_cap", "max_dye_baths": 3, "seed": 38}
        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(
                pool.map(
                    lambda _: self.http.post("/api/generations", json=variant), [0, 1]
                )
            )
        results = [r.json() for r in responses]
        self.assertTrue(all(r.status_code == 200 for r in responses))
        self.assertEqual(results[0], results[1])
        self.assertEqual(
            results[0]["verifiable_rewards"]["minimum_required_wax_mm"], 1.2
        )
        self.assertEqual(len(results[0]["layers"]), 3)
        self.assertNotEqual(
            self.http.get(self.proof["repeat_url"]).content,
            self.http.get(results[0]["repeat_url"]).content,
        )
        self.assertEqual(
            self.http.post("/api/generations", json=variant).json(), results[0]
        )
        with database.connection() as db:
            self.assertEqual(
                db.execute(
                    "SELECT COUNT(*) FROM generations WHERE id=?", (results[0]["id"],)
                ).fetchone()[0],
                1,
            )
            self.assertEqual(
                db.execute(
                    "SELECT SUM(basis_points) FROM generation_credits WHERE generation_id=?",
                    (results[0]["id"],),
                ).fetchone()[0],
                10000,
            )


class Geometry(unittest.TestCase):
    def test_metric_counterexamples(self):
        im = np.zeros((64, 64, 3), np.uint8)
        bad = im.copy()
        bad[:, -1] = 255
        self.assertGreater(seam_quality(im), seam_quality(bad) + 0.3)
        thick = np.zeros((64, 64), bool)
        thick[:, 25:37] = True
        thin = np.zeros_like(thick)
        thin[:, 30] = True
        self.assertGreater(
            wax_measurements(thick, 0.2, 1.2)[0], wax_measurements(thin, 0.2, 1.2)[0]
        )
        frame = np.zeros((32, 32), bool)
        frame[7:25, 7] = True
        frame[7:25, 24] = True
        frame[7, 7:25] = True
        frame[24, 7:25] = True
        labels = np.zeros(frame.shape, np.uint8)
        labels[8:24, 8:24] = 1
        self.assertEqual(containment(labels, frame), 1.0)
        frame[15, 7] = False
        self.assertLess(containment(labels, frame), 0.1)

    def test_vector_holes_and_diagonal_contacts(self):
        mask = np.array([[1, 1, 1, 0], [1, 0, 1, 0], [1, 1, 1, 0], [0, 0, 0, 1]], bool)
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4" width="4" height="4"><path d="{polygon_path(mask)}" fill-rule="evenodd"/></svg>'
        rgba = pixels(cairosvg.svg2png(bytestring=svg.encode()), "RGBA")
        self.assertTrue(np.array_equal(rgba[:, :, 3] > 0, mask))


if __name__ == "__main__":
    unittest.main()
