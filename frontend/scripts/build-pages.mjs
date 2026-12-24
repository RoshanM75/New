import { build } from "esbuild";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
  mkdtemp,
} from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import tailwind from "tailwindcss";
import autoprefixer from "autoprefixer";

const marketUrl = process.env.NEXT_PUBLIC_BATIK_MARKET_URL || "";
if (marketUrl) {
  const url = new URL(marketUrl);
  if (
    url.protocol !== "https:" ||
    url.origin !== marketUrl.replace(/\/$/, "")
  ) {
    throw new Error(
      "Use the HTTPS origin of the shared deployment, without a path.",
    );
  }
}

const front = fileURLToPath(new URL("../", import.meta.url));
const root = dirname(front.replace(/\/$/, ""));
const stage = await mkdtemp(join(front, ".pages-build-"));
const dest = join(root, "site");
const hash = (b) => createHash("sha256").update(b).digest("hex");
try {
  const local = join(
    root,
    ".venv",
    process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
  );
  execFileSync(
    process.env.BATIK_PYTHON || (existsSync(local) ? local : "python3"),
    [join(root, "scripts/prepare_pages.py"), stage],
    { cwd: root, stdio: "inherit" },
  );
  const release = JSON.parse(await readFile(join(stage, "build.json"), "utf8"));
  await rm(join(stage, "build.json"));
  const wasm = join(front, "node_modules/@resvg/resvg-wasm/index_bg.wasm");
  await copyFile(wasm, join(stage, "resvg.wasm"));
  release.svgHash = hash(await readFile(wasm));
  const common = {
    absWorkingDir: front,
    outdir: stage,
    bundle: true,
    minify: true,
    charset: "utf8",
    target: ["es2020"],
    entryNames: "[name]-[hash]",
    legalComments: "eof",
    metafile: true,
  };
  const worker = await build({
    ...common,
    entryPoints: { engine: "pages-site/worker.js" },
    format: "iife",
  });
  release.runtimeFile = Object.keys(worker.metafile.outputs)
    .find((k) => k.endsWith(".js"))
    .split("/")
    .at(-1);
  const postcssPlugin = {
    name: "archive-css",
    setup(builder) {
      builder.onLoad({ filter: /globals\.css$/ }, async ({ path }) => {
        const raw = await readFile(path, "utf8");
        const result = await postcss([
          tailwind({
            content: [
              join(front, "components/**/*.tsx"),
              join(front, "app/**/*.tsx"),
            ],
          }),
          autoprefixer(),
        ]).process(raw, { from: path });
        return {
          contents: result.css,
          loader: "css",
          resolveDir: dirname(path),
        };
      });
    },
  };
  const app = await build({
    ...common,
    entryPoints: { app: "pages-site/entry.tsx" },
    format: "esm",
    splitting: true,
    jsx: "automatic",
    alias: { "next/link": join(front, "pages-site/Link.tsx") },
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.NEXT_PUBLIC_BATIK_PAGES": '"1"',
      "process.env.NEXT_PUBLIC_BATIK_MARKET_URL": JSON.stringify(marketUrl),
      __BATIK_RELEASE__: JSON.stringify(release),
    },
    assetNames: "fonts/[name]-[hash]",
    loader: { ".woff2": "file", ".woff": "file" },
    plugins: [postcssPlugin],
  });
  const outputs = Object.keys(app.metafile.outputs);
  const script = outputs
      .find(
        (k) => app.metafile.outputs[k].entryPoint === "pages-site/entry.tsx",
      )
      .split("/")
      .at(-1),
    css = outputs
      .find((k) => k.endsWith(".css"))
      .split("/")
      .at(-1);
  const legal = [];
  for (const name of [
    "react",
    "react-dom",
    "lucide-react",
    "three",
    "@react-three/fiber",
    "react-reconciler",
    "zustand",
    "its-fine",
    "suspend-react",
    "react-use-measure",
    "fflate",
    "@fontsource/inter",
    "@fontsource/instrument-serif",
    "@fontsource/ibm-plex-mono",
    "@resvg/resvg-wasm",
  ]) {
    const dir = join(front, "node_modules", name);
    const file = (await readdir(dir)).find((n) =>
      /^(licen[cs]e|ofl)(\.|$)/i.test(n),
    );
    if (file)
      legal.push(name + "\n" + (await readFile(join(dir, file), "utf8")));
  }
  await writeFile(join(stage, "licenses.txt"), legal.join("\n\n"));
  await mkdir(dest, { recursive: true });
  // Only remove the preceding release's generated files, never unrelated repository files.
  const manifestPath = join(dest, "generated-files.json");
  if (existsSync(manifestPath))
    for (const old of JSON.parse(await readFile(manifestPath, "utf8"))) {
      if (
        typeof old === "string" &&
        /^[\w./-]+$/.test(old) &&
        !old.startsWith("/") &&
        !old.includes("..")
      )
        await rm(join(dest, old), { force: true });
    }
  const files = [];
  const visit = async (from, rel = "") => {
    for (const entry of await readdir(from, { withFileTypes: true })) {
      const key = rel + entry.name;
      if (entry.isDirectory()) await visit(join(from, entry.name), key + "/");
      else {
        await mkdir(dirname(join(dest, key)), { recursive: true });
        await copyFile(join(from, entry.name), join(dest, key));
        files.push(key);
      }
    }
  };
  await visit(stage);
  await writeFile(manifestPath, JSON.stringify(files.sort(), null, 2) + "\n");
  for (const [route, title] of [
    ["", "Textiles of Southeast Asia"],
    ["studio", "Textile studio"],
    ["dashboard", "My atelier"],
    ["licensing", "Artist collections"],
    ["licensing/review", "Buyer approval sheet"],
  ]) {
    const base = route ? "../".repeat(route.split("/").length) : "./";
    const dir = join(root, route);
    await mkdir(dir, { recursive: true });
    const html =
      '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="batik-root" content="' +
      base +
      '"><title>' +
      title +
      ' · SEASIGN</title><meta name="description" content="Explore textiles from Southeast Asia, try patterns on clothing and see how artists earn."><link rel="icon" href="' +
      base +
      'frontend/app/icon.svg"><link rel="stylesheet" href="' +
      base +
      "site/" +
      css +
      '"></head><body><div id="app"><h1>SEASIGN</h1><p>Opening ' +
      title.toLowerCase() +
      '…</p><noscript>Enable JavaScript to use the textile studio.</noscript></div><script type="module" src="' +
      base +
      "site/" +
      script +
      '"></script></body></html>\n';
    await writeFile(join(dir, "index.html"), html);
  }
  await writeFile(join(root, ".nojekyll"), "");
  console.log("GitHub Pages release ready in the repository root.");
} finally {
  await rm(stage, { recursive: true, force: true });
}
