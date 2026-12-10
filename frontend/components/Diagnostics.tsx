"use client";
import { AssetLink } from "@/components/Asset";
import { useState } from "react";
import {
  Activity,
  FileJson,
  ClipboardList,
  Download,
  Check,
  TriangleAlert,
  ShieldCheck,
  BookMarked,
  CircleMinus,
} from "lucide-react";
import { type Run, formatPct } from "@/lib/api";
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
}: {
  run: Run | null;
  changed: boolean;
}) {
  const [raw, setRaw] = useState(false);
  const r = run?.verifiable_rewards;
  return (
    <aside className="diagnostics" aria-label="Typed diagnostics">
      <div className="pane-title">
        <span>
          <Activity size={16} />
          Diagnostics
        </span>
      </div>
      <div className="report-tabs">
        <button aria-pressed={!raw} onClick={() => setRaw(false)}>
          <ClipboardList size={14} />
          Report
        </button>
        <button aria-pressed={raw} onClick={() => setRaw(true)}>
          <FileJson size={14} />
          Raw JSON
        </button>
      </div>
      {!run || !r ? (
        <div className="pane-block">
          <p className="muted">
            Generate a repeat to inspect classification, manufacturing checks,
            and source attribution.
          </p>
        </div>
      ) : (
        <>
          <div className="diag-scroll">
            {raw ? (
              <div className="json-panel">
                <div className="eyebrow">
                  Typed response · v{run.schema_version}
                </div>
                <pre tabIndex={0}>{JSON.stringify(run, null, 2)}</pre>
                <AssetLink
                  href={run.repeat_url.replace(
                    "repeat.png",
                    "manufacturing.json",
                  )}
                  download="manufacturing.json"
                  className="textlink"
                >
                  <Download size={14} />
                  Download JSON
                </AssetLink>
              </div>
            ) : (
              <>
                <section className="pane-block">
                  <h3>Motif classification</h3>
                  {run.constraints.swatch_ids.map((key, i) => (
                    <div className="source-probs" key={key}>
                      {run.constraints.swatch_ids.length > 1 && (
                        <div className="tiny mono">{run.source_names[i]}</div>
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
                              <i style={{ width: c.probability * 100 + "%" }} />
                            </div>
                          </div>
                        ))}
                    </div>
                  ))}
                  <details className="fine-details">
                    <summary>Calibration scope</summary>
                    <p>
                      {run.calibration.scope} Held-out Brier score{" "}
                      {run.calibration.multiclass_brier.toFixed(3)} across{" "}
                      {run.calibration.evaluation_count} evaluation views.
                    </p>
                  </details>
                </section>
                <section className="pane-block">
                  <h3>Manufacturing checks</h3>
                  <Metric
                    label="Seam continuity"
                    value={r.seamless_continuity_score}
                    pass={r.seam_pass}
                    note="Toroidal edge check"
                  />
                  <Metric
                    label="Wax-line feasibility"
                    value={r.wax_line_feasibility_score}
                    pass={r.wax_pass}
                    note={
                      r.wax_applicable
                        ? `Min. ${r.measured_min_wax_mm.toFixed(2)} / ${r.minimum_required_wax_mm?.toFixed(1)} mm`
                        : "Digital mill route"
                    }
                  />
                  <Metric
                    label="Dye containment"
                    value={r.dye_containment_score}
                    pass={r.containment_pass}
                    note={
                      r.wax_applicable
                        ? "Closed dye regions"
                        : "Digital mill route"
                    }
                  />
                  <AssetLink
                    className="textlink small"
                    href={run.wax_mask_url}
                    download="wax-mask.png"
                  >
                    <Download size={13} />
                    Wax reserve mask
                  </AssetLink>
                </section>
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
                      ? "Custodian review"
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
                    <div className="credit-row" key={a.source_id + a.artisan}>
                      <span>
                        <small>{a.accession}</small>
                        {a.artisan}
                      </span>
                      <b>{formatPct(a.share_bps / 10000)}</b>
                    </div>
                  ))}
                  <p className="muted small">
                    Shares are of the contributor pool. Study allocations are
                    illustrative.
                  </p>
                </section>
                <section className="pane-block">
                  <h3>Dye separations</h3>
                  {run.layers.map((l) => (
                    <div className="dye-download" key={l.index}>
                      <i style={{ background: l.hex }} />
                      <code>{l.hex}</code>
                      <AssetLink href={l.svg_url} download>
                        SVG
                      </AssetLink>
                      <AssetLink href={l.mask_url} download>
                        PNG
                      </AssetLink>
                    </div>
                  ))}
                </section>
              </>
            )}
          </div>
          <div className="export-box">
            <AssetLink className="button dark" href={run.bundle_url} download>
              <Download size={16} />
              Export bundle
            </AssetLink>
            <small>
              {changed
                ? "Exports the displayed proof."
                : "Repeat PNG, dye layers, ledger & JSON"}
            </small>
          </div>
        </>
      )}
    </aside>
  );
}
