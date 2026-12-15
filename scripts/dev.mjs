import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const front = join(root, "frontend");
const next = join(front, "node_modules", "next", "dist", "bin", "next");
const localPython = join(
  root,
  ".venv",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
if (!existsSync(next)) {
  console.error(
    "Install the frontend dependencies first: npm --prefix frontend ci",
  );
  process.exit(1);
}
const python =
  process.env.BATIK_PYTHON ||
  (existsSync(localPython) ? localPython : "python");
const apiPort = process.env.BATIK_API_PORT || "8000";
const args = process.argv.slice(2);
const production = args.includes("--production");
if (production && !existsSync(join(front, ".next", "BUILD_ID"))) {
  console.error(
    "Run npm run build before starting the shared production service.",
  );
  process.exit(1);
}
const portFlag = args.findIndex((x) => x === "--port" || x === "-p");
const webPort =
  (portFlag >= 0 ? args[portFlag + 1] : undefined) ||
  process.env.PORT ||
  "3000";
const siteOrigin =
  process.env.BATIK_SITE_ORIGIN || "http://localhost:" + webPort;
const site = new URL(siteOrigin);
if (
  !["http:", "https:"].includes(site.protocol) ||
  site.origin !== siteOrigin.replace(/\/$/, "")
) {
  throw Error(
    "BATIK_SITE_ORIGIN must be an HTTP or HTTPS origin without a path.",
  );
}
const env = {
  ...process.env,
  BATIK_SITE_ORIGIN: site.origin,
  BATIK_COOKIE_SECURE:
    site.protocol === "https:" ? "1" : process.env.BATIK_COOKIE_SECURE,
  BATIK_API_ORIGIN: "http://127.0.0.1:" + apiPort,
  NEXT_TELEMETRY_DISABLED: "1",
};
const children = [];
let stopping = false;
function end(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children)
    if (child.exitCode === null) child.kill("SIGTERM");
  process.exitCode = code;
}
function start(command, argv, cwd) {
  const child = spawn(command, argv, { cwd, env, stdio: "inherit" });
  children.push(child);
  child.on("error", (err) => {
    console.error(err.message);
    end(1);
  });
  child.on("exit", (code, signal) => {
    if (!stopping) end(code ?? (signal ? 1 : 0));
  });
  return child;
}
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => end(0));
if (!production) await import("../frontend/scripts/sync-archive.mjs");
start(
  python,
  [
    "-m",
    "uvicorn",
    "backend.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    apiPort,
    ...(production ? ["--no-access-log"] : []),
  ],
  root,
);
// Start accepting shared orders only when the ledger is ready.
if (production) {
  const deadline = Date.now() + 60000;
  while (!stopping) {
    try {
      const res = await fetch(env.BATIK_API_ORIGIN + "/api/health", {
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok && (await res.json()).status === "ready") break;
    } catch {
      // Imports and database initialization can take a few seconds.
    }
    if (Date.now() >= deadline) {
      console.error("The local API did not become ready.");
      end(1);
      break;
    }
    await sleep(250);
  }
}
if (!stopping)
  start(
    process.execPath,
    [
      next,
      ...(production ? ["start"] : ["dev", "--webpack"]),
      "--hostname",
      process.env.BATIK_WEB_HOST || "127.0.0.1",
      "--port",
      webPort,
    ],
    front,
  );
