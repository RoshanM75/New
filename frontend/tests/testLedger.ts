import { beforeAll, afterAll, afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

type Reply = { id: number; status: number; body: unknown };

export function useTestLedger(operatorPassword?: string) {
  const pending = new Map<number, (r: Reply) => void>();
  let child: ReturnType<typeof spawn>;
  let seq = 0;
  beforeAll(async () => {
    const root = resolve(process.cwd(), "..");
    const python = resolve(
      root,
      ".venv",
      process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
    );
    child = spawn(
      process.env.BATIK_PYTHON || (existsSync(python) ? python : "python"),
      ["-u", "-m", "backend.tests.ui_bridge"],
      {
        cwd: root,
        env: {
          ...process.env,
          LOKY_MAX_CPU_COUNT: "2",
          BATIK_TEST_OPERATOR_PASSWORD: operatorPassword || "",
        },
        stdio: ["pipe", "pipe", "inherit"],
      },
    );
    createInterface({ input: child.stdout! }).on("line", (line) => {
      const msg = JSON.parse(line) as Reply;
      pending.get(msg.id)?.(msg);
      pending.delete(msg.id);
    });
    child.on("exit", () => {
      for (const [id, receive] of pending)
        receive({ id, status: 503, body: { detail: "Test service exited" } });
      pending.clear();
    });
    vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
      const id = ++seq;
      const packet: Record<string, unknown> = {
        id,
        path: input,
        method: init.method || "GET",
        headers: init.headers || {},
      };
      if (typeof init.body === "string") packet.body = JSON.parse(init.body);
      if (init.body instanceof FormData) {
        const fields: Record<string, string> = {},
          files = [];
        for (const [key, value] of init.body.entries()) {
          if (typeof value === "string") {
            fields[key] = value;
            continue;
          }
          const content = await new Promise<string>((done, fail) => {
            const reader = new FileReader();
            reader.onload = () => done(String(reader.result).split(",")[1]);
            reader.onerror = fail;
            reader.readAsDataURL(value);
          });
          files.push({ key, name: value.name, type: value.type, content });
        }
        packet.form = { fields, files };
        packet.headers = Object.fromEntries(
          Object.entries(init.headers || {}).filter(
            ([k]) => k.toLowerCase() !== "content-type",
          ),
        );
      }
      const result = new Promise<Reply>((done) => pending.set(id, done));
      child.stdin!.write(JSON.stringify(packet) + "\n");
      const r = await result;
      return {
        ok: r.status >= 200 && r.status < 300,
        status: r.status,
        json: async () => r.body,
      };
    });
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    const ready = await fetch("/api/health");
    if (!ready.ok) throw Error("The test API did not start.");
  });
  afterEach(() => cleanup());
  afterAll(() => {
    child.stdin?.end();
    vi.unstubAllGlobals();
  });
}
