"use client";
import { AssetLink } from "@/components/Asset";
import { useState } from "react";
import {
  PencilLine,
  Download,
  Check,
  TriangleAlert,
  ShieldCheck,
  BookMarked,
  CircleMinus,
} from "lucide-react";
import { logExport } from "@/lib/atelier";
import { type Run, formatPct, methodNames } from "@/lib/api";
function Metric({
  label,
  value,
  pass,
  note,
}: {
  label: string;
  value: number;
  pass: boolean | null;
  note: string;
}) {
  const Icon = pass === null ? CircleMinus : pass ? Check : TriangleAlert;
  return (
    <div className="metric">
      <div>
        <span>{label}</span>
        <span
          className={
            "badge " + (pass === null ? "neutral" : pass ? "pass" : "warn")
          }
        >
          <Icon size={11} />
          {pass === null ? "N/A" : pass ? "Pass" : "Review"}
        </span>
      </div>
      <div className="metric-read">
        <b>{pass === null ? "—" : value.toFixed(3)}</b>
        <small>{note}</small>
      </div>
    </div>
  );
}
export default function Diagnostics({
  run,
  changed,
  name,
  edit,
  disabled,
}: {
  name: string;
  edit: () => void;
  disabled: boolean;
  run: Run | null;
  changed: boolean;
}) {
  const [tab, setTab] = useState("Design");
  const raw = tab === "Raw JSON",
    design = tab === "Design",
    making = tab === "Manufacturing",
    provenance = tab === "Provenance";
  const log = (kind: string) => () => run && logExport(name, run.id, kind);
  const r = run?.verifiable_rewards;
  return (
    <aside className="diagnostics" aria-label="Design checks">
      <div className="inspector-title">
        <h2>Inspector</h2>
        {run && (
          <span
            className={"badge " + (run.decision === "review" ? "warn" : "pass")}
          >
            {run.decision === "review" ? "Review required" : "Ready for a test"}
          </span>
        )}
      </div>
      <div className="report-tabs" aria-label="Inspector sections">
        {["Design", "Manufacturing", "Provenance", "Raw JSON"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t === "Raw JSON"
              ? "File data"
              : t === "Provenance"
                ? "Sources"
                : t === "Manufacturing"
                  ? "Workshop"
                  : t}
          </button>
        ))}
      </div>
      {!run || !r ? (
        <div className="pane-block">
          <p className="muted">
            Create a pattern to check its lines, colours and sources.
          </p>
        </div>
      ) : (
        <>
          <div className="diag-scroll" key={tab}>
            {raw ? (
              <div className="json-panel">
                <div className="eyebrow">
                  Design file · v{run.schema_version}
                </div>
                <pre tabIndex={0}>{JSON.stringify(run, null, 2)}</pre>
                <AssetLink
                  href={run.repeat_url.replace(
                    "repeat.png",
                    "manufacturing.json",
                  )}
                  download="manufacturing.json"
                  onExport={log("Specification JSON")}
                  className="textlink"
                >
                  <Download size={14} />
                  Download JSON
                </AssetLink>
              </div>
            ) : (
              <>
                {design && (
                  <>
                    <section className="pane-block proof-summary">
                      <div className="eyebrow">Current proof</div>
                      <h3>{run.source_names.join(" × ")}</h3>
                      <dl>
                        <dt>Method</dt>
                        <dd>{methodNames[run.constraints.method]}</dd>
                        <dt>Repeat</dt>
                        <dd>
                          {run.manufacturing.repeat_width_mm} ×{" "}
                          {run.manufacturing.repeat_height_mm} mm
                        </dd>
                        <dt>Artwork</dt>
                        <dd>
                          {run.tile_size_px} px ·{" "}
                          {run.manufacturing.nominal_dpi.toFixed(1)} dpi
                        </dd>
                        <dt>Structure</dt>
                        <dd>
                          {(run.constraints.layout ?? "straight").replace(
                            "_",
                            " ",
                          )}{" "}
                          · {run.constraints.rotation ?? 0}°
                        </dd>
                      </dl>
                      {changed && (
                        <p className="small muted">
                          Pending edits will appear after generation. Exports
                          use the displayed proof.
                        </p>
                      )}
                      {run.cultural_guardrail.is_restricted && (
                        <button
                          className="badge warn"
                          onClick={() => setTab("Provenance")}
                        >
                          Ask a local expert
                        </button>
                      )}
                    </section>
                    <section className="pane-block">
                      <h3>Closest patterns in the archive</h3>
                      {run.constraints.swatch_ids.map((key, i) => (
                        <div className="source-probs" key={key}>
                          {run.constraints.swatch_ids.length > 1 && (
                            <div className="tiny mono">
                              {run.source_names[i]}
                            </div>
                          )}
                          {run.motif_classification
                            .filter((c) => c.source_id === key)
                            .slice(0, 2)
                            .map((c) => (
                              <div className="prob" key={c.motif}>
                                <div>
                                  <span>{c.motif}</span>
                                  <b>{formatPct(c.probability)}</b>
                                </div>
                                <div className="prob-track">
                                  <i
                                    style={{ width: c.probability * 100 + "%" }}
                                  />
                                </div>
                              </div>
                            ))}
                        </div>
                      ))}
                      <details className="fine-details">
                        <summary>How to read this match</summary>
                        <p>
                          This compares your image with eight drawings. Even a
                          close match cannot tell who made a pattern, what it
                          means or whether it can be used. Ask the artist before
                          you proceed.
                        </p>
                      </details>
                    </section>
                  </>
                )}
                {making && (
                  <section className="pane-block">
                    <h3>Workshop checks</h3>
                    <p className="review-note">
                      Compare with the source drawing. A good score can still
                      hide missing details. A maker needs to check a physical
                      sample before production.
                    </p>
                    {run.manufacturing.nominal_dpi < 150 && (
                      <p className="review-note">
                        This size falls below 150 pixels per inch. Ask your
                        printer how much detail they need.
                      </p>
                    )}
                    <Metric
                      label="Seam continuity"
                      value={r.seamless_continuity_score}
                      pass={r.seam_pass}
                      note="Opposite edges compared"
                    />
                    <Metric
                      label="Wax line width"
                      value={r.wax_line_feasibility_score}
                      pass={r.wax_pass}
                      note={
                        r.wax_applicable
                          ? `Min. ${r.measured_min_wax_mm.toFixed(2)} / ${r.minimum_required_wax_mm?.toFixed(1)} mm`
                          : "Digital mill route"
                      }
                    />
                    <Metric
                      label="Will the colours bleed?"
                      value={r.dye_containment_score}
                      pass={r.containment_pass}
                      note={
                        r.wax_applicable
                          ? "Colour areas close fully"
                          : "Digital mill route"
                      }
                    />
                    {!r.seam_pass && (
                      <p className="review-note">
                        The edges may show a join. Check the fabric bolt with
                        the seam grid on.
                      </p>
                    )}
                    {r.wax_pass === false && (
                      <p className="review-note">
                        Some wax lines are too thin for this method. Try a
                        larger repeat or use fewer repeats.
                      </p>
                    )}
                    {r.containment_pass === false && (
                      <p className="review-note">
                        Some dye regions may bleed together. Ask a maker to
                        check the waxed areas before sampling.
                      </p>
                    )}
                    <p className="small muted">
                      {run.manufacturing.process_note}
                    </p>
                    {r.wax_applicable && (
                      <p className="small muted">
                        Wax coverage {formatPct(r.wax_coverage_fraction)} · 10th
                        percentile width {r.measured_p10_wax_mm.toFixed(2)} mm
                      </p>
                    )}
                    <AssetLink
                      onExport={log("Wax mask PNG")}
                      className="textlink small"
                      href={run.wax_mask_url}
                      download="wax-mask.png"
                    >
                      <Download size={13} />
                      Wax reserve mask
                    </AssetLink>
                  </section>
                )}
                {provenance && (
                  <>
                    <section className="pane-block">
                      <h3>
                        <ShieldCheck size={15} />
                        Cultural guardrail
                      </h3>
                      <span
                        className={
                          "badge " +
                          (run.cultural_guardrail.is_restricted
                            ? "warn"
                            : "neutral")
                        }
                      >
                        {run.cultural_guardrail.is_restricted
                          ? "Ask a local expert"
                          : "No alert"}
                      </span>
                      <p className="muted small">
                        {run.cultural_guardrail.explanation}
                      </p>
                    </section>
                    <section className="pane-block">
                      <h3>
                        <BookMarked size={15} />
                        Royalty attribution
                      </h3>
                      {run.attribution.map((a) => (
                        <div
                          className="credit-row"
                          key={a.source_id + a.artisan}
                        >
                          <span>
                            <small>{a.accession}</small>
                            {a.artisan}
                          </span>
                          <b>{formatPct(a.share_bps / 10000)}</b>
                        </div>
                      ))}
                      <p className="muted small">
                        Shares are of the contributor pool. Study allocations
                        are illustrative.
                      </p>
                    </section>
                  </>
                )}
                {(design || making) && (
                  <section className="pane-block">
                    <h3>Dye separations</h3>
                    {run.layers.map((l) => (
                      <div className="dye-download" key={l.index}>
                        <i style={{ background: l.hex }} />
                        <code>{l.hex}</code>
                        <small className="mono">{formatPct(l.coverage)}</small>
                        <AssetLink
                          href={l.svg_url}
                          download
                          onExport={log("Bath " + l.index + " SVG")}
                        >
                          SVG
                        </AssetLink>
                        <AssetLink
                          href={l.mask_url}
                          download
                          onExport={log("Bath " + l.index + " PNG")}
                        >
                          PNG
                        </AssetLink>
                      </div>
                    ))}
                    {design && (
                      <button
                        className="button outline inspector-edit"
                        onClick={edit}
                        disabled={disabled}
                      >
                        <PencilLine size={14} />
                        Edit colourway
                      </button>
                    )}
                  </section>
                )}
              </>
            )}
          </div>
          <div className="proof-id mono">
            {run.id.slice(0, 14)} · {run.layers.length} channels
          </div>
        </>
      )}
    </aside>
  );
}
