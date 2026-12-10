import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import Archive from "@/components/Archive";
import Studio from "@/components/Studio";
import userEvent from "@testing-library/user-event";

type Reply = { id: number; status: number; body: unknown };
const pending = new Map<number, (r: Reply) => void>();
let child: ReturnType<typeof spawn>;
let seq = 0;
beforeAll(() => {
  const root = resolve(process.cwd(), "..");
  const venv = resolve(
    root,
    ".venv",
    process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
  );
  child = spawn(
    process.env.BATIK_PYTHON || (existsSync(venv) ? venv : "python"),
    ["-u", "-m", "backend.tests.ui_bridge"],
    {
      cwd: root,
      env: { ...process.env, LOKY_MAX_CPU_COUNT: "2" },
      stdio: ["pipe", "pipe", "inherit"],
    },
  );
  createInterface({ input: child.stdout! }).on("line", (line) => {
    const msg = JSON.parse(line) as Reply;
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  });
  child.on("exit", () => {
    for (const [id, receive] of pending) {
      receive({ id, status: 503, body: { detail: "Test service exited" } });
    }
    pending.clear();
  });
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const id = ++seq;
    const packet: Record<string, unknown> = {
      id,
      path: input,
      method: init.method || "GET",
    };
    if (typeof init.body === "string") packet.body = JSON.parse(init.body);
    if (init.body instanceof FormData) {
      const f = init.body.get("file") as File;
      const encoded = await new Promise<string>((done, fail) => {
        const reader = new FileReader();
        reader.onload = () => done(String(reader.result).split(",")[1]);
        reader.onerror = fail;
        reader.readAsDataURL(f);
      });
      packet.multipart = {
        file: encoded,
        name: f.name,
        type: f.type,
        metadata: init.body.get("metadata"),
      };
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
});
afterEach(() => cleanup());
afterAll(() => {
  child.stdin?.end();
  vi.unstubAllGlobals();
});
async function loaded() {
  await waitFor(
    () =>
      expect(
        screen
          .getByRole("link", { name: "Export bundle" })
          .getAttribute("href"),
      ).toMatch(/\/bundle$/),
    { timeout: 20000 },
  );
}
describe("Archive and studio with the FastAPI ledger", () => {
  it("filters the archive and passes an accession to the studio", async () => {
    render(<Archive />);
    expect(document.querySelectorAll(".specimen-card").length).toBe(6);
    fireEvent.click(screen.getByRole("button", { name: "Malaysia" }));
    expect(document.querySelectorAll(".specimen-card").length).toBe(2);
    fireEvent.change(screen.getByLabelText("Search specimens"), {
      target: { value: "pucuk" },
    });
    expect(document.querySelectorAll(".specimen-card").length).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "List view" }));
    fireEvent.click(document.querySelector(".specimen-card")!);
    expect(
      screen.getByRole("link", { name: "Use in studio" }).getAttribute("href"),
    ).toBe("/studio?context=pucuk-rebung");
    fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("generates, inspects all four modes, edits constraints and restores a proof", async () => {
    render(<Studio />);
    await loaded();
    const initial = screen
      .getByRole("link", { name: "Export bundle" })
      .getAttribute("href");
    fireEvent.click(
      screen.getByRole("button", { name: "4 × 4 seamless fabric bolt" }),
    );
    expect(
      (document.querySelector(".proof-pattern") as HTMLElement).style
        .backgroundSize,
    ).toBe("25% 25%");
    fireEvent.click(screen.getByRole("button", { name: "Seam grid" }));
    expect(document.querySelector(".seam-grid.four")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByText("125%")).toBeTruthy();
    fireEvent.keyDown(document.querySelector(".stage")!, { key: "ArrowRight" });
    expect(
      (document.querySelector(".canvas-world") as HTMLElement).style.transform,
    ).toContain("18px");
    fireEvent.click(screen.getByRole("button", { name: "Fit to viewport" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Separated dye layers" }),
    );
    const overlays = document.querySelectorAll(".separation").length;
    fireEvent.click(document.querySelector(".layer-switches button")!);
    expect(document.querySelectorAll(".separation").length).toBe(overlays - 1);
    fireEvent.click(
      screen.getByRole("button", { name: "Garment drape preview" }),
    );
    for (const kind of ["kebaya", "Resort tunic", "kemeja"]) {
      fireEvent.click(screen.getByRole("button", { name: kind }));
      expect(
        document
          .querySelector(".garment-drawing svg title")
          ?.textContent?.toLowerCase(),
      ).toContain(kind.split(" ").at(-1)!.toLowerCase());
      expect(
        document
          .querySelector(".garment-drawing pattern image")
          ?.getAttribute("href"),
      ).toContain("/assets/repeat.png");
    }
    fireEvent.click(screen.getByRole("button", { name: "Single repeat tile" }));
    fireEvent.change(
      screen.getByLabelText("Filter studio swatches by region"),
      { target: { value: "Surakarta, Central Java" } },
    );
    expect(document.querySelectorAll(".tray button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Parang Kusumo" }));
    fireEvent.click(screen.getByRole("button", { name: "Digital Mill" }));
    fireEvent.change(screen.getByLabelText("Dye-bath limit"), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByLabelText("Motif scale"), {
      target: { value: "97" },
    });
    fireEvent.change(screen.getByLabelText("Variation seed"), {
      target: { value: "42" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate repeat" }));
    await waitFor(
      () =>
        expect(
          screen
            .getByRole("link", { name: "Export bundle" })
            .getAttribute("href"),
        ).not.toBe(initial),
      { timeout: 18000 },
    );
    fireEvent.click(screen.getByRole("button", { name: "Raw JSON" }));
    const spec = JSON.parse(
      document.querySelector(".json-panel pre")!.textContent!,
    );
    expect(spec.constraints).toEqual({
      swatch_ids: ["kawung-beton", "parang-kusumo"],
      method: "mill_digital",
      motif_scale_mm: 97,
      max_dye_baths: 3,
      seed: 42,
    });
    expect(spec.layers).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    const hist = await screen.findByRole("dialog");
    const target = await within(hist).findByRole("button", {
      name: /Kawung Beton Batik Cap/,
    });
    fireEvent.click(target);
    await waitFor(() =>
      expect(
        screen
          .getByRole("link", { name: "Export bundle" })
          .getAttribute("href"),
      ).toBe(initial),
    );
  });
  it("accessions an uploaded SVG, records its contributors, and flags a restricted context", async () => {
    render(<Studio />);
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "Upload swatch" }));
    const form = screen.getByRole("dialog");
    const file = new File(
      [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect width="30" height="30" fill="#f2d3a1"/><circle cx="15" cy="15" r="8" fill="#152e3d"/></svg>',
      ],
      "Drawing.svg",
      { type: "image/svg+xml" },
    );
    await userEvent.upload(within(form).getByLabelText("Swatch file"), file);
    for (const [label, value] of [
      ["Region", "Java"],
      ["Country", "Indonesia"],
      ["Contributor credit", "Studio contributor"],
    ]) {
      fireEvent.change(within(form).getByLabelText(label, { exact: true }), {
        target: { value },
      });
    }
    fireEvent.click(
      within(form).getByLabelText("Flag culturally restricted use"),
    );
    fireEvent.click(
      within(form).getByRole("button", { name: "Add to archive" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), {
      timeout: 10000,
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate repeat" }));
    await screen.findByText("Custodian review", {}, { timeout: 15000 });
    expect(
      screen.getByText("Studio contributor", { exact: false }),
    ).toBeTruthy();
  });
});
