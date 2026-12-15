import type { MetadataRoute } from "next";
import { catalogue, siteOrigin } from "@/lib/catalogue-server";
import { marketPath } from "@/lib/market";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const c = await catalogue();
  const paths = new Set(["/", "/licensing", "/studio"]);
  for (const w of c.works) {
    paths.add(marketPath("designs", w.id));
    paths.add(marketPath("collections", w.collection_id));
    for (const person of w.shares)
      paths.add(marketPath("artists", person.artist));
  }
  for (const s of c.stories ?? []) paths.add(marketPath("stories", s.id));
  return [...paths].map((path) => ({ url: siteOrigin + path }));
}
