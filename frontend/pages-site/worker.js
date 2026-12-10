import { initWasm, Resvg } from "@resvg/resvg-wasm";

let engine, dispatch, fs, mount, lockName;
let queue = Promise.resolve();

function sync(populate) {
  return new Promise((resolve, reject) =>
    fs.syncfs(populate, (error) => (error ? reject(error) : resolve())),
  );
}

function locked(fn) {
  if (!navigator.locks)
    throw Error(
      "This browser needs Web Locks to safely save the local workspace. Open the site in a current browser.",
    );
  return navigator.locks.request(lockName, fn);
}

async function checkedBytes(url, hash) {
  const response = await fetch(url);
  if (!response.ok)
    throw Error("A browser-engine file could not be downloaded.");
  const bytes = await response.arrayBuffer();
  const actual = [
    ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  ]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  if (actual !== hash)
    throw Error(
      "The browser engine was updated. Reload the site to use the current version.",
    );
  return bytes;
}

async function start(config) {
  if (engine) return;
  self.postMessage({ phase: "Downloading the browser textile engine…" });
  const runtimeURL = config.root + "site/runtime-0.29.0/";
  importScripts(runtimeURL + "pyodide.js");
  const py = await self.loadPyodide({ indexURL: runtimeURL });
  const [archive] = await Promise.all([
    checkedBytes(
      config.root + "site/engine.zip?v=" + config.engineHash,
      config.engineHash,
    ),
    py.loadPackage([
      "numpy",
      "opencv-python",
      "Pillow",
      "fastapi",
      "sqlite3",
      "hashlib",
    ]),
    initWasm(
      await checkedBytes(config.root + "site/resvg.wasm", config.svgHash),
    ),
  ]);
  self.batikRasterize = (xml) => {
    const renderer = new Resvg(xml);
    let rendered;
    try {
      rendered = renderer.render();
      return rendered.asPng().slice();
    } finally {
      rendered?.free();
      renderer.free();
    }
  };
  fs = py.FS;
  fs.mkdirTree("/app");
  py.unpackArchive(archive, "zip", { extractDir: "/app" });
  // IDBFS names the IndexedDB database after the mount point. Isolate each project site.
  mount = "/batik-" + encodeURIComponent(new URL(config.root).pathname);
  lockName = "BatikFoundation:" + mount;
  fs.mkdirTree(mount);
  fs.mount(fs.filesystems.IDBFS, {}, mount);
  py.globals.set("batik_mount", mount);
  self.postMessage({ phase: "Opening the local archive…" });
  await locked(async () => {
    await sync(true);
    await py.runPythonAsync(
      "import sys, os\nsys.path.insert(0, '/app')\nos.environ['BATIK_DATA_DIR'] = batik_mount\nos.environ['BATIK_FROZEN_MODEL'] = '/app/model.json'\nimport bridge\nbridge.db.initialize()",
    );
    await sync(false);
  });
  dispatch = py.globals.get("bridge").dispatch;
  engine = py;
}

async function perform(message) {
  const { port, config, method, path, bytes, contentType, session } = message;
  try {
    await start(config);
    const reply = await locked(async () => {
      await sync(true);
      const result = await dispatch(
        method,
        path,
        new Uint8Array(bytes),
        contentType,
        session,
      );
      try {
        const [status, type, disposition, cookie, data] = result.toJs();
        // Copy bytes before releasing Python-owned memory.
        const body = new Uint8Array(data).slice().buffer;
        if (method !== "GET" && method !== "HEAD") await sync(false);
        return { status, type, disposition, cookie, body };
      } finally {
        result.destroy();
      }
    });
    port.postMessage(reply, [reply.body]);
  } catch (e) {
    console.error("BatikFoundation browser engine", e);
    port.postMessage({
      error: engine
        ? "The local operation could not finish. Please try again."
        : "The browser engine could not start. Check your connection to the runtime download and reload this page.",
    });
  } finally {
    port.close();
    self.postMessage({ phase: "" });
  }
}

self.onmessage = (event) => {
  queue = queue.then(() => perform(event.data));
};
