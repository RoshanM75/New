import { api, type Method } from "./api";

export type Role = "artist" | "buyer" | "workshop" | "operator";
export type Member = { handle: string; name: string; role: Role };
export type Terms = {
  fee_minor: number;
  max_run: number;
  recolour: boolean;
  remix: boolean;
  training: boolean;
  include_source?: boolean;
  exclusive: boolean;
  restricted: boolean;
  rights_note?: string;
};
export type Share = {
  artist: string;
  name: string;
  bps: number;
  accepted: number;
};
export type Work = {
  photos: { kind: "cloth" | "wax" | "garment"; url: string; caption: string }[];
  collection_id: string;
  agreement_id: string | null;
  commission_bps: number;
  id: string;
  title: string;
  owner: string;
  collection: string;
  region: string;
  sha256: string;
  terms: Terms;
  status: string;
  review_note: string;
  shares: Share[];
  image: string;
};
export type Source = {
  include_source?: boolean;
  commission_bps: number;
  work_id: string;
  title: string;
  sha256: string;
  fee_minor: number;
  exclusive: boolean;
  restricted: boolean;
  credits: { name: string; artist?: string; amount_minor?: number }[];
};
export type Sheet = {
  id: string;
  state: "draft" | "invoiced" | "paid" | "cancelled";
  choice: number | null;
  signed_by: string | null;
  approved_at: string | null;
  paid_at: string | null;
  buyer?: string;
  workshop?: string;
  share_code?: string;
  brief: {
    project: string;
    use: string;
    units: number;
    territory: string;
    method: Method;
    mode: "finished" | "remix";
    scale_mm: number;
    garment: "kemeja" | "kebaya" | "tunic";
  };
  quote: {
    sources: Source[];
    options: { name: string; colours: string[] }[];
    size_px: [number, number];
    total_minor: number;
    platform_minor: number;
  };
  samples?: {
    id: string;
    author: string;
    note: string;
    verdict: string;
    story_id?: string | null;
    created_at: string;
  }[];
};
export type Earning = {
  sheet: string;
  artist: string;
  amount_minor: number;
  payout_ref: string | null;
  payout_date: string | null;
  project: string;
  units: number;
  use: string;
  works: string[];
};
export type Desk = { works: Work[]; sheets: Sheet[]; earnings: Earning[] };
export const money = (minor: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    minor / 100,
  );
export const field = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim();
export const stateName = {
  draft: "Awaiting approval",
  invoiced: "Awaiting payment",
  paid: "Licensed",
  cancelled: "Cancelled",
};
export function market<T>(path: string, body?: unknown, method = "POST") {
  const opts =
    body === undefined
      ? undefined
      : {
          method,
          headers:
            body instanceof FormData
              ? { "X-Batik-Action": "1" }
              : { "X-Batik-Action": "1", "Content-Type": "application/json" },
          body: body instanceof FormData ? body : JSON.stringify(body),
        };
  return api<T>("/api/market" + path, opts as RequestInit | undefined);
}

export type Story = {
  id: string;
  work: string;
  title: string;
  concept: string;
  making: string;
  result: string;
  published_at: string;
};
export type Listing = Omit<Work, "shares"> & {
  shares: Pick<Share, "artist" | "name">[];
};
export type Catalogue = {
  works: Listing[];
  commission_bps: number;
  profiles?: Record<string, string>;
  stories?: Story[];
};
export type OrderSummary = {
  id: string;
  title: string;
  work: string;
  state: "requested" | "declined" | Sheet["state"];
  brief: Omit<Sheet["brief"], "mode">;
  requested_at: string;
  total_minor: number;
  sample: "revise" | "accepted" | null;
};
export type Order = OrderSummary & {
  role: Role | "guest";
  contact?: string;
  email?: string;
  sheet?: Sheet;
  declined?: string;
  approval_code?: string;
};
export type Metric = {
  id: string;
  title: string;
  views: number;
  quoted_views: number;
  paid_views: number;
  requests: number;
  paid: number;
};
export const stages = {
  ...stateName,
  requested: "Quote requested",
  declined: "Declined",
};
export const displayPhoto = (w: Listing) =>
  w.photos.find((p) => p.kind === "cloth")?.url ?? w.photos[0]?.url ?? w.image;
export const storyImage = (id: string) =>
  "/api/market/stories/" + id + "/photo";
export const kinds = ["designs", "artists", "collections", "stories"] as const;
export type Kind = (typeof kinds)[number];
export const marketPath = (kind: Kind | "orders", id: string) =>
  "/licensing/" + kind + "/" + encodeURIComponent(id);
export function publicRecord(c: Catalogue, kind: string, key: string) {
  const story =
    kind === "stories" ? c.stories?.find((s) => s.id === key) : undefined;
  const works = c.works.filter((w) =>
    kind === "artists"
      ? w.shares.some((s) => s.artist === key)
      : kind === "designs"
        ? w.id === key
        : kind === "collections"
          ? w.collection_id === key
          : kind === "stories" && w.id === story?.work,
  );
  const work = works[0];
  if (!work) return null;
  const credit = work.shares.map((s) => s.name).join(" & ");
  const title =
    story?.title ??
    (kind === "artists"
      ? work.shares.find((s) => s.artist === key)!.name
      : kind === "collections"
        ? work.collection
        : work.title);
  const description =
    story?.concept ??
    ((kind === "artists" && c.profiles?.[key]) ||
      (kind === "designs"
        ? credit +
          " · " +
          work.region +
          " · Licence from " +
          money(work.terms.fee_minor) +
          " for up to " +
          work.terms.max_run +
          " units."
        : works.map((w) => w.title).join(", ") +
          " · Batik designs available to license."));
  return {
    kind,
    key,
    work,
    works,
    story,
    title,
    description,
    credit,
    photo: story ? storyImage(story.id) : displayPhoto(work),
  };
}
