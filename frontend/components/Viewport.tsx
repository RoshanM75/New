"use client";
import { AssetImage, useAsset } from "@/components/Asset";
import { useEffect, useRef, useState } from "react";
import {
  Square,
  Grid2X2,
  Layers3,
  Shirt,
  Minus,
  Plus,
  Maximize,
  Grid3X3,
  Move,
  Scan,
  Eye,
  EyeOff,
  Ruler,
  Expand,
  Shrink,
  Download,
} from "lucide-react";
import Garment from "./Garment";
import { Mark } from "./Header";
import { exportPresentation } from "@/lib/presentation";
import { logExport } from "@/lib/atelier";
import { errorText } from "@/lib/api";
import { type Run, type Specimen, imageOf, formatPct } from "@/lib/api";

const modes = [
  { key: "tile", name: "Tile", full: "Single repeat tile", icon: Square },
  {
    key: "bolt",
    name: "Fabric bolt",
    full: "4 × 4 seamless fabric bolt",
    icon: Grid2X2,
  },
  {
    key: "layers",
    name: "Dye layers",
    full: "Separated dye layers",
    icon: Layers3,
  },
  { key: "garment", name: "Drape", full: "Garment drape preview", icon: Shirt },
] as const;
type Mode = (typeof modes)[number]["key"];
function Rulers({ span, zoom }: { span: number; zoom: number }) {
  const step =
    [1, 2, 5, 10, 20, 25, 50, 100, 200, 250].find(
      (n) => span / n <= 5 * zoom,
    ) ?? 500;
  return (
    <>
      {["top", "side"].map((pos) => (
        <div
          key={pos}
          aria-hidden="true"
          className={"ruler " + pos}
          style={{ fontSize: 10 / zoom + "px" }}
        >
          {Array.from({ length: Math.floor((5 * span) / step) + 1 }, (_, i) => {
            const mm = (i * step) / 5;
            return (
              <i
                key={i}
                style={{
                  left: (mm / span) * 100 + "%",
                  height: (i % 5 === 0 ? 7 : 3) / zoom,
                }}
              >
                {i % 5 === 0 && <span>{mm === 0 ? "0 mm" : mm}</span>}
              </i>
            );
          })}
        </div>
      ))}
    </>
  );
}
export default function Viewport({
  name,
  run,
  source,
  busy,
  changed,
}: {
  name: string;
  run: Run | null;
  source?: Specimen;
  busy: boolean;
  changed: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  const [rulers, setRulers] = useState(true),
    [full, setFull] = useState(false);
  const [printing, setPrinting] = useState(false),
    [issue, setIssue] = useState("");
  useEffect(() => {
    if (!full) return;
    const pane = panel.current!;
    const others = document.querySelectorAll<HTMLElement>(
      ".studio-app>header,.workspace-top,.mobile-work-tabs,.context-pane,.diagnostics",
    );
    others.forEach((el) => (el.inert = true));
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
    };
    document.addEventListener("keydown", escape);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    pane.querySelector<HTMLButtonElement>(".screen-control")?.focus();
    return () => {
      document.body.style.overflow = before;
      others.forEach((el) => (el.inert = false));
      document.removeEventListener("keydown", escape);
    };
  }, [full]);
  const [mode, setMode] = useState<Mode>("tile"),
    [zoom, setZoom] = useState(1),
    [offset, setOffset] = useState({ x: 0, y: 0 }),
    [grid, setGrid] = useState(false),
    [hidden, setHidden] = useState<number[]>([]),
    [garment, setGarment] = useState<"kemeja" | "kebaya" | "tunic">("kemeja");
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(
      null,
    ),
    stage = useRef<HTMLDivElement>(null);
  const texture = useAsset(run?.repeat_url || (source ? imageOf(source) : ""));
  const reset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };
  useEffect(() => {
    reset();
    setHidden([]);
  }, [run?.id]);
  useEffect(() => {
    reset();
  }, [mode]);
  const magnify = (by: number) =>
    setZoom((v) => Math.round(Math.min(5, Math.max(0.35, v * by)) * 100) / 100);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      magnify(e.deltaY < 0 ? 1.12 : 1 / 1.12);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  const span =
    (run?.constraints.motif_scale_mm || 80) * (mode === "bolt" ? 4 : 1);
  return (
    <section
      ref={panel}
      data-mode={mode}
      className={"viewport-pane" + (full ? " immersive" : "")}
      aria-label="Inspection viewport"
    >
      <div className="modebar" aria-label="Viewport mode">
        {modes.map(({ key, name, full, icon: Icon }) => (
          <button
            key={key}
            aria-label={full}
            title={full}
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
          >
            <Icon size={15} />
            <span>{name}</span>
          </button>
        ))}
        <button
          className="screen-control"
          aria-label={full ? "Exit fullscreen" : "Fullscreen inspection"}
          title={full ? "Exit fullscreen" : "Fullscreen inspection"}
          onClick={() => setFull(!full)}
        >
          {full ? <Shrink size={17} /> : <Expand size={17} />}
        </button>
      </div>
      <div
        className={"stage " + (busy ? "working" : "")}
        ref={stage}
        tabIndex={0}
        aria-label="Textile preview. Drag to pan, use zoom controls or plus and minus keys."
        onKeyDown={(e) => {
          if (e.key === "+" || e.key === "=") magnify(1.2);
          if (e.key === "-") magnify(1 / 1.2);
          if (e.key === "0") reset();
          const delta: Record<string, [number, number]> = {
            ArrowRight: [18, 0],
            ArrowLeft: [-18, 0],
            ArrowUp: [0, -18],
            ArrowDown: [0, 18],
          };
          if (delta[e.key]) {
            e.preventDefault();
            const [x, y] = delta[e.key];
            setOffset((o) => ({ x: o.x + x, y: o.y + y }));
          }
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            ox: offset.x,
            oy: offset.y,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current)
            setOffset({
              x: drag.current.ox + e.clientX - drag.current.x,
              y: drag.current.oy + e.clientY - drag.current.y,
            });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onDoubleClick={reset}
      >
        <span className="stage-label">
          {mode === "bolt"
            ? "4 × 4 repeats"
            : mode === "garment"
              ? "Garment simulation"
              : mode === "layers"
                ? "Channel proof"
                : "1 × 1 repeat"}
        </span>
        {texture && (
          <div
            key={mode + run?.id}
            className="canvas-world"
            style={{
              transform: `translate(${offset.x}px,${offset.y}px) scale(${zoom})`,
            }}
          >
            {mode === "garment" ? (
              <div className="garment-drawing">
                <Garment
                  kind={garment}
                  texture={texture}
                  scaleMm={run?.constraints.motif_scale_mm || 80}
                />
              </div>
            ) : (
              <div
                className={
                  "textile-proof " +
                  (mode === "layers" ? "transparent-proof" : "")
                }
              >
                {rulers && run && <Rulers span={span} zoom={zoom} />}
                {mode === "layers" && run ? (
                  run.layers
                    .filter((l) => !hidden.includes(l.index))
                    .map((l) => (
                      <AssetImage
                        className="separation"
                        key={l.index}
                        src={l.overlay_url}
                        alt={"Dye bath " + l.index}
                      />
                    ))
                ) : (
                  <div
                    className="proof-pattern"
                    role="img"
                    aria-label={
                      mode === "bolt"
                        ? "Four by four tiled fabric bolt"
                        : "Single textile repeat"
                    }
                    style={{
                      backgroundImage: `url("${texture}")`,
                      backgroundSize: mode === "bolt" ? "25% 25%" : "100% 100%",
                    }}
                  />
                )}
                {grid && (
                  <div
                    className={
                      "seam-grid " + (mode === "bolt" ? "four" : "single")
                    }
                    aria-hidden="true"
                  />
                )}
              </div>
            )}
          </div>
        )}
        {busy && (
          <span className="stage-progress" role="status">
            <span className="turning">
              <Mark size={26} />
            </span>
            Computing proof…
          </span>
        )}
      </div>
      <div className="canvas-tools">
        <div className="zoom-tools">
          <button
            className="iconbtn"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => magnify(1 / 1.25)}
            disabled={zoom <= 0.35}
          >
            <Minus size={15} />
          </button>
          <output className="mono">{Math.round(zoom * 100)}%</output>
          <button
            className="iconbtn"
            aria-label="Zoom in"
            title="Zoom in"
            disabled={zoom >= 5}
            onClick={() => magnify(1.25)}
          >
            <Plus size={15} />
          </button>
          <button
            className="iconbtn"
            aria-label="Fit to viewport"
            title="Fit to viewport"
            onClick={reset}
          >
            <Maximize size={15} />
          </button>
        </div>
        {mode !== "garment" && (
          <div className="overlay-controls">
            <button
              className={"grid-toggle " + (rulers ? "on" : "")}
              aria-label="Measurement rulers"
              title="Measurement rulers"
              onClick={() => setRulers(!rulers)}
              aria-pressed={rulers}
            >
              <Ruler size={15} />
              <span>Rulers</span>
            </button>
            <button
              aria-label="Seam grid"
              className={"grid-toggle " + (grid ? "on" : "")}
              aria-pressed={grid}
              onClick={() => setGrid(!grid)}
            >
              <Grid3X3 size={15} />
              <span>Seam grid</span>
            </button>
          </div>
        )}
      </div>
      {mode === "layers" && run && (
        <div className="canvas-extra">
          <div className="eyebrow">Visible dye channels</div>
          <div className="layer-switches">
            {run.layers.map((l) => (
              <button
                key={l.index}
                aria-pressed={!hidden.includes(l.index)}
                onClick={() =>
                  setHidden((a) =>
                    a.includes(l.index)
                      ? a.filter((x) => x !== l.index)
                      : [...a, l.index],
                  )
                }
              >
                {hidden.includes(l.index) ? (
                  <EyeOff size={13} />
                ) : (
                  <Eye size={13} />
                )}
                <i style={{ background: l.hex }} />
                Bath {l.index}
                <span>{formatPct(l.coverage)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {mode === "garment" && (
        <div className="canvas-extra garment-options">
          <span className="eyebrow">Garment</span>
          {(["kemeja", "kebaya", "tunic"] as const).map((g) => (
            <button
              key={g}
              aria-pressed={garment === g}
              onClick={() => setGarment(g)}
            >
              {g === "tunic" ? "Resort tunic" : g}
            </button>
          ))}
          <button
            className="presentation-export"
            disabled={!texture || !run || busy || printing}
            aria-label="Export garment PNG"
            onClick={async () => {
              const svg = stage.current?.querySelector<SVGSVGElement>(
                ".garment-drawing svg",
              );
              if (!run || !svg) return;
              setPrinting(true);
              setIssue("");
              try {
                await exportPresentation(svg, run, name, garment);
                logExport(name, run.id, garment + " simulation PNG");
              } catch (e) {
                setIssue(errorText(e));
              } finally {
                setPrinting(false);
              }
            }}
          >
            <Download size={14} />
            {printing ? "Preparing…" : "Save PNG"}
          </button>
          {issue && (
            <span className="error" role="alert">
              {issue}
            </span>
          )}
        </div>
      )}
      <div className="proof-footer">
        <span>
          <Move size={13} />
          Drag to pan
        </span>
        <span className="mono">
          {run
            ? mode === "garment"
              ? "Repeat " + run.constraints.motif_scale_mm + " mm"
              : span + " × " + span + " mm"
            : "Original swatch"}
        </span>
      </div>
      <div className="proof-caption">
        <div>
          <Scan size={15} />
          <h2>
            {run
              ? run.source_names.join(" × ")
              : source?.name || "Textile study"}
          </h2>
          <span className="mono">
            {run ? run.tile_size_px + " PX" : "SOURCE"}
          </span>
        </div>
        {changed ? (
          <p>
            Generate a repeat to apply your changes. Exports use the displayed
            proof.
          </p>
        ) : (
          mode === "garment" && (
            <p>
              Garment simulation with scaled repeats. The final fit and drape
              depend on the fabric.
            </p>
          )
        )}
      </div>
    </section>
  );
}
