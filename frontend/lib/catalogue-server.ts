import { cache } from "react";
import type { Catalogue } from "./market";

// All social crawlers receive the same public, current catalogue as an anonymous buyer.
export const siteOrigin = (
  process.env.BATIK_SITE_ORIGIN || "http://localhost:3000"
).replace(/\/$/, "");
export const catalogue = cache(async (): Promise<Catalogue> => {
  const origin = (
    process.env.BATIK_API_ORIGIN || "http://127.0.0.1:8000"
  ).replace(/\/$/, "");
  const res = await fetch(origin + "/api/market/catalogue", {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error("The design catalogue is unavailable.");
  return res.json();
});
