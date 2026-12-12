import { pagesEdition } from "./site";
import catalog from "../../backend/assets/swatches/catalog.json";

export type Method = "batik_cap" | "batik_tulis" | "mill_digital";
export type Credit = { artisan: string; basis_points: number };
export type Specimen = {
  id: string;
  accession: string;
  name: string;
  family: string;
  profile_types: string[];
  crafts: string[];
  aliases: string[];
  related_sources?: { title: string; url: string }[];
  region: string;
  country: string;
  description: string;
  source_url: string | null;
  source_title: string;
  palette: string[];
  credit: string;
  restricted: boolean;
  cultural_note: string;
  kind: "study" | "upload";
  rights_basis: "procedural_study" | "operator_declared";
  image_url: string;
  credits: Credit[];
  sha256: string;
};
export const seeds: Specimen[] = catalog.map((s) => ({
  ...s,
  kind: "study",
  rights_basis: "procedural_study",
  credits: [{ artisan: s.credit, basis_points: 10000 }],
  image_url: "/specimens/" + s.id + ".png",
}));
export const imageOf = (s: Specimen) =>
  s.kind === "study" ? "/specimens/" + s.id + ".png" : s.image_url;
export type Plan = {
  swatch_ids: string[];
  method: Method;
  max_dye_baths: number;
  motif_scale_mm: number;
  seed: number;
  rotation?: 0 | 90 | 180 | 270;
  density?: number;
  layout?: "straight" | "mirror" | "half_drop";
  colours?: (string | null)[];
  recolour_of?: string | null;
};
export type Layer = {
  index: number;
  hex: string;
  coverage: number;
  svg_url: string;
  mask_url: string;
  overlay_url: string;
};
export type Rewards = {
  seamless_continuity_score: number;
  wax_line_feasibility_score: number;
  dye_containment_score: number;
  wax_applicable: boolean;
  minimum_required_wax_mm: number | null;
  measured_min_wax_mm: number;
  measured_p10_wax_mm: number;
  wax_coverage_fraction: number;
  seam_pass: boolean;
  wax_pass: boolean | null;
  containment_pass: boolean | null;
};
export type Run = {
  schema_version: "1.0";
  id: string;
  created_at: string;
  adapter: string;
  constraints: Plan;
  source_names: string[];
  tile_size_px: number;
  motif_classification: {
    source_id: string;
    motif: string;
    probability: number;
  }[];
  calibration: {
    method: string;
    scope: string;
    calibration_count: number;
    evaluation_count: number;
    temperature: number;
    multiclass_brier: number;
    expected_calibration_error: number;
  };
  cultural_guardrail: {
    is_restricted: boolean;
    explanation: string;
    flagged_source_ids: string[];
    policy_reference: string;
  };
  verifiable_rewards: Rewards;
  decision: "sample_ready" | "review";
  manufacturing: {
    repeat_width_mm: number;
    repeat_height_mm: number;
    nominal_dpi: number;
    working_space: string;
    quantization_space: string;
    proposed_reserve_bath: number | null;
    repeat_file: string;
    wax_mask_file: string;
    channel_files: string[];
    process_note: string;
  };
  layers: Layer[];
  attribution: {
    source_id: string;
    accession: string;
    artwork_sha256: string;
    artisan: string;
    share_bps: number;
    rights_basis: "procedural_study" | "operator_declared";
  }[];
  repeat_url: string;
  wax_mask_url: string;
  bundle_url: string;
};
export type HistoryItem = Pick<
  Run,
  | "id"
  | "created_at"
  | "constraints"
  | "source_names"
  | "decision"
  | "repeat_url"
> & { reference?: boolean };
export const methodNames: Record<Method, string> = {
  batik_cap: "Batik Cap",
  batik_tulis: "Batik Tulis",
  mill_digital: "Digital Mill",
};
export const initialPlan: Plan = {
  swatch_ids: ["kawung-beton"],
  method: "batik_cap",
  max_dye_baths: 4,
  motif_scale_mm: 80,
  seed: 17,
  density: 2,
};
export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = pagesEdition
    ? await (await import("../pages-site/client")).localRequest(path, options)
    : await fetch(path, { ...options, cache: "no-store" });
  if (!res.ok) {
    let message =
      "The studio service is unavailable. Check the FastAPI server and retry.";
    try {
      const body = await res.json();
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail))
        message = body.detail.map((v: { msg: string }) => v.msg).join(". ");
    } catch {}
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}
export const errorText = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "The request could not be completed.";
export const formatPct = (n: number) =>
  new Intl.NumberFormat("en", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(n);
