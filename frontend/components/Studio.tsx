"use client";
import { AssetImage } from "@/components/Asset";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive as ArchiveIcon,
  Check,
  ChevronDown,
  ChevronRight,
  Dices,
  DraftingCompass,
  History,
  LoaderCircle,
  Plus,
  Settings2,
  Upload as UploadIcon,
  X,
} from "lucide-react";
import Header from "./Header";
import Dialog from "./Dialog";
import Upload from "./Upload";
import Viewport from "./Viewport";
import Diagnostics from "./Diagnostics";
import {
  api,
  errorText,
  seeds,
  initialPlan,
  imageOf,
  methodNames,
  type Run,
  type Plan,
  type Specimen,
  type HistoryItem,
  type Method,
} from "@/lib/api";

function Constraints({
  plan,
  setPlan,
}: {
  plan: Plan;
  setPlan: (p: Plan) => void;
}) {
  return (
    <section className="control-block">
      <h3>
        <Settings2 size={15} />
        Production constraints
      </h3>
      <span className="field-label">Production method</span>
      <div className="method-switch">
        {(["batik_tulis", "batik_cap", "mill_digital"] as Method[]).map((m) => (
          <button
            aria-pressed={plan.method === m}
            key={m}
            onClick={() => setPlan({ ...plan, method: m })}
          >
            {methodNames[m]}
          </button>
        ))}
      </div>
      <label className="slider-label">
        <span>
          Dye-bath limit <output>{plan.max_dye_baths} colors</output>
        </span>
        <input
          aria-label="Dye-bath limit"
          type="range"
          min="2"
          max="6"
          value={plan.max_dye_baths}
          onChange={(e) =>
            setPlan({ ...plan, max_dye_baths: Number(e.target.value) })
          }
        />
        <small>
          <span>2</span>
          <span>6</span>
        </small>
      </label>
      <label className="slider-label">
        <span>
          Motif scale <output>{plan.motif_scale_mm} mm</output>
        </span>
        <input
          aria-label="Motif scale"
          type="range"
          min="20"
          max="150"
          value={plan.motif_scale_mm}
          onChange={(e) =>
            setPlan({ ...plan, motif_scale_mm: Number(e.target.value) })
          }
        />
        <small>
          <span>20 mm</span>
          <span>150 mm</span>
        </small>
      </label>
      <label className="field-label" htmlFor="seed">
        Variation seed
      </label>
      <div className="seed-input">
        <input
          id="seed"
          type="number"
          min={0}
          max={2147483647}
          value={plan.seed}
          onChange={(e) =>
            setPlan({
              ...plan,
              seed: Math.min(
                2147483647,
                Math.max(0, Math.floor(Number(e.target.value) || 0)),
              ),
            })
          }
        />
        <button
          className="iconbtn"
          aria-label="Choose a new variation seed"
          title="Choose a new variation seed"
          onClick={() => {
            const a = new Uint32Array(1);
            crypto.getRandomValues(a);
            setPlan({ ...plan, seed: a[0] % 2147483648 });
          }}
        >
          <Dices size={16} />
        </button>
      </div>
    </section>
  );
}

export default function Studio() {
  const [items, setItems] = useState<Specimen[]>(seeds),
    [plan, setPlan] = useState<Plan>(initialPlan),
    [run, setRun] = useState<Run | null>(null),
    [region, setRegion] = useState("all"),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [upload, setUpload] = useState(false),
    [history, setHistory] = useState<HistoryItem[] | null>(null),
    [histLoading, setHistLoading] = useState(false),
    [histError, setHistError] = useState(""),
    [mobile, setMobile] = useState<"context" | "view" | "report">("view"),
    [selectionNote, setSelectionNote] = useState("");
  const request = useRef(0),
    historyRequest = useRef(0);
  async function generate(p: Plan, switchView = true) {
    const token = ++request.current;
    setBusy(true);
    setError("");
    try {
      const data = await api<Run>("/api/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(p),
      });
      if (token === request.current) {
        setRun(data);
        if (switchView) setMobile("view");
      }
    } catch (e) {
      if (token === request.current) setError(errorText(e));
    } finally {
      if (token === request.current) setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    api<Specimen[]>("/api/swatches")
      .then((all) => {
        if (!active) return;
        setItems(all);
        const query = new URLSearchParams(window.location.search).getAll(
          "context",
        );
        const valid = Array.from(new Set(query))
          .filter((id) => all.some((s) => s.id === id))
          .slice(0, 3);
        const p = {
          ...initialPlan,
          swatch_ids: valid.length ? valid : initialPlan.swatch_ids,
        };
        setPlan(p);
        void generate(p, false);
      })
      .catch((e) => {
        if (active) {
          setError(errorText(e));
          setBusy(false);
        }
      });
    return () => {
      active = false;
      request.current++;
    };
  }, []);

  function toggle(id: string) {
    setSelectionNote("");
    const ids = plan.swatch_ids;
    if (!ids.includes(id) && ids.length >= 3) {
      setSelectionNote(
        "Three swatches are selected. Remove one to choose another.",
      );
      return;
    }
    setPlan({
      ...plan,
      swatch_ids: ids.includes(id) ? ids.filter((s) => s !== id) : [...ids, id],
    });
  }
  async function openHistory() {
    const seq = ++historyRequest.current;
    setHistory([]);
    setHistLoading(true);
    setHistError("");
    try {
      const rows = await api<HistoryItem[]>("/api/generations");
      if (seq === historyRequest.current) setHistory(rows);
    } catch (e) {
      if (seq === historyRequest.current) setHistError(errorText(e));
    } finally {
      if (seq === historyRequest.current) setHistLoading(false);
    }
  }
  function closeHistory() {
    historyRequest.current++;
    setHistory(null);
  }
  async function restore(key: string) {
    const token = ++request.current;
    closeHistory();
    setBusy(true);
    setError("");
    try {
      const row = await api<Run>("/api/generations/" + key);
      if (token === request.current) {
        setPlan(row.constraints);
        setRun(row);
        setSelectionNote("");
        setMobile("view");
      }
    } catch (e) {
      if (token === request.current) setError(errorText(e));
    } finally {
      if (token === request.current) setBusy(false);
    }
  }
  const changed =
    !!run &&
    (plan.method !== run.constraints.method ||
      plan.seed !== run.constraints.seed ||
      plan.max_dye_baths !== run.constraints.max_dye_baths ||
      plan.motif_scale_mm !== run.constraints.motif_scale_mm ||
      plan.swatch_ids.join("/") !== run.constraints.swatch_ids.join("/"));
  const filtered = items.filter((s) => region === "all" || region === s.region);
  const selected = plan.swatch_ids
    .map((id) => items.find((s) => s.id === id))
    .filter((s): s is Specimen => !!s);
  return (
    <div className="studio-app">
      <Header
        section="studio"
        action={
          <button className="button outline headerbtn" onClick={openHistory}>
            <History size={15} />
            History
          </button>
        }
      />
      <main className="studio-main">
        <div className="workspace-top">
          <div>
            <div className="eyebrow breadcrumb">
              <Link href="/">Archive</Link>
              <ChevronRight size={11} />
              Workspace
            </div>
            <h1>Textile studio</h1>
          </div>
          <div className="workspace-status">
            <i className={busy || run?.decision === "review" ? "am" : "ok"} />
            {busy
              ? "Computing"
              : run?.decision === "review"
                ? "Review required"
                : run
                  ? "Ready to sample"
                  : "Studio ready"}
            <span className="mono">
              {run?.id.slice(0, 11).toUpperCase() || "LOCAL"}
            </span>
          </div>
        </div>
        {error && (
          <div className="error studio-error" role="alert">
            {error}{" "}
            <button
              onClick={() => void generate(plan)}
              disabled={busy || !plan.swatch_ids.length}
            >
              Retry generation
            </button>
          </div>
        )}
        <div className="mobile-work-tabs">
          {(["context", "view", "report"] as const).map((m, i) => (
            <button
              key={m}
              aria-pressed={mobile === m}
              onClick={() => setMobile(m)}
            >
              {["Context", "Viewport", "Diagnostics"][i]}
            </button>
          ))}
        </div>
        <div className="studio-grid" data-mobile={mobile}>
          <aside
            className="context-pane"
            aria-label="Archival context and constraints"
          >
            <div className="pane-title">
              <span>
                <ArchiveIcon size={16} />
                Archival context
              </span>
              <b className="tiny mono">{plan.swatch_ids.length} / 3</b>
            </div>
            <div className="context-inner">
              <div className="field-hint">
                Select up to three reference swatches.
              </div>
              <div className="select-wrap">
                <select
                  aria-label="Filter studio swatches by region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                >
                  <option value="all">All regions</option>
                  {Array.from(new Set(items.map((s) => s.region)))
                    .sort()
                    .map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                </select>
                <ChevronDown size={13} />
              </div>
              <div className="tray">
                {filtered.map((s) => (
                  <button
                    key={s.id}
                    aria-label={s.name}
                    aria-pressed={plan.swatch_ids.includes(s.id)}
                    onClick={() => toggle(s.id)}
                  >
                    <span className="tray-image">
                      <AssetImage src={imageOf(s)} alt="" />
                      <i>
                        {plan.swatch_ids.includes(s.id) ? (
                          <Check size={11} />
                        ) : (
                          <Plus size={11} />
                        )}
                      </i>
                    </span>
                    <small>{s.name}</small>
                  </button>
                ))}
              </div>
              <button
                className="button upload-btn"
                onClick={() => setUpload(true)}
              >
                <UploadIcon size={14} />
                Upload swatch
              </button>
              <div className="selection-chips">
                {selected.map((s) => (
                  <button
                    key={s.id}
                    title={"Remove " + s.name}
                    aria-label={"Remove " + s.name}
                    onClick={() => toggle(s.id)}
                  >
                    {s.accession}
                    <X size={11} />
                  </button>
                ))}
              </div>
              {selectionNote && (
                <p className="small selection-note" role="status">
                  {selectionNote}
                </p>
              )}
            </div>
            <Constraints plan={plan} setPlan={setPlan} />
            <div className="generate-box">
              <button
                className="button dark"
                disabled={busy || !plan.swatch_ids.length}
                onClick={() => void generate(plan)}
              >
                {busy ? (
                  <LoaderCircle size={16} className="spin" />
                ) : (
                  <DraftingCompass size={16} />
                )}{" "}
                {busy ? "Generating…" : "Generate repeat"}
              </button>
              {!plan.swatch_ids.length && (
                <small>Select a context swatch to generate.</small>
              )}
            </div>
          </aside>
          <Viewport
            run={run}
            source={selected[0]}
            busy={busy}
            changed={changed}
          />
          <Diagnostics run={run} changed={changed} />
        </div>
      </main>
      {upload && (
        <Upload
          onClose={() => setUpload(false)}
          onAdd={(s) => {
            setItems((a) => [...a, s]);
            setUpload(false);
            setRegion("all");
            if (plan.swatch_ids.length < 3) {
              setPlan({ ...plan, swatch_ids: [...plan.swatch_ids, s.id] });
              setSelectionNote("Uploaded and added to your context.");
            } else
              setSelectionNote(
                "Swatch saved. Remove a selected swatch to use it.",
              );
          }}
        />
      )}
      {history !== null && (
        <Dialog title="Generation history" onClose={closeHistory}>
          <div className="history-list">
            {histLoading && <p>Loading the ledger…</p>}
            {histError && (
              <div className="error">
                {histError}
                <button onClick={openHistory}>Retry</button>
              </div>
            )}
            {!histLoading && !histError && !history.length && (
              <p>Completed proofs will appear here.</p>
            )}
            {history.map((h) => (
              <button key={h.id} onClick={() => void restore(h.id)}>
                <AssetImage src={h.repeat_url} alt="" />
                <span>
                  <b>{h.source_names.join(" × ")}</b>
                  <small>
                    {methodNames[h.constraints.method]} ·{" "}
                    {h.constraints.motif_scale_mm} mm ·{" "}
                    {new Date(h.created_at).toLocaleString()}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </div>
  );
}
