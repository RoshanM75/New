# BatikFoundation

BatikFoundation is a local-first motif archive and textile design studio. Choose one to three reference swatches, set a manufacturing route, and generate a repeat with discrete dye channels, measured diagnostics, and a contributor ledger. The default engine uses the actual swatch pixels and runs on a CPU. No external model account or API key is required.

## Run the studio

Use Python 3.11 or newer, Node.js 20.9 or newer, npm, and the native Cairo library for SVG imports. On Debian or Ubuntu, install `libcairo2`. On macOS, install `cairo` with Homebrew. Windows users can run the commands below in WSL. Run these commands inside the extracted **BatikFoundation** directory.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
npm run dev
```

Open [the archive](http://localhost:3000) or [the studio](http://localhost:3000/studio). The launcher starts FastAPI on port 8000 and Next.js on port 3000. The catalogue seeds automatically on first boot. The first generation also fits the small reference classifier. Press Ctrl+C to stop both processes. The initial dependency installation needs internet access. The studio, fonts, specimen artwork, exports, and typed API then work locally.

To run a production build, start the services in separate terminals from the repository root.

```sh
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

```sh
npm --prefix frontend run build
npm --prefix frontend start
```

The combined launcher accepts `PORT`, `BATIK_API_PORT`, and `BATIK_PYTHON` overrides. For the separate production services, set `BATIK_API_ORIGIN` when building Next.js if the backend origin differs. Use the loopback defaults for this single-workspace MVP. The data store is shared among people who can reach an instance.

## Make a proof

1. Open a specimen in the archive to see its origin, source, cultural context, and attribution. **Use in studio** carries its accession into the workspace.
2. Select up to three references. The first supplies the base field. Each selected reference contributes an extracted motif. Upload a PNG or self-contained SVG to supply your own context, region, and contributor shares. Uploaded artwork is normalized to a 512 px square.
3. Choose **Batik Tulis**, **Batik Cap**, or **Digital Mill**. Select two to six dye channels and a repeat span of 20–150 mm. Here, motif scale is the physical span of one exported repeat. Changing the seed gives a new reproducible variation.
4. Select **Generate repeat**. Inspect a single tile, a 4 × 4 bolt, isolated dye channels, or the Kemeja, Kebaya and resort tunic flats. Drag to pan, use the wheel or controls to zoom, and enable the seam grid to inspect joins. Keyboard controls include arrow keys to pan, plus/minus to zoom, and 0 to fit.
5. Open **Report** or **Raw JSON** for the displayed proof. **Export bundle** downloads it in one click. Edits to the controls take effect on the next generation. **History** restores any previously generated proof and its constraints.

## Archive and rights

The archive includes six newly drawn procedural studies. Each specimen card links to the cultural reference used for its description. All accession identifiers refer to this application's collection. The featured folded Kawung textile is a rendered color study based on BF.002.

| Accession | Motif | Cultural reference region |
| --- | --- | --- |
| BF.001 | Parang Kusumo | Surakarta, Central Java, Indonesia |
| BF.002 | Kawung Beton | Yogyakarta, Java, Indonesia |
| BF.003 | Pucuk Rebung | Kelantan, Malaysia |
| BF.004 | Bunga Cengkih | Terengganu, Malaysia |
| BF.005 | Peranakan Buketan | Pekalongan, Java, Indonesia |
| BF.006 | Mega Mendung | Cirebon, West Java, Indonesia |

The seeded records explicitly credit the procedural drawings. Their royalty allocations illustrate how the ledger works. An uploader declares their contributors, usage basis, and optional restrictions. Each selected source receives an equal share of the contributor pool. Within a source, the recorded split applies. Largest-remainder rounding preserves exactly 10,000 basis points. Actual licences, custodian consent, and payment settlement require separate agreements.

The guardrail checks accession restrictions, named royal variants, and visual similarity of uploaded imagery to the Parang family. It returns a flag and an explanation. A candidate royal resemblance changes the manufacturing decision to **review** and travels with the export. Cultural identification remains a custodian decision. The Yogyakarta Palace documents the tradition and its context. [Palace reference](https://www.kratonjogja.id/en/kagungan-dalem/12-motif-batik-larangan-keraton-yogyakarta/)

## Generation and verification

The CPU engine finds contours, estimates translational repeats and best-aligned mirror or rotational symmetries, recombines source motifs on a toroidal coordinate grid, adds small isen-isen fillers, and blends opposing edges. The dye separator runs seeded scikit-learn K-Means in floating-point CIE-LAB. Width-aware simplification proposes resist boundaries for wax processes. When the requested geometry would erase a whole channel, it retains the artwork for review. Dye layers partition the final pixels exactly.

| Diagnostic | How it is measured |
| --- | --- |
| Motif probabilities | A six-family multinomial classifier uses gradient directions, spectral energy, spatial autocorrelation, and contour statistics. It fits on 180 synthetic reference views. Temperature calibration uses a separate 84, and a further 72 estimate multiclass Brier score and expected calibration error. Each context has its own distribution. These probabilities describe similarity within this closed catalogue. Accuracy on independently authenticated textiles remains unmeasured. |
| Seam continuity | Opposite-edge RGB differences and excess normal Laplacian at the toroidal join are measured against the tile interior. The seam pass threshold is 0.95. |
| Wax-line feasibility | A circular erosion/dilation opening tests feature survival at the specified tool width. A distance transform estimates local interior line widths on a tiled mask. The score combines area retained and the fraction of measured ridge widths meeting the threshold. Minimum and 10th-percentile widths are reported separately. Cap defaults to 1.2 mm and tulis to 0.8 mm, as specified for this MVP. |
| Dye containment | A four-connected flood fill on a 3 × 3 tiled reserve mask checks whether distinct dye areas occupy closed, single-color chambers. A continuous ground color may span the bolt. Mixed or unbounded target chambers reduce the score. The pass threshold is 0.95. |

For wax work the lightest channel is the proposed cloth reserve. For digital printing, wax checks are marked inapplicable and do not affect the decision. **Sample ready** means the applicable digital checks passed. Geometry scores do not model dye chemistry, textile absorbency, hot-wax behavior, final color matching, or print registration. A maker confirms those on a physical strike-off. The garment view is a texture-mapped design flat with panel shading.

## Export contents

| File | Use |
| --- | --- |
| `repeat.png` | Color-separated, reconstructed 512 × 512 repeat with the physical resolution recorded in PNG metadata. |
| `bath-NN.svg` | Pixel-aligned compound vector paths with holes, a 512-unit viewBox, and physical width and height in millimeters. |
| `bath-NN-mask.png` | Binary channel mask. Each pixel belongs to exactly one channel. |
| `bath-NN.png` | Transparent colored overlay for proofing. |
| `wax-mask.png` | Proposed resist raster. White marks the planned reserve. |
| `manufacturing.json` | The typed API response, including local bundle filenames, constraints, probabilities, calibrated-model scope, measurements, decision, and attribution. |
| `provenance.json` | A snapshot of source metadata, contributor declarations, and SHA-256 image hashes. |

The 512 px repeat spans approximately 650 dpi at 20 mm and 87 dpi at 150 mm. Check the native detail against the mill’s required resolution. The mill should apply its own device profile and agree a dye sequence. Exported channel numbers follow palette lightness and identify separations.

## Code and storage

| Location | Responsibility |
| --- | --- |
| `frontend/app`, `frontend/components` | Next.js App Router, TypeScript, Tailwind, self-hosted fonts, archive browser, CAD controls and garment flats. |
| `backend/schemas.py` | Strict Pydantic v2 contracts for constraints, provenance, probabilities, rewards and manufacturing files. |
| `backend/vision_pipeline.py`, `backend/classifier.py` | CPU synthesis, classification, calibration, geometric tests and vector separation. |
| `backend/database.py`, `backend/main.py` | SQLite ledger, generation history, immutable generation bundles, HTTP routes and atomic publication. |
| `backend/assets/swatches/` | Catalogue with source URLs and the six original SVG/PNG pairs. |
| `backend/make_specimens.py` | Reproducible specimen drawings. Run it with the project Python to regenerate the bundled assets. |
| `backend/adapters.py` | Optional HTTP adapter for a separately operated GPU renderer. |

Generated files, uploaded normalized swatches, and SQLite live under `backend/data/`. Set `BATIK_DATA_DIR` to use another writable directory. Preserve the entire directory to back up or transfer a workspace. An identical request against the same source content, reference set, and engine revision reuses the recorded generation. Concurrent retries publish a single finished bundle.

## API

The complete machine-readable contract is available at [OpenAPI JSON](http://localhost:8000/api/openapi.json).

| Method and route | Result |
| --- | --- |
| `GET /api/health` | Engine and readiness |
| `GET /api/swatches` | Accession and contributor records |
| `POST /api/swatches` | Multipart `file` and JSON `metadata` with name, region, country, usage, credits, and optional restricted flag |
| `GET /api/swatches/{id}/image` | Normalized PNG |
| `POST /api/generations` | Generate or retrieve an identical typed proof |
| `GET /api/generations` | History, newest first |
| `GET /api/generations/{id}` | Complete typed response |
| `GET /api/generations/{id}/assets/{name}` | Individual manufacturing file |
| `GET /api/generations/{id}/bundle` | Downloadable ZIP |

```sh
curl http://localhost:8000/api/generations \
  -H 'Content-Type: application/json' \
  -d '{"swatch_ids":["kawung-beton","mega-mendung"],"method":"mill_digital","max_dye_baths":4,"motif_scale_mm":80,"seed":21}'
```

To connect an IP-Adapter or ControlNet implementation you operate, set `BATIK_GPU_ENDPOINT` and a stable `BATIK_GPU_REVISION` before starting the backend. The adapter sends a JSON POST containing `context_png_base64`, `constraints`, and `size_px` to that endpoint and expects a square 512 px PNG response. Enabling this option transmits the selected images to that endpoint. Classification, quantization, measurement, and packaging still run locally.

## Check the build

From the repository root, after installing both environments:

```sh
.venv/bin/python -m unittest discover -s backend/tests -v
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

Backend tests compare the SVG and PNG channels to the final repeat, exercise open and closed wax geometries, check upload validation and ledger shares, and retry concurrent generations. Component integration tests drive the archive and studio controls against a real FastAPI test instance and a temporary SQLite ledger. Test data stays separate from the working collection.
