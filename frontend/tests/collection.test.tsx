import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useTestLedger } from "./testLedger";
import OrderPage from "@/components/market/OrderPage";
import Showcase, { Spotlight } from "@/components/market/Showcase";
import {
  market,
  marketPath,
  publicRecord,
  type Work,
  type Catalogue,
  type Metric,
} from "@/lib/market";

const password = randomUUID();
useTestLedger(password);

it("keeps studies separate from the empty artist catalogue", () => {
  const empty = { works: [], commission_bps: 1500 };
  render(<Spotlight initial={empty} />);
  expect(screen.getByText("Archive studies")).toBeTruthy();
  expect(screen.queryByText("Featured artist")).toBeNull();
  expect(publicRecord(empty, "designs", "kawung-beton")).toBeNull();
});

it("shows only approved listings and follows the guest order through a private decline", async () => {
  const handle = "catalog-artist";
  await market("/register", {
    name: "QA Maker",
    handle,
    role: "artist",
    password,
  });
  await market("/profile", { biography: "Colour and line studies." }, "PUT");
  const data = new FormData();
  data.set(
    "details",
    JSON.stringify({
      collection: "Test collection",
      region: "Kelantan",
      shares: [{ artist: handle, bps: 10000 }],
      terms: {
        fee_minor: 25000,
        max_run: 100,
        recolour: true,
        remix: false,
        training: false,
        exclusive: false,
        restricted: false,
        rights_note: "Testing only",
      },
    }),
  );
  data.set(
    "files",
    new File(
      [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><rect width="80" height="40" fill="#827057"/><circle cx="30" cy="24" r="12" fill="#cccc99"/></svg>',
      ],
      "Garden.svg",
      { type: "image/svg+xml" },
    ),
  );
  const [{ id }] = await market<Work[]>("/works", data);
  expect((await market<Catalogue>("/catalogue")).works).toHaveLength(0);
  await market("/works/" + id + "/submit", {});
  await market("/login", { handle: "qa-operator", password });
  await market("/works/" + id + "/review", {
    decision: "publish",
    note: "Test listing",
    clearance: "Test approval",
  });
  await market("/logout", {});
  const catalog = await market<Catalogue>("/catalogue");
  expect(catalog.works[0].shares[0]).toEqual({
    artist: handle,
    name: "QA Maker",
  });
  expect(publicRecord(catalog, "artists", handle)?.description).toEqual(
    "Colour and line studies.",
  );
  expect(
    publicRecord(catalog, "collections", catalog.works[0].collection_id)?.title,
  ).toEqual("Test collection");
  expect(publicRecord(catalog, "orders", id)).toBeNull();
  render(<Showcase kind="designs" id={id} initial={catalog} />);
  expect(
    screen.getByRole("link", { name: "QA Maker" }).getAttribute("href"),
  ).toBe(marketPath("artists", handle));
  expect(
    screen.getByRole("link", { name: "Request a quote" }).getAttribute("href"),
  ).toBe("#quote");
  fireEvent.click(screen.getByRole("button", { name: "Kebaya" }));
  expect(
    (screen.getByLabelText("Garment for proof") as HTMLSelectElement).value,
  ).toBe("kebaya");
  expect(screen.getByLabelText(/Units · up to 100/).getAttribute("max")).toBe(
    "100",
  );
  cleanup();
  const secret = "a".repeat(64);
  const body = {
    work: id,
    secret,
    email: "qa@example.org",
    contact: "Test buyer",
    units: 10,
    project: "Uniform design",
    method: "mill_digital",
    scale_mm: 60,
    territory: "Malaysia",
    use: "Staff shirts",
    garment: "kebaya",
  };
  const order = await market<{ id: string; guest: boolean }>("/quotes", body);
  expect(order.guest).toBe(true);
  window.history.replaceState(
    null,
    "",
    marketPath("orders", order.id) + "#" + secret,
  );
  render(<OrderPage id={order.id} />);
  await screen.findByRole("button", { name: "Copy private order link" });
  expect(screen.queryByRole("link", { name: "Open proof" })).toBeNull();
  cleanup();
  await market("/login", { handle: "qa-operator", password });
  const [funnel] = await market<Metric[]>("/funnel");
  // Quote submissions still work when the visit beacon was unavailable.
  expect(funnel).toMatchObject({
    views: 1,
    quoted_views: 0,
    requests: 1,
    paid: 0,
  });
  await market("/orders/" + order.id + "/decline", {
    reason: "This run is unavailable.",
  });
  await market("/logout", {});
  render(<OrderPage id={order.id} />);
  await screen.findByText("This run is unavailable.");
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  expect(screen.queryByRole("link", { name: "Open proof" })).toBeNull();
  window.history.replaceState(null, "", "/");
});
