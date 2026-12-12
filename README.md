# BatikFoundation

[Open BatikFoundation on GitHub Pages](https://roshanm75.github.io/New/) · [My atelier](https://roshanm75.github.io/New/dashboard/) · [Textile studio](https://roshanm75.github.io/New/studio/) · [Artist collections](https://roshanm75.github.io/New/licensing/)

The Pages edition opens directly in a browser. The archive and first repeat load immediately. The first custom generation or account action downloads the local WebAssembly engine from the same site. New repeats, uploaded originals and licensing records are saved in that browser's IndexedDB. Clearing site data clears the workspace.

In **Artist collections**, create an artist account, upload artwork, and submit it. Create the **Operator for this browser** account to review submissions and record example settlements. A buyer can open a proof and choose **Download shareable sheet** to send a watermarked HTML file to a client. The client can open that file on another device and return an approval receipt for the buyer to import. The public Pages pilot uses a device-local ledger. Teams handling real orders together can run the shared FastAPI service below.

BatikFoundation is a local-first motif archive, textile studio, and artist licensing desk. Artists can offer original prints or remixable motifs. Buyers can approve a colourway for a particular production run, and workshops can record the physical sample. The default design engine runs on a CPU using the source swatch pixels.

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

The combined launcher accepts `PORT`, `BATIK_API_PORT`, and `BATIK_PYTHON` overrides. For the separate production services, set `BATIK_API_ORIGIN` when building Next.js if the backend origin differs. The original archive and experimental studio share a workspace. For licensed originals, use the account-based artist desk.

## Run the artist licensing pilot

Open **Artist collections** in the top navigation or go directly to [the browser licensing desk](https://roshanm75.github.io/New/licensing/). For a shared installation, run the startup commands above and use the [local server licensing desk](http://localhost:3000/licensing).

Create an operator in a second terminal from the repository root. It prompts twice for a password and uses the same `BATIK_DATA_DIR` as the running API.

```sh
.venv/bin/python -m backend.market_accounts pilot-operator "Pilot operator"
```

1. **Artist or cooperative.** Choose **Sign in → Create account → Artist or cooperative**. Under **My desk**, upload up to 12 PNG or self-contained SVG originals per collection. Each draft keeps the original bytes and its SHA-256 digest. Set the fee in Malaysian ringgit, maximum run, colour and remix permissions, any cultural restrictions, and optional exclusivity for the particular finished artwork. Training consent is a separate opt-in. The licensing engine renders locally and keeps the masters outside the shared studio archive.
2. **Contributors and operator.** Add collaborators by their registered artist handles. Each signs in and accepts the displayed split and terms before submission. Editing a draft clears collaborator consent. The operator reviews the rights declaration, then publishes or returns the work. Restricted and exclusive artwork requires a written clearance reference. Only reviewed submissions populate the licence catalogue.
3. **Buyer and client.** A buyer selects one finished design or up to three remix-permitted sources. Enter the intended use, territory, number of units, production method, repeat width and optional registered workshop. Share the buyer sheet with the client. It shows garment previews, dye colours, maker credits and the price. The person holding the approval link can sign one colourway. Signing creates an invoice and reserves any exclusive print. An unpaid sheet can be cancelled to release that reservation.
4. **Payment and production.** Arrange payment externally. Once it clears, the operator enters the exact amount and payment reference. A restricted job also needs a clearance reference for that specific use. The buyer and assigned workshop can then download the approved repeat, PNG masks, SVG spot plates, manufacturing measurements and licence record. An unchanged finished print also includes the exact source file. The workshop can attach a JPEG or PNG strike-off, record acceptance, or request a revision.
5. **Artist earnings.** Settling an invoice credits each artist once. **My desk** shows the artwork, client project, licensed use, run, amount due and recorded transfers. After making a transfer outside the app, the operator enters the amount and reference. Reopening a sheet or downloading files again leaves the earnings intact.

The default platform commission is **15%**. Set `BATIK_COMMISSION_BPS` before starting the API to choose the rate for new uploads. Each work retains the percentage the artist saw when uploading. Price and splits are frozen into every buyer sheet. For example, a RM 1,000 licence at 15% leaves RM 850 for contributors. Multi-source licences add the artist-set fees, and each source's contributors divide its own proceeds.

PNG artwork retains its uploaded dimensions up to 4096 pixels per side. An SVG master remains vector in an original-print licence and is rasterised at up to 2048 pixels for print variants. Remixes use the studio's 512-pixel repeat engine. Public previews are watermarked and bounded to 240 pixels. The manufacturing record gives the raster and SVG plate resolutions for the workshop to check. The archive studies remain available for design experiments. The commercial catalogue starts empty.

The private masters, signed sheets, samples and financial records live in `ledger.sqlite3` under `BATIK_DATA_DIR`. Use a persistent volume and back up the data directory. When serving the pilot over HTTPS, set `BATIK_COOKIE_SECURE=1`. Serve the frontend and `/api` on the same origin. State-changing market API calls require the `X-Batik-Action: 1` header. The browser interface supplies it automatically.

## My atelier

Open **My atelier** at `/dashboard` to return to a named project or an earlier proof from the generation ledger. A new studio session opens a Kawung Beton study at 2 × 2 density. The starter proof appears in History and becomes a project when you save or generate a version. Other archive references start at 1 × 1 density.

- In the archive, heart a specimen or open its record to save a palette, add it to an inspiration collection or take it into the studio. The dashboard also lists the last 16 specimens you inspected.
- Name a project in the toolbar. **Save version** keeps the visible proof and colour locks. Generating or applying a colourway saves a new version automatically. **History** lets you return to an older version. Save again to make it the current one.
- Use the project card actions to rename, favourite, duplicate or move a project into a folder. A duplicate shares the immutable proof files and keeps an independent version list.
- The **Exports** tab logs the most recent 100 studio download requests. A browser can cancel a download after it starts.

Project metadata, palettes, collections and export activity use local storage on this site in the current browser profile. On GitHub Pages the underlying proofs live in the same browser’s IndexedDB. On the Next.js installation they live in the connected FastAPI ledger. These personal lists are separate from licensing accounts. They do not sync across devices or browsers. Download important proof bundles before clearing site data.

## Make a proof

1. Open a specimen in the archive to see its origin, source, cultural context, and attribution. **Use in studio** carries its accession into the workspace.
2. Select up to three references. The first supplies the base field. Each selected reference contributes an extracted motif. Upload a PNG or self-contained SVG to supply your own context, region, and contributor shares. Uploaded artwork is normalized to a 512 px square.
3. Choose **Batik Tulis**, **Batik Cap**, or **Digital Mill**. Select two to six dye channels and a repeat span of 20–150 mm. Here, motif scale is the physical span of one exported repeat. Changing the seed gives a new reproducible variation.
4. Select **Generate repeat**. Inspect a single tile, a 4 × 4 bolt, isolated dye channels, or the Kemeja, Kebaya and resort tunic flats. Drag to pan, use the wheel or controls to zoom, and enable the seam grid to inspect joins. Keyboard controls include arrow keys to pan, plus/minus to zoom, and 0 to fit.
5. Inspect **Design**, **Manufacturing**, **Provenance** or **Raw JSON** for the displayed proof. **Export bundle** downloads its repeat, dye layers, attribution and measured specification. Composition changes take effect on the next generation. If controls have pending changes, the export still uses the displayed proof.

### Editing a textile

- Choose straight, mirror or half-drop structure, rotation in quarter turns and density from 1 × 1 to 3 × 3. The engine arranges complete cells inside the specified physical repeat before colour separation. Smaller motifs may require a larger scale or fewer repeats for wax application.
- Open **Edit colourway** to compare the current proof with a new palette. Click a colour or enter a hex code. **Save colourway** stores the swatches. **Apply colours** uses the original masks, rebuilds all output files and runs the measurements again. A locked channel keeps its current colour across variations, until you unlock it or reduce the dye limit below its index. The last channel retains the geometry of the proposed wax reserve after recolouring. Test the actual dye order with a maker.
- Undo and redo cover the last 50 in-session changes to composition, generation, locks and proof selection. Use the toolbar or Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z. Saving versions preserves the proof history across sessions.
- Millimetre rulers measure the exported tile or the full 4 × 4 bolt. Fullscreen inspection fills the browser window. Press Escape to leave. On narrow screens, switch between Context, Viewport and Diagnostics.
- In **Drape**, choose a garment and **Save PNG** to export a 1440 × 1800 presentation. The simulation maps the repeat onto a scaled garment flat with separate grain directions. A physical sample is needed to check fit, drape, colour and print registration.

## Archive and rights

The archive contains twelve original reference drawings. Filter by profile type and country, or search for a local name, craft or accession. Each profile links to its cultural sources. All accession identifiers refer to this application's collection. The folded Kawung textile is a rendered colour study based on BF.002. The homepage botanical composition (`frontend/public/atelier-botanical.webp`) is an original AI-generated editorial illustration of contemporary flowers on folded indigo cloth. It carries no accession, artisan attribution or licence. The site ornaments use a separate geometric flower drawn for the interface.

| Accession | Profile | Profile type | Regional context |
| --- | --- | --- | --- |
| BF.001 | Parang Kusumo | Batik motif | Surakarta, Central Java, Indonesia |
| BF.002 | Kawung Beton | Batik motif | Yogyakarta, Java, Indonesia |
| BF.003 | Pucuk Rebung | Shared motif | Kelantan, Malaysia |
| BF.004 | Bunga Cengkih | Shared motif | Terengganu, Malaysia |
| BF.005 | Peranakan Buketan | Batik motif | Pekalongan, Central Java, Indonesia |
| BF.006 | Mega Mendung | Batik motif | Cirebon, West Java, Indonesia |
| BF.007 | Lasem batik | Regional tradition | Lasem, Rembang, Central Java, Indonesia |
| BF.008 | Batik Tulis Nitik | Making technique, Regional tradition | Bantul, Yogyakarta, Indonesia |
| BF.009 | Madura gentongan | Regional tradition, Making technique | Tanjung Bumi, Bangkalan, Madura, Indonesia |
| BF.010 | Malaysian block batik | Making technique | Kelantan and Terengganu, Malaysia |
| BF.011 | Awan Larat | Shared motif | Malay Peninsula, Malaysia |
| BF.012 | Sidomukti | Batik motif | Surakarta, Central Java, Indonesia |

The experimental studio credits the procedural drawings and illustrates contributor allocation. Each selected reference receives an equal share of the illustrative pool. Within a source, the uploader's declared split applies. The commercial licensing desk records the artist-approved shares, scoped licences and manual payments described above.

The guardrail checks accession restrictions, named royal variants, and visual similarity of uploaded imagery to the Parang family. It returns a flag and an explanation. A candidate royal resemblance changes the manufacturing decision to **review** and travels with the export. Cultural identification remains a custodian decision. The Yogyakarta Palace documents the tradition and its context. [Palace reference](https://www.kratonjogja.id/en/kagungan-dalem/12-motif-batik-larangan-keraton-yogyakarta/)

## Generation and verification

The CPU engine finds contours, estimates translational repeats and best-aligned mirror or rotational symmetries, recombines source motifs on a toroidal coordinate grid, adds small isen-isen fillers, and blends opposing edges. The dye separator runs seeded scikit-learn K-Means in floating-point CIE-LAB. Width-aware simplification proposes resist boundaries for wax processes. When the requested geometry would erase a whole channel, it retains the artwork for review. Dye layers partition the final pixels exactly.

| Diagnostic | How it is measured |
| --- | --- |
| Motif probabilities | A multinomial classifier compares visual features from the eight motif reference drawings. It trains on 30 synthetic views per motif, calibrates on 14 more, and evaluates on another 12. Regional and technique profiles contribute visual context to generation. Their place and process come from the catalogue. Each context has its own distribution. These probabilities describe similarity within this closed catalogue. Accuracy on independently authenticated textiles remains unmeasured. |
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

### Maintain the GitHub Pages release

GitHub Pages publishes from `main` and `/ (root)`. Each entry point has its own HTML file, so bookmarks and page refreshes work under the repository path. The release uses the same React components and Python API as the server installation. A dedicated Web Worker runs Pyodide, OpenCV and SQLite. The motif classifier loads the coefficients fitted during the build. Browser k-means uses OpenCV and browser SVG rasterisation uses resvg. The network carries application files and public archive studies. User uploads and generated designs stay on the device.

After installing the development dependencies, `npm run build:pages` builds the HTML, JavaScript, fonts, reference proof and checksum-verified runtime. The **Build GitHub Pages site** workflow can run the same build from GitHub. It also builds source changes on `main` and `pages-build/**` branches. The checked-in release is ready for branch-based Pages hosting.

### Check the shared app

From the repository root, after installing both environments:

```sh
.venv/bin/python -m unittest discover -s backend/tests -v
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

Backend tests compare the SVG and PNG channels to the final repeat, exercise open and closed wax geometries, check upload validation and ledger shares, and retry concurrent generations. Component integration tests drive the archive and studio controls against a real FastAPI test instance and a temporary SQLite ledger. Test data stays separate from the working collection.
