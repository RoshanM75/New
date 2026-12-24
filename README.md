# SEASIGN

## Preview this branch

The showcase is ready to serve from the repository root. In a clean checkout of this branch, run the following command and visit [the local homepage](http://127.0.0.1:8080/). Use a separate checkout for testing so personal files are never inside the static directory.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

The [existing GitHub Pages deployment](https://roshanm75.github.io/New/) follows the publishing branch. Creating a feature branch does not replace it. Use the local homepage above to see these changes.

- **Buyer** — Open Designs, filter by place or permission and select a print. Try colours on the front and back of a garment, open the 3D cloth view, then request a sample. Take both sides of the practice order through a quote, workshop review, buyer approval and a new run.
- **Artist** — Open For artists, then Join as an artist. English and Bahasa Melayu are available in the four-step practice form. Try a sample drawing, set the fee and allowed uses, and review the result in the artist desk. Drafts, approvals, example income and report notes stay on this device.
- **Studio** — Choose Use a photo to crop a square, move its corners and remove pale paper. Edit colour layers and one connected area at a time. Select More tools to view changes to fine lines. The draped 36 cm square uses React Three Fiber. Clothing previews place a print over five illustrated templates on both sides. Sizes and lighting are approximate. Ask a maker to check a physical sample.
- **Boards** — Hearts add designs to the active board. A shared link contains the board name, palette and public study IDs only. Reference images, private sketches and order notes stay in this browser. Treat the board name as public. Select multiple studies on a board to request a combined practice quote.
- **Storage** — Small drafts and projects use browser storage. Clear practice data in the footer removes the showcase workspace. The separate archive, account and licensing tools keep their original storage keys. Use the account tools for the separate shared-service pilot. Practice choices and reports never transfer to it.

### Artwork and context

The 12 sample listings have example prices and fictional portfolios. Ten are based on the original archive drawings. River check and Ochre bands are new digital exercises in crossing threads and striped bands. They do not claim to reproduce a community’s ceremonial work. The cultural guide links to [Indonesian batik](https://ich.unesco.org/en/RL/indonesian-batik-00170), [Malaysian songket](https://ich.unesco.org/en/RL/songket-01505), [Cambodian krama](https://ich.unesco.org/en/RL/cultural-practices-and-expressions-linked-to-krama-a-traditional-woven-textile-in-cambodia-02115) and [Timor-Leste’s tais](https://ich.unesco.org/en/RL/tais-traditional-textile-01688). The fabric, hands, coastal campaign and clothing templates in `frontend/public/seasign/` are AI illustrations. Replace them with permission-cleared workshop and garment photography for a live commercial collection.

### How the original tools fit in

The full reference archive is at `/?archive=1#collection`. Workshop projects are under `/dashboard`, the detailed editor is at `/studio?advanced=1` and published works are under `/licensing`. A print licence gives the named recipients high-resolution print files when paid. Including the exact uploaded source file requires an explicit opt-in for an unchanged finished print. Existing offers without that choice default to keeping the source private.

**GitHub Pages is a device-local preview.** Use test details only. A practice quote stays in that browser. No buyer, artist or workshop is contacted. The archive and first repeat load immediately. The first custom generation or account action downloads the local WebAssembly engine from the same site. New repeats, uploaded originals and licensing records are saved in that browser's IndexedDB. Clearing site data clears the workspace.

In **Artist collections**, create an artist account, upload artwork, and submit it. Create the **Operator for this browser** account to review submissions and record example settlements. A buyer can open a proof and choose **Download shareable sheet** to send a watermarked HTML file to a client. The client can open that file on another device and return an approval receipt for the buyer to import. The public Pages pilot uses a device-local ledger. Teams handling real orders together can run the shared FastAPI service below.

SEASIGN is a local-first motif archive, textile studio, and artist licensing desk. Artists can offer original prints or remixable motifs. Buyers can approve a colourway for a particular production run, and workshops can record the physical sample. The default design engine runs on a CPU using the source swatch pixels.

## Run the studio

Use Python 3.11 or newer, Node.js 20.9 or newer, npm, and the native Cairo library for SVG imports. On Debian or Ubuntu, install `libcairo2`. On macOS, install `cairo` with Homebrew. Windows users can run the commands below in WSL. Run these commands inside the extracted **SEASIGN** directory.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
npm run dev
```

Open [the archive](http://localhost:3000) or [the studio](http://localhost:3000/studio). The launcher starts FastAPI on port 8000 and Next.js on port 3000. The catalogue seeds automatically on first boot. The first generation also fits the small reference classifier. Press Ctrl+C to stop both processes. The initial dependency installation needs internet access. The studio, fonts, specimen artwork, exports, and typed API then work locally.

## Shared production service

Use the Next.js and FastAPI installation for public listings, shareable proofs and orders across devices. After installing the dependencies above, run these commands at the repository root. The example binds to localhost for private review.

```sh
export BATIK_DATA_DIR="$PWD/backend/data"
export BATIK_SITE_ORIGIN=http://localhost:3000
npm run build
npm start
```

The launcher supervises both processes, proxies the API through Next.js and disables Uvicorn access logs because proof URLs contain access codes. Use the same API port at build and run time. Check `/api/health` for readiness. The first start adds the new tables to the existing SQLite ledger. The commercial catalogue starts empty.

For a shared installation, set `BATIK_DATA_DIR` to a persistent private directory and `BATIK_SITE_ORIGIN` to the public HTTPS origin without a path. Point the HTTPS proxy at port 3000 and keep the API on the internal network. The launcher uses secure cookies for HTTPS origins. Set `BATIK_WEB_HOST` if the frontend must listen on another interface. Run one installation per ledger and back up its data before upgrading. Keep proof paths out of proxy logs, disable caching on private routes, allow uploads up to 38 MiB and apply request limits at the proxy, especially for authentication and public submissions. The experimental archive and studio history are shared on this installation. Keep commercial originals in **Artist collections** and private agreements outside the repository.

Alternatively, start the services in separate terminals. Export the same variables in both. For a separate API host, set `BATIK_API_ORIGIN` at build and runtime and `BATIK_COOKIE_SECURE=1` on the API behind HTTPS.

```sh
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --no-access-log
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
4. **Payment and production.** Arrange payment externally. Once it clears, the operator enters the exact amount and payment reference. A restricted job also needs a clearance reference for that specific use. The buyer and assigned workshop can then download the approved repeat, PNG masks, SVG spot plates, manufacturing measurements and licence record. An unchanged finished print includes the exact source file only if the artist separately opted in when listing it. The print-ready PNG still contains the full artwork. The workshop can attach a JPEG or PNG strike-off, record acceptance, or request a revision.
5. **Artist earnings.** Settling an invoice credits each artist once. **My desk** shows the artwork, client project, licensed use, run, amount due and recorded transfers. After making a transfer outside the app, the operator enters the amount and reference. Reopening a sheet or downloading files again leaves the earnings intact.

The default platform commission is **15%**. Set `BATIK_COMMISSION_BPS` before starting the API to choose the rate for new uploads. Each work retains the percentage the artist saw when uploading. Price and splits are frozen into every buyer sheet. For example, a RM 1,000 licence at 15% leaves RM 850 for contributors. Multi-source licences add the artist-set fees, and each source's contributors divide its own proceeds.

PNG artwork retains its uploaded dimensions up to 4096 pixels per side. When separately allowed, an SVG master remains vector in an original-print licence and is rasterised at up to 2048 pixels for print variants. Remixes use the studio's 512-pixel repeat engine. Public previews are watermarked and bounded to 240 pixels. The manufacturing record gives the raster and SVG plate resolutions for the workshop to check. The archive studies remain available for design experiments. The commercial catalogue starts empty.

The private masters, signed sheets, samples and financial records live in `ledger.sqlite3` under `BATIK_DATA_DIR`. Use a persistent volume and back up the data directory. When serving the pilot over HTTPS, set `BATIK_COOKIE_SECURE=1`. Serve the frontend and `/api` on the same origin. State-changing market API calls require the `X-Batik-Action: 1` header. The browser interface supplies it automatically.

## Prepare the first collection

Start with 6–12 designs from two or three artists who have approved the terms. The archive contains illustrative studies. No artist originals or sample stories are bundled.

- In **My desk**, artists can set their public biography and upload original designs. On each draft, open **Cloth, wax work and garment photos**. Add permission-cleared JPEG or PNG views with captions and credits. Each view accepts one file up to 3 MiB, with replacement while the design is a draft. Never use a private master as a public photograph. Check artist terms, splits, photo permissions, starting RM price and permitted uses before publication. Existing submissions without photos use the watermarked design preview.
- Share a published design, collection, artist page or case study using **Copy link**. The shared service renders searchable titles, canonical links, Open Graph previews and a sitemap at `/sitemap.xml`. Withdrawn or exclusively reserved works leave the public catalogue.
- Use **Try the studio** for a guided Kawung Beton colour change and a watermarked PNG garment simulation. **Advanced** carries the chosen colour into the existing studio for inspection and export. Direct project, proof, palette and archive links still open the full editor.

## Process a quote

1. Visitors can request a quote without creating an account. The initial price covers the design licence. Coordinate sampling, fabric and production separately. Guests must save the private order link, including its fragment. The server stores a hash of the random key. Anyone with that link can open the order and attach it to a buyer account. Attaching it disables the guest key. Signed-in buyers see their requests in **My desk**.
2. The operator opens **Quote requests & orders**, checks the brief, assigns a registered workshop and issues a proof, or declines with a reason. The buyer and operator can send the separate **team approval link** manually. Anyone holding that link can approve the proof. Artists can see order progress without buyer contact details. Workshop accounts see assigned jobs without a signing link.
3. After approval, send the invoice manually. Record only a cleared payment and its external reference. This reuses the existing licence, allocation and download workflow. Guests must attach the order to a buyer account for production files. The assigned workshop can download directly after settlement. Refresh the order to check progress. The application sends no automated email and collects no payments.
4. A workshop can add a private sample. For a case study, use a paid finished design with a cloth photo that is still available. On the latest accepted sample, enter the artwork concept, workshop process and outcome. Record permission from all parties and the private release reference. The public story contains the approved copy and imagery. The operator can unpublish it. The homepage features the newest available story and its artist.
5. The operator's **Design views and licence conversions** report counts recorded page opens, visits followed by a quote and visits with a cleared licence. Repeat visits count separately. The last column also counts requests and payments without a visit event. Direct buyer sheets are excluded.

### Connect the Pages preview later

By default, Pages runs in the browser. Once a shared installation is available, set the GitHub repository variable `BATIK_MARKET_URL` to its public HTTPS origin and rebuild Pages. For local static builds use `NEXT_PUBLIC_BATIK_MARKET_URL`. Catalogue entry points then lead to the shared service. Existing practice data stays on the device. No private orders, artist uploads or API keys belong in this variable or the static build.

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
5. Inspect **Design**, **Workshop**, **Sources** or **File data** for the displayed proof. **Export bundle** downloads its repeat, dye layers, attribution and measured specification. Composition changes take effect on the next generation. If controls have pending changes, the export still uses the displayed proof.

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
| `backend/assets/swatches/` | Catalogue with source URLs and twelve original SVG/PNG pairs. |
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
