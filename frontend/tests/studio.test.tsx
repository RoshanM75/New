import { describe, expect, it } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import Dashboard from "@/components/Dashboard";
import { readAtelier } from "@/lib/atelier";
import Archive from "@/components/Archive";
import Studio from "@/components/Studio";
import userEvent from "@testing-library/user-event";
import { useTestLedger } from "./testLedger";

useTestLedger();

async function loaded() {
  await waitFor(
    () =>
      expect(
        screen
          .getByRole("link", { name: "Export bundle" })
          .getAttribute("href"),
      ).toMatch(/\/bundle$/),
    // The first real CPU render also fits the reference classifier on a cold ledger.
    { timeout: 45000 },
  );
}
describe("Archive and studio with the FastAPI ledger", () => {
  it("keeps inspiration, favourites and specimen palettes on the dashboard", async () => {
    localStorage.clear();
    const archive = render(<Archive />);
    fireEvent.click(
      screen.getByRole("button", { name: "Favourite Mega Mendung" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /BF.006.*Mega Mendung/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save palette" }));
    fireEvent.click(screen.getByRole("button", { name: "Save to collection" }));
    fireEvent.change(screen.getByLabelText("New collection"), {
      target: { value: "Rain study" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    archive.unmount();
    render(<Dashboard />);
    for (const name of ["Favourites", "Recently viewed", "Inspiration"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      expect(
        document.querySelector(".motif-shelf a")?.getAttribute("href"),
      ).toContain("specimen=mega-mendung");
    }
    expect(screen.getByText("Rain study")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Colour palettes" }));
    expect(
      screen.getByRole("link", { name: "Try in studio" }).getAttribute("href"),
    ).toContain("/studio?palette=");
    window.history.replaceState(null, "", "/");
  });
  it("filters the archive and passes an accession to the studio", async () => {
    render(<Archive />);
    expect(document.querySelectorAll(".specimen-card").length).toBe(12);
    fireEvent.click(screen.getByRole("button", { name: "Malaysia" }));
    expect(document.querySelectorAll(".specimen-card").length).toBe(4);
    const profileType = screen.getByRole("combobox", { name: "Profile type" });
    fireEvent.change(profileType, { target: { value: "Shared motif" } });
    expect(document.querySelectorAll(".specimen-card").length).toBe(3);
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
    fireEvent.change(profileType, { target: { value: "Making technique" } });
    expect(
      screen.getByRole("heading", { name: "No matching specimens" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));
    fireEvent.change(screen.getByLabelText("Search specimens"), {
      target: { value: "batik terap" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /BF.010.*Malaysian block batik/ }),
    );
    const detail = screen.getByRole("dialog");
    expect(within(detail).getByText("Making technique")).toBeTruthy();
    expect(within(detail).getByText("Block-printed batik")).toBeTruthy();
    expect(
      within(detail)
        .getByRole("link", { name: "Use in studio" })
        .getAttribute("href"),
    ).toBe("/studio?context=malaysian-block-batik");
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
    expect(document.querySelectorAll(".tray button")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Sidomukti" })).toBeTruthy();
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
    expect(spec.constraints).toMatchObject({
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
  }, 90000);
  it("saves real versions, reopens a named proof, and keeps undo and exports in sync", async () => {
    localStorage.clear();
    window.history.replaceState(null, "", "/studio");
    const studio = render(<Studio />);
    await loaded();
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const bundle = () =>
      screen.getByRole("link", { name: "Export bundle" }).getAttribute("href");
    const original = bundle();
    fireEvent.change(screen.getByLabelText("Project name"), {
      target: { value: "Indigo study" },
    });
    click("Save version");
    click("Lock colour 1");
    click("Rotate 90 degrees");
    fireEvent.change(screen.getByLabelText("Repeat structure"), {
      target: { value: "mirror" },
    });
    click("Generate repeat");
    await screen.findByText("Saved locally · v2", {}, { timeout: 20000 });
    const updated = bundle();
    expect(updated).not.toBe(original);
    expect(readAtelier().projects[0].versions[0]).toMatchObject({
      proof: { constraints: { rotation: 90, layout: "mirror" } },
      locks: [0],
    });
    click("Undo");
    expect(bundle()).toBe(original);
    click("Redo");
    expect(bundle()).toBe(updated);
    studio.unmount();
    const reopened = render(<Studio />);
    await loaded();
    expect(bundle()).toBe(updated);
    expect(
      (screen.getByLabelText("Project name") as HTMLInputElement).value,
    ).toBe("Indigo study");
    reopened.unmount();
    window.history.replaceState(null, "", "/dashboard");
    render(<Dashboard />);
    click("Duplicate Indigo study");
    click("Save");
    expect(readAtelier().projects).toHaveLength(2);
    expect(screen.getByText("Indigo study copy")).toBeTruthy();
    window.history.replaceState(null, "", "/studio");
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
    fireEvent.click(screen.getByRole("button", { name: "Provenance" }));
    expect(
      screen.getByText("Studio contributor", { exact: false }),
    ).toBeTruthy();
  });
});
