"use client";
import { AssetImage, AssetLink } from "@/components/Asset";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Archive as ArchiveIcon,
  Check,
  ChevronDown,
  ChevronRight,
  Dices,
  DraftingCompass,
  History,
  Save,
  Undo2,
  Redo2,
  Download,
  Palette,
  LayoutGrid,
  LockKeyhole,
  LockKeyholeOpen,
  PencilLine,
  Plus,
  Settings2,
  Upload as UploadIcon,
  X,
} from "lucide-react";
import Header, { Mark } from "./Header";
import { ColourEditor } from "./ColourEditor";
import { StorageNotice } from "./Collections";
import {
  logExport,
  readAtelier,
  saveVersion,
  uid,
  useAtelier,
  type Colourway,
} from "@/lib/atelier";
import { pageHref } from "@/lib/site";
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

function Section({
  title,
  icon,
  children,
  count,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  count?: string;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section className="studio-section">
      <h3>
        <button
          aria-label={title}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {icon}
          {title}
          <span className="mono">{count}</span>
          <ChevronDown size={15} />
        </button>
      </h3>
      <div className="fold" inert={!open}>
        <div>{children}</div>
      </div>
    </section>
  );
}
function Composition({
  plan,
  setPlan,
}: {
  plan: Plan;
  setPlan: (p: Plan) => void;
}) {
  return (
    <Section title="Composition" icon={<LayoutGrid size={16} />}>
      <div className="composition-body">
        <label className="field-label">
          Repeat structure
          <div className="select-wrap">
            <select
              aria-label="Repeat structure"
              value={plan.layout ?? "straight"}
              onChange={(e) =>
                setPlan({ ...plan, layout: e.target.value as Plan["layout"] })
              }
            >
              <option value="straight">Straight repeat</option>
              <option value="mirror">Mirrored repeat</option>
              <option value="half_drop">Half-drop repeat</option>
            </select>
            <ChevronDown size={14} />
          </div>
        </label>
        <div className="field-label">Rotation</div>
        <div className="choice-group">
          {([0, 90, 180, 270] as const).map((n) => (
            <button
              key={n}
              aria-label={"Rotate " + n + " degrees"}
              aria-pressed={(plan.rotation ?? 0) === n}
              onClick={() => setPlan({ ...plan, rotation: n })}
            >
              {n}°
            </button>
          ))}
        </div>
        <div className="field-label">Motif density</div>
        <div className="choice-group">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              aria-label={"Density " + n}
              aria-pressed={(plan.density ?? 1) === n}
              onClick={() => setPlan({ ...plan, density: n })}
            >
              {n} × {n}
            </button>
          ))}
        </div>
        <p className="field-hint">
          More repeats within the same tile make each motif smaller.
        </p>
      </div>
    </Section>
  );
}
function Constraints({
  plan,
  setPlan,
}: {
  plan: Plan;
  setPlan: (p: Plan) => void;
}) {
  return (
    <>
      <Section title="Production constraints" icon={<Settings2 size={16} />}>
        <div className="control-block">
          <span className="field-label">Production method</span>
          <div className="method-switch">
            {(["batik_tulis", "batik_cap", "mill_digital"] as Method[]).map(
              (m) => (
                <button
                  aria-pressed={plan.method === m}
                  key={m}
                  onClick={() => setPlan({ ...plan, method: m })}
                >
                  {methodNames[m]}
                </button>
              ),
            )}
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
        </div>
      </Section>
      <Section title="Variation settings" icon={<Dices size={16} />}>
        <div className="control-block">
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
        </div>
      </Section>
    </>
  );
}
type Snapshot = { run: Run | null; plan: Plan; locks: number[] };
export default function Studio() {
  const [items, setItems] = useState<Specimen[]>(seeds),
    [plan, updatePlan] = useState<Plan>(initialPlan),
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
  const store = useAtelier();
  const [name, setName] = useState("Untitled study"),
    [id, setId] = useState(""),
    [locks, setLocks] = useState<number[]>([]);
  const [past, pushPast] = useState<Snapshot[]>([]),
    [future, pushFuture] = useState<Snapshot[]>([]);
  const [editor, showEditor] = useState(false),
    [palette, setPalette] = useState<Colourway>();
  const project = store.projects.find((p) => p.id === id),
    latest = project?.versions[0];
  const saved =
    !!latest &&
    latest.proof.id === run?.id &&
    project?.name === name.trim() &&
    latest.locks.join() === locks.join();
  const capture = () => ({ run, plan, locks });
  function remember() {
    pushPast((a) => [...a.slice(-49), capture()]);
    pushFuture([]);
  }
  function travel(back: boolean) {
    const stack = back ? past : future;
    const target = stack[stack.length - 1];
    if (!target || busy) return;
    if (back) {
      pushFuture((a) => [...a, capture()]);
      pushPast(stack.slice(0, -1));
    } else {
      pushPast((a) => [...a, capture()]);
      pushFuture(stack.slice(0, -1));
    }
    setRun(target.run);
    updatePlan(target.plan);
    setLocks(target.locks);
    setError("");
    setSelectionNote("");
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        (!event.ctrlKey && !event.metaKey) ||
        event.altKey ||
        busy ||
        document.querySelector("dialog[open]")
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input,textarea,select,[contenteditable]")
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "z" || key === "y") {
        event.preventDefault();
        travel(key === "z" && !event.shiftKey);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  function setPlan(p: Plan) {
    remember();
    updatePlan(p);
    setLocks((a) => a.filter((i) => i < p.max_dye_baths));
  }
  function lock(i: number) {
    remember();
    setLocks((a) =>
      a.includes(i) ? a.filter((j) => j !== i) : [...a, i].sort(),
    );
  }
  function save(data: Run, keep = locks) {
    const title = name.trim() || data.source_names.join(" × ");
    const key = id || uid();
    if (saveVersion(key, title, data, keep)) {
      setId(key);
      setName(title);
      window.history.replaceState(
        window.history.state,
        "",
        pageHref("/studio?project=" + key),
      );
    }
  }
  function nextPlan() {
    const colours =
      locks.length && run
        ? run.layers
            .slice(0, Math.max(...locks) + 1)
            .map((l, i) => (locks.includes(i) ? l.hex : null))
        : [];
    return { ...plan, colours, recolour_of: null };
  }
  const request = useRef(0),
    historyRequest = useRef(0);
  async function generate(
    p: Plan,
    switchView = true,
    initialPalette?: Colourway,
  ) {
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
        const kept = locks.filter((i) => i < data.layers.length);
        if (switchView) {
          remember();
          save(data, kept);
          setMobile("view");
          showEditor(false);
          setPalette(undefined);
        } else {
          setName(data.source_names.join(" × ") + " study");
          if (initialPalette) {
            setPalette(initialPalette);
            showEditor(true);
          }
        }
        setRun(data);
        setLocks(kept);
        updatePlan(data.constraints);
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
        const params = new URLSearchParams(window.location.search);
        let local;
        try {
          local = readAtelier();
        } catch {
          /* The workspace can still render a proof. */
        }
        const existing = local?.projects.find(
          (x) => x.id === params.get("project"),
        );
        const current = existing?.versions[0];
        if (existing && current) {
          setId(existing.id);
          setName(existing.name);
          void restore(current.proof.id, current.locks, true);
          return;
        }
        const from = params.get("proof");
        if (from && /^bf-[a-f0-9]{24}$/.test(from)) {
          void restore(from, [], true);
          return;
        }
        if (params.has("project")) {
          setError(
            "This project is unavailable in this browser. Open My atelier for local projects.",
          );
          setBusy(false);
          return;
        }
        const selectedPalette = local?.palettes.find(
          (x) => x.id === params.get("palette"),
        );
        const query = params.getAll("context");
        const valid = Array.from(new Set(query))
          .filter((id) => all.some((s) => s.id === id))
          .slice(0, 3);
        const p = {
          ...initialPlan,
          density:
            valid.length && valid.join() !== initialPlan.swatch_ids.join()
              ? 1
              : initialPlan.density,
          max_dye_baths: Math.min(
            6,
            Math.max(
              2,
              selectedPalette?.colours.length ?? initialPlan.max_dye_baths,
            ),
          ),
          swatch_ids: valid.length ? valid : initialPlan.swatch_ids,
        };
        updatePlan(p);
        void generate(p, false, selectedPalette);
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
  async function restore(key: string, keep: number[] = [], opening = false) {
    const token = ++request.current;
    closeHistory();
    setBusy(true);
    setError("");
    try {
      const row = await api<Run>("/api/generations/" + key);
      if (token === request.current) {
        if (!opening) remember();
        if (
          opening &&
          !new URLSearchParams(window.location.search).has("project")
        )
          setName(row.source_names.join(" × ") + " study");
        updatePlan(row.constraints);
        setLocks(keep);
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
    ((plan.layout ?? "straight") !== (run.constraints.layout ?? "straight") ||
      (plan.rotation ?? 0) !== (run.constraints.rotation ?? 0) ||
      (plan.density ?? 1) !== (run.constraints.density ?? 1) ||
      plan.method !== run.constraints.method ||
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
          <Link href="/dashboard" className="textlink studio-atelier">
            My atelier <ChevronRight size={14} />
          </Link>
        }
      />
      <main className="studio-main">
        <h1 className="sr-only">Textile studio</h1>
        <div className="workspace-top">
          <label className="project-title">
            <PencilLine size={15} />
            <input
              aria-label="Project name"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name your project"
              disabled={busy}
            />
          </label>
          <span className="save-state" role="status">
            {busy
              ? "Computing proof…"
              : changed
                ? "Generate to apply edits"
                : saved
                  ? "Saved locally · v" + project?.versions.length
                  : project
                    ? "Unsaved changes"
                    : "New project"}
          </span>
          <div className="edit-tools">
            <button
              className="iconbtn"
              title="Undo"
              aria-label="Undo"
              disabled={busy || !past.length}
              onClick={() => travel(true)}
            >
              <Undo2 size={17} />
            </button>
            <button
              className="iconbtn"
              title="Redo"
              aria-label="Redo"
              disabled={busy || !future.length}
              onClick={() => travel(false)}
            >
              <Redo2 size={17} />
            </button>
            <button
              className="button history-btn"
              title="History"
              aria-label="History"
              disabled={busy}
              onClick={openHistory}
            >
              <History size={16} />
              <span>History</span>
            </button>
            <button
              className="button outline"
              disabled={!run || busy || changed}
              onClick={() => run && save(run)}
            >
              <Save size={15} />
              Save version
            </button>
            {run && !busy ? (
              <AssetLink
                className="button dark"
                download
                href={run.bundle_url}
                onExport={() => logExport(name, run.id, "Bundle ZIP")}
              >
                <Download size={15} />
                Export bundle
              </AssetLink>
            ) : (
              <button disabled className="button dark">
                <Download size={15} />
                Export bundle
              </button>
            )}
          </div>
        </div>
        {store.error && <StorageNotice />}
        {error && (
          <div className="error studio-error" role="alert">
            {error}{" "}
            <button
              onClick={() => void generate(nextPlan())}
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
            <fieldset className="studio-settings" disabled={busy}>
              <Section
                title="Archival references"
                icon={<ArchiveIcon size={16} />}
                count={plan.swatch_ids.length + " / 3"}
              >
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
                        title={s.name + " · " + s.region}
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
                        {s.name}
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
              </Section>
              <Composition plan={plan} setPlan={setPlan} />
              <Section title="Colour palette" icon={<Palette size={16} />}>
                {run ? (
                  <div className="palette-panel">
                    <div className="studio-colours">
                      {run.layers.map((l, i) => (
                        <div key={i}>
                          <button
                            className="dye-chip"
                            title={l.hex}
                            aria-label={"Edit colour " + l.hex}
                            style={{ background: l.hex }}
                            disabled={changed}
                            onClick={() => showEditor(true)}
                          />
                          <button
                            className="iconbtn"
                            aria-label={"Lock colour " + (i + 1)}
                            aria-pressed={locks.includes(i)}
                            disabled={i >= plan.max_dye_baths}
                            onClick={() => lock(i)}
                          >
                            {locks.includes(i) ? (
                              <LockKeyhole size={14} />
                            ) : (
                              <LockKeyholeOpen size={14} />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      className="button outline"
                      disabled={changed}
                      onClick={() => showEditor(true)}
                    >
                      Edit &amp; compare colours
                    </button>
                    <p className="field-hint">
                      {changed
                        ? "Generate the new composition before recolouring."
                        : "Lock colours to carry them into new variations."}
                    </p>
                  </div>
                ) : (
                  <div className="skeleton" aria-label="Loading dye colours" />
                )}
              </Section>
              <Constraints plan={plan} setPlan={setPlan} />
            </fieldset>
            <div className="generate-box">
              <button
                className="button dark"
                disabled={busy || !plan.swatch_ids.length}
                onClick={() => void generate(nextPlan())}
              >
                {busy ? (
                  <span className="turning">
                    <Mark size={18} />
                  </span>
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
            name={name}
            run={run}
            source={selected[0]}
            busy={busy}
            changed={changed}
          />
          <Diagnostics
            name={name}
            run={run}
            changed={changed}
            edit={() => showEditor(true)}
            disabled={busy || changed}
          />
        </div>
      </main>
      {editor && run && (
        <ColourEditor
          run={run}
          projectName={name}
          initial={palette}
          locks={locks}
          lock={lock}
          busy={busy}
          error={error}
          apply={(colours) =>
            void generate({ ...run.constraints, colours, recolour_of: run.id })
          }
          close={() => {
            showEditor(false);
            setPalette(undefined);
            setError("");
          }}
        />
      )}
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
            {project && (
              <>
                <h3>Project versions</h3>
                {project.versions.map((v, i) => (
                  <button
                    key={v.at}
                    onClick={() => void restore(v.proof.id, v.locks)}
                  >
                    <AssetImage src={v.proof.repeat_url} alt="" />
                    <span>
                      <b>
                        Version {project.versions.length - i} ·{" "}
                        {v.proof.source_names.join(" × ")}
                      </b>
                      <small>{new Date(v.at).toLocaleString()}</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
              </>
            )}
            <h3>All proofs</h3>
            {histLoading && (
              <div
                className="history-skeleton skeleton"
                role="status"
                aria-label="Loading the ledger"
              />
            )}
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
                    {h.reference
                      ? "Starter proof"
                      : new Date(h.created_at).toLocaleString()}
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
