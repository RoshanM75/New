import { api, type Method } from "./api";

export type Role = "artist" | "buyer" | "workshop" | "operator";
export type Member = { handle: string; name: string; role: Role };
export type Terms = {
  fee_minor: number;
  max_run: number;
  recolour: boolean;
  remix: boolean;
  training: boolean;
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
