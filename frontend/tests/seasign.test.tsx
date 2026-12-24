import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, fireEvent, screen } from "@testing-library/react";
import Seasign from "@/components/seasign/Seasign";
import {
  pieces,
  fresh,
  totals,
  sharedBoard,
  cut,
  coast,
} from "@/components/seasign/library";
import { colours } from "@/components/seasign/pixels";

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("keeps cultural sources and permitted garments on every stock study", () => {
  expect(pieces).toHaveLength(12);
  expect(coast).toHaveLength(6);
  expect(new Set(pieces.map((x) => x.origin)).size).toBe(4);
  for (const p of pieces) {
    expect(p.uses).toContain(fresh(p).garment);
    expect(p.link).toMatch(/^https:\/\//);
    expect(p.edit || !p.move).toBe(true);
  }
});
it("calculates artist shares once per run and keeps sample prices separate", () => {
  const cloud = fresh(pieces.find((p) => p.id === "mega-mendung")!);
  expect(cut(100.1)).toBe(15.02);
  expect(totals([cloud])).toEqual({
    rights: 1000,
    artist: 850,
    sample: 400,
    service: 200,
    total: 1600,
  });
  const b = totals([cloud, fresh(pieces[0])]);
  expect(b.total).toBe(3120);
  expect(b.artist).toBe(1632);
});
it("only allows public study IDs and colours into board links", () => {
  const data = {
    id: "first",
    name: "Clouds",
    palette: ["#123456", "bad"],
    items: ["photo", "mega-mendung", "mega-mendung", "invented"],
    ref: "private",
    reports: ["example"],
  };
  const parsed = sharedBoard(encodeURIComponent(JSON.stringify(data)))!;
  expect(parsed.items).toEqual(["mega-mendung"]);
  expect(parsed.id).not.toBe(data.id);
  expect(Object.keys(parsed).sort()).toEqual([
    "id",
    "items",
    "name",
    "palette",
  ]);
  expect(parsed.palette).toEqual(["#123456"]);
  expect(sharedBoard("%not-an-input")).toBeUndefined();
});
it("extracts two colours without changing the source pixels", () => {
  const source = new Uint8ClampedArray(4000);
  for (let i = 0; i < source.length; i += 4)
    source.set(i % 8 ? [200, 25, 31, 255] : [25, 50, 140, 255], i);
  const original = source.slice();
  expect(colours(source, 2)).toEqual(["#19328c", "#c8191f"]);
  expect(source).toEqual(original);
});
it("filters studies and keeps a chosen design on the device", async () => {
  render(<Seasign start="designs" />);
  fireEvent.change(await screen.findByRole("searchbox"), {
    target: { value: "Cambodia" },
  });
  expect(screen.getAllByRole("article")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: /Save River check/ }));
  cleanup();
  render(<Seasign start="boards" />);
  expect(await screen.findByText("River check")).toBeTruthy();
  expect(screen.getByText(/Private images/)).toBeTruthy();
});
it("keeps an artist draft private until display and sale are both allowed", async () => {
  render(<Seasign start="join" />);
  for (const [name, value] of [
    ["Artist or group name", "Maker"],
    ["Place", "Kelantan"],
    ["How do you make the work?", "Batik"],
    ["Tell your story", "My first study"],
  ]) {
    fireEvent.change(await screen.findByLabelText(name), { target: { value } });
  }
  const click = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  click("Continue");
  fireEvent.change(screen.getByLabelText("Artwork name"), {
    target: { value: "Rose" },
  });
  click("Use a sample drawing");
  click("Continue");
  expect(
    screen
      .getAllByRole("checkbox")
      .every((n) => !(n as HTMLInputElement).checked),
  ).toBe(true);
  click("Continue");
  expect(screen.queryByText("Submit for practice review")).toBeNull();
  click("Back");
  fireEvent.click(screen.getByLabelText("Show a small marked preview"));
  fireEvent.click(screen.getByLabelText("Use in products for sale"));
  click("Continue");
  expect(
    (
      screen.getByRole("button", {
        name: "Submit for practice review",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("checkbox"));
  click("Submit for practice review");
  cleanup();
  window.history.replaceState(null, "", "/");
  render(<Seasign start="desk" />);
  expect(await screen.findByText(/Rose · In review/)).toBeTruthy();
  click("Approve as practice reviewer");
  click("Withdraw");
  expect(screen.getByText(/Rose · Withdrawn/)).toBeTruthy();
});
