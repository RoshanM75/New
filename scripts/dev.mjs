import { spawn } from "node:child_process";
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
const portFlag = args.findIndex((x) => x === "--port" || x === "-p");
const webPort =
  (portFlag >= 0 ? args[portFlag + 1] : undefined) ||
  process.env.PORT ||
  "3000";
const env = {
  ...process.env,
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
await import("../frontend/scripts/sync-archive.mjs");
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
  ],
  root,
);
start(
  process.execPath,
  [
    next,
    "dev",
    "--webpack",
    "--hostname",
    process.env.BATIK_WEB_HOST || "127.0.0.1",
    "--port",
    webPort,
  ],
  front,
);
