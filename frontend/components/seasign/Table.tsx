import { useMemo, useState, useEffect, useRef } from "react";
import {
  LockKeyhole,
  LockKeyholeOpen,
  Redo2,
  Undo2,
  RotateCcw,
  ArrowRight,
  Check,
  Download,
} from "lucide-react";
import {
  fresh,
  find,
  pieces,
  palettes,
  uid,
  photoPiece,
  type Edit,
  type Shelf,
  type Piece,
} from "./library";
import { useDesk, Notice, Switch, Go, Line, Save, PhotoField } from "./common";
import { Fitting, Fold, useArt } from "./Preview";
import {
  side,
  surface,
  loadImage,
  square,
  cropGuess,
  colours,
  type Point,
} from "./pixels";
import { pageHref } from "@/lib/site";

function Ink({
  value,
  label,
  update,
  disabled = false,
}: {
  value: string;
  label: string;
  update: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="ss-ink">
      <i style={{ background: value }} />
      <input
        aria-label={label}
        type="color"
        value={value}
        disabled={disabled}
        onChange={(e) => update(e.target.value)}
      />
    </label>
  );
}
export function Table({
  id,
  look,
  garment,
}: {
  id: string;
  look: string;
  garment: string;
}) {
  const { s } = useDesk(),
    photo = id === "photo" && s.photo;
  const p = useMemo(
    () => (photo ? photoPiece(photo) : find(id) || pieces[0]),
    [photo, id],
  );
  const preset = look !== "" && palettes[Number(look)];
  const e =
    preset && p.edit
      ? {
          ...fresh(p),
          garment: p.uses.includes(garment) ? garment : p.uses[0],
          inks: preset.inks.slice(0, p.colours.length),
        }
      : s.edits[p.id] || fresh(p);
  if (id === "photo" && !photo)
    return (
      <section className="ss-wrap ss-section">
        <h2>Choose a photograph first</h2>
        <Go to="photo">Add a photo</Go>
      </section>
    );
  return <Editor p={p} initial={e} />;
}
function Editor({ p, initial }: { p: Piece; initial: Edit }) {
  const { s, save, notify } = useDesk(),
    [history, setHistory] = useState({
      past: [] as Edit[],
      now: initial,
      future: [] as Edit[],
    });
  const e = history.now,
    photo = p.id === "photo";
  const [view, show] = useState("Clothing"),
    [pro, mode] = useState("Simple"),
    [before, compare] = useState(false),
    [zoom, Z] = useState(1),
    [name, title] = useState(p.name),
    [picking, pick] = useState(false);
  const [highlight, mark] = useState(false),
    [tour, step] = useState(-1),
    [error, fail] = useState("");
  const drag = useRef<{ x: number; y: number; initial: Edit } | null>(null);
  const original = useMemo(() => fresh(p), [p]);
  const displayed = before
    ? { ...original, garment: e.garment, back: e.back }
    : e;
  const { base, result, fail: loadError } = useArt(p, displayed);
  const flat = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    save({ edits: { ...s.edits, [p.id]: e } });
  }, [e]);
  useEffect(() => {
    if (result && flat.current) {
      const ctx = flat.current.getContext("2d")!;
      ctx.clearRect(0, 0, side, side);
      ctx.drawImage(result.canvas, 0, 0);
      if (highlight && !before) ctx.drawImage(result.overlay, 0, 0);
    }
  }, [result, view, highlight, before]);
  function change(delta: Partial<Edit>) {
    compare(false);
    setHistory((h) => ({
      past: [...h.past, h.now].slice(-40),
      now: { ...h.now, ...delta },
      future: [],
    }));
  }
  function undo(forward = false) {
    const { past, now, future } = history;
    compare(false);
    if (forward && future.length)
      setHistory({
        past: [...past, now],
        now: future[0],
        future: future.slice(1),
      });
    if (!forward && past.length)
      setHistory({
        past: past.slice(0, -1),
        now: past[past.length - 1],
        future: [now, ...future],
      });
  }
  const choose = (id: string) => {
    if (find(id)) location.hash = "studio/" + id;
  };
  function download() {
    if (!result || before) return;
    const ctx = surface();
    ctx.drawImage(result.canvas, 0, 0);
    if (!photo) {
      ctx.font = "600 19px Inter, sans-serif";
      ctx.fillStyle = "#fff9";
      ctx.strokeStyle = "#30251e88";
      for (let i = 40; i < 640; i += 125) {
        ctx.strokeText("SEASIGN   /   STUDY ONLY", 20, i);
        ctx.fillText("SEASIGN   /   STUDY ONLY", 20, i);
      }
    }
    const a = document.createElement("a");
    a.href = ctx.canvas.toDataURL();
    a.download = "SEASIGN-" + p.id + "-preview.png";
    a.click();
  }
  const guides = [
    "Pick a design from the strip below the cloth. You can also drag it onto the preview.",
    "Choose a garment. Use Front and Back to check placement.",
    "Try a palette if the artist allows it. Use Original to compare.",
    "Name the project and save it to your workspace.",
  ];
  const proMode = pro === "More tools";
  return (
    <section className="ss-wrap ss-table">
      <div className="ss-head">
        <h1>Design studio</h1>
        <div className="ss-actions">
          <a href="#photo" className="ss-link">
            Use a photo
          </a>
          <button className="ss-link" onClick={() => step(0)}>
            Quick tour
          </button>
          <Switch
            choices={["Simple", "More tools"]}
            label="Tools"
            value={pro}
            onChange={mode}
          />
        </div>
      </div>
      {tour >= 0 && (
        <div className="ss-note ss-row" role="status">
          <span>
            {tour + 1} / 4　 {guides[tour]}
          </span>
          <div className="ss-actions">
            <button onClick={() => step(tour === 3 ? -1 : tour + 1)}>
              {tour === 3 ? "Done" : "Next →"}
            </button>
            <button onClick={() => step(-1)}>Close</button>
          </div>
        </div>
      )}
      <div className="ss-bench">
        <div>
          <div className="ss-row ss-topbar">
            <Switch
              label="Preview"
              choices={["Clothing", "Cloth", "Drape in 3D"]}
              value={view}
              onChange={(v) => {
                show(v);
                pick(false);
                mark(false);
              }}
            />
            <div className="ss-actions">
              <button
                type="button"
                aria-label="Undo"
                disabled={!history.past.length}
                onClick={() => undo()}
              >
                <Undo2 size={19} />
              </button>
              <button
                aria-label="Redo"
                disabled={!history.future.length}
                onClick={() => undo(true)}
              >
                <Redo2 size={19} />
              </button>
              <button
                aria-label="Reset design"
                title="Reset design"
                onClick={() => {
                  mark(false);
                  change({ ...original, pick: undefined });
                }}
              >
                <RotateCcw size={18} />
              </button>
            </div>
          </div>
          <div
            className={"ss-stage" + (picking ? " ss-picking" : "")}
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={(ev) => {
              ev.preventDefault();
              choose(ev.dataTransfer.getData("text/plain"));
            }}
            onPointerDown={(ev) => {
              if (view !== "Clothing" || picking || before) return;
              ev.currentTarget.setPointerCapture(ev.pointerId);
              drag.current = { x: ev.clientX, y: ev.clientY, initial: e };
            }}
            onPointerMove={(ev) => {
              const d = drag.current;
              if (!d || !ev.currentTarget.hasPointerCapture(ev.pointerId))
                return;
              const bound = (n: number) =>
                Math.min(100, Math.max(-100, Math.round(n)));
              const x = bound(d.initial.x - (ev.clientX - d.x) * 0.7),
                y = bound(d.initial.y - (ev.clientY - d.y) * 0.7);
              setHistory((h) => ({ ...h, now: { ...d.initial, x, y } }));
            }}
            onLostPointerCapture={() => {
              const d = drag.current;
              drag.current = null;
              if (d)
                setHistory((h) =>
                  h.now === d.initial
                    ? h
                    : {
                        past: [...h.past, d.initial].slice(-40),
                        now: h.now,
                        future: [],
                      },
                );
            }}
          >
            {loadError ? (
              <p role="alert">{loadError}</p>
            ) : result ? (
              view === "Drape in 3D" ? (
                <Fold e={displayed} tile={result.canvas} />
              ) : view === "Clothing" ? (
                <div
                  className="ss-mannequin"
                  style={{ transform: "scale(" + zoom + ")" }}
                >
                  <Fitting e={displayed} tile={result.canvas} />
                </div>
              ) : (
                <canvas
                  width={side}
                  height={side}
                  ref={flat}
                  aria-label="Flat pattern"
                  style={{ transform: "scale(" + zoom + ")" }}
                  onClick={(ev) => {
                    if (!picking || !base || !p.move || before) return;
                    const rect = ev.currentTarget.getBoundingClientRect();
                    let x = Math.min(
                        side - 1,
                        Math.max(
                          0,
                          Math.floor(
                            ((ev.clientX - rect.left) * side) / rect.width,
                          ),
                        ),
                      ),
                      y = Math.min(
                        side - 1,
                        Math.max(
                          0,
                          Math.floor(
                            ((ev.clientY - rect.top) * side) / rect.height,
                          ),
                        ),
                      );
                    for (let i = 0; i < e.turn; i++) [x, y] = [y, side - 1 - x];
                    const l = base.labels[y * side + x];
                    if (l === 255 || e.locks[l]) {
                      notify("Choose an unlocked area of colour.");
                      return;
                    }
                    change({ pick: { x, y, ink: e.inks[l], locked: false } });
                    pick(false);
                    notify("Choose a colour under Selected shape.");
                  }}
                />
              )
            ) : (
              <p>Opening the print…</p>
            )}
            <span className="ss-stamp">
              {before
                ? "Original"
                : photo
                  ? "Private preview"
                  : "SEASIGN / Study"}
            </span>
          </div>
          <div className="ss-row ss-below">
            <button
              className="ss-link"
              aria-pressed={before}
              onClick={() => {
                compare(!before);
                pick(false);
              }}
            >
              {before ? "See my changes" : "See original"}
            </button>
            {view === "Clothing" && (
              <Switch
                label="Side"
                choices={["Front", "Back"]}
                value={e.back ? "Back" : "Front"}
                onChange={(v) => change({ back: v === "Back" })}
              />
            )}
            {view !== "Drape in 3D" && (
              <label className="ss-inline">
                Zoom
                <input
                  type="range"
                  min="1"
                  max="3"
                  step=".1"
                  value={zoom}
                  onChange={(ev) => Z(+ev.target.value)}
                />
              </label>
            )}
          </div>
          <p className="ss-soft">
            {highlight && view === "Cloth" && !before
              ? "Pink marks faint edges. These marks will not be saved."
              : picking
                ? "Tap one connected area on the flat print."
                : view === "Clothing"
                  ? "Drag the fabric to place the print. Sizes are approximate."
                  : view === "Cloth"
                    ? "One square of the print. See clothing for placement."
                    : "36 cm of cloth in soft light. Move your pointer to turn it."}
          </p>
          <div className="ss-strip">
            {pieces.map((x) => (
              <button
                key={x.id}
                draggable
                onDragStart={(evt) =>
                  evt.dataTransfer.setData("text/plain", x.id)
                }
                title={x.name}
                aria-label={x.name}
                aria-pressed={p.id === x.id}
                onClick={() => choose(x.id)}
              >
                <img src={x.src} alt="" draggable={false} />
              </button>
            ))}
          </div>
        </div>
        <div className="ss-controls">
          <div className="ss-row">
            <div>
              <span className="ss-small">
                {photo ? p.origin : p.origin + " / " + p.craft}
              </span>
              <h2>{p.name}</h2>
            </div>
            {!photo && <Save p={p} full />}
          </div>
          <h4>Garment</h4>
          <Switch
            label="Garment"
            choices={p.uses}
            value={e.garment}
            onChange={(garment) => {
              change({ garment });
              show("Clothing");
            }}
          />
          <h4>Colours</h4>
          {!p.edit ? (
            <p>
              The artist has kept these colours fixed. Try another design to
              change them.
            </p>
          ) : (
            <>
              <div className="ss-inks">
                {e.inks.map((c, i) => (
                  <div key={i}>
                    <Ink
                      value={c}
                      label={"Colour " + (i + 1)}
                      disabled={e.locks[i]}
                      update={(ink) =>
                        change({
                          inks: e.inks.map((x, k) => (k === i ? ink : x)),
                        })
                      }
                    />
                    <button
                      aria-label={
                        (e.locks[i] ? "Unlock" : "Lock") + " colour " + (i + 1)
                      }
                      aria-pressed={e.locks[i]}
                      onClick={() =>
                        change({
                          locks: e.locks.map((v, k) => (i === k ? !v : v)),
                        })
                      }
                    >
                      {e.locks[i] ? (
                        <LockKeyhole size={14} />
                      ) : (
                        <LockKeyholeOpen size={14} />
                      )}
                    </button>
                  </div>
                ))}
              </div>
              <div className="ss-presets">
                {palettes.map((a) => (
                  <button
                    key={a.name}
                    onClick={() =>
                      change({
                        inks: e.inks.map((c, i) =>
                          e.locks[i] ? c : a.inks[i % a.inks.length],
                        ),
                      })
                    }
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            </>
          )}
          <label className="ss-range">
            Pattern width <output>{e.mm} mm</output>
            <input
              type="range"
              min="20"
              max="150"
              value={e.mm}
              onChange={(ev) => change({ mm: +ev.target.value })}
            />
          </label>
          {proMode && (
            <>
              <h4>Placement</h4>
              {(["x", "y"] as const).map((k, i) => (
                <label className="ss-range" key={k}>
                  {i ? "Up or down" : "Across"}
                  <output>{e[k]}%</output>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    value={e[k]}
                    onChange={(ev) => change({ [k]: +ev.target.value })}
                  />
                </label>
              ))}
              {p.move ? (
                <>
                  <div className="ss-tabs">
                    <button
                      aria-pressed={e.flip}
                      onClick={() => change({ flip: !e.flip })}
                    >
                      Mirror alternate repeats
                    </button>
                    <button onClick={() => change({ turn: (e.turn + 1) % 4 })}>
                      Rotate 90°
                    </button>
                  </div>
                  <h4>One shape</h4>
                  <button
                    className="ss-out"
                    disabled={!!e.pick?.locked}
                    onClick={() => {
                      compare(false);
                      show("Cloth");
                      Z(1);
                      pick(!picking);
                    }}
                  >
                    {picking ? "Cancel selection" : "Pick a shape"}
                  </button>
                  {e.pick && (
                    <div className="ss-row">
                      Selected shape
                      <Ink
                        label="Selected shape"
                        value={e.pick.ink}
                        disabled={e.pick.locked}
                        update={(ink) => change({ pick: { ...e.pick!, ink } })}
                      />
                      <button
                        className="ss-link"
                        onClick={() =>
                          change({
                            pick: { ...e.pick!, locked: !e.pick!.locked },
                          })
                        }
                      >
                        {e.pick.locked ? "Unlock" : "Lock"}
                      </button>
                      <button
                        disabled={e.pick.locked}
                        className="ss-link"
                        onClick={() => change({ pick: undefined })}
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p>Individual shapes are locked for this study.</p>
              )}
              <button className="ss-text" disabled={before} onClick={download}>
                Save a preview <Download size={16} />
              </button>
              <a className="ss-text" href={pageHref("/studio?advanced=1")}>
                Open separate workshop tools ↗︎
              </a>
              <small>
                Start a new project for wax lines, dye layers and measured
                exports.
              </small>
            </>
          )}
          <details className="ss-check" open={proMode}>
            <summary>Check the details</summary>
            <p>1. Design preview · {displayed.mm} mm wide</p>
            <p>
              2. Detail check ·{" "}
              {Math.round(
                (Math.min(side, base?.px || side) * 25.4) / displayed.mm,
              )}{" "}
              pixels per inch.{" "}
              {((base?.px || 0) * 25.4) / displayed.mm < 150 ||
              (side * 25.4) / displayed.mm < 150
                ? "Below the example target of 150. Make the print smaller."
                : "Check the workshop’s target."}
            </p>
            {result && (
              <p>
                {result.weak}% of colour boundaries have low contrast. Try
                colours that are easier to tell apart.{" "}
                <button
                  type="button"
                  className="ss-link"
                  onClick={() => {
                    compare(false);
                    show("Cloth");
                    Z(1);
                    pick(false);
                    mark(!highlight);
                  }}
                >
                  {highlight
                    ? "Hide pink highlights"
                    : "Highlight faint edges in pink"}
                </button>
              </p>
            )}
            <p>
              3. Workshop approval · Still needed. Check the lines and dyes on
              real cloth.
            </p>
          </details>
          <form
            className="ss-save-form"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (!name.trim()) {
                fail("Give your project a name.");
                return;
              }
              save({
                projects: [
                  {
                    key: uid(),
                    name: name.trim(),
                    edit: e,
                    photo: photo ? s.photo : undefined,
                  },
                  ...s.projects,
                ],
              });
              notify("Saved to your workspace.");
              fail("");
            }}
          >
            <label>
              Project name
              <input
                maxLength={64}
                value={name}
                onChange={(ev) => title(ev.target.value)}
              />
            </label>
            <button className="ss-out">
              <Check size={16} />
              Save
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          <div className="ss-actions">
            {photo ? (
              <Go to="join/photo">Set artist permissions</Go>
            ) : (
              <Go to={"quote/" + p.id}>Request a sample</Go>
            )}
            <Line to="projects">My projects</Line>
          </div>
          <small>
            Changes save on this device.{" "}
            {photo
              ? "Your photo stays private."
              : "Quotes are for practice only."}
          </small>
        </div>
      </div>
    </section>
  );
}

export function Capture() {
  const { s, save } = useDesk();
  const [img, set] = useState<HTMLImageElement>(),
    [points, move] = useState<Point[]>([]),
    [clean, remove] = useState(false),
    [count, layers] = useState(5),
    [error, warn] = useState("");
  const [preview, update] = useState<Shelf["photo"]>();
  async function open(src: string) {
    try {
      const im = await loadImage(src);
      set(im);
      move(cropGuess(im));
      warn("");
    } catch {
      warn("Could not open this photo.");
    }
  }
  useEffect(() => {
    if (!img || !points.length) return;
    update(undefined);
    const timer = setTimeout(() => {
      try {
        const tile = square(img, points, clean),
          ctx = tile.getContext("2d")!;
        const inks = colours(ctx.getImageData(0, 0, side, side).data, count);
        update({ src: tile.toDataURL("image/webp", 0.95), inks });
        warn("");
      } catch {
        warn("Keep the corners in order and spaced apart.");
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [points, img, clean, count]);
  function enter() {
    if (!preview) return;
    const { photo, ...rest } = s.edits;
    save({ photo: preview, edits: rest });
    location.hash = "studio/photo";
  }
  return (
    <section className="ss-wrap ss-section">
      <h1>From photo to pattern</h1>
      <p>
        Photograph one square repeat in even light. Use only art you can edit.
        We keep a working copy on this device. Your original file stays
        untouched.
      </p>
      <div className="ss-split ss-detail">
        <div>
          <div className="ss-actions">
            <PhotoField onReady={open} />
            <button className="ss-link" onClick={() => open(pieces[1].src)}>
              Try a study
            </button>
          </div>
          {img && (
            <>
              <div className="ss-crop">
                <img src={img.src} alt="Source photograph" draggable={false} />
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                  <polygon
                    points={points
                      .map((t) => t.x * 100 + "," + t.y * 100)
                      .join(" ")}
                  />
                </svg>
                {points.map((t, i) => (
                  <button
                    key={i}
                    aria-label={"Corner " + (i + 1)}
                    style={{ left: t.x * 100 + "%", top: t.y * 100 + "%" }}
                    onPointerDown={(e) =>
                      e.currentTarget.setPointerCapture(e.pointerId)
                    }
                    onPointerMove={(e) => {
                      if (!e.currentTarget.hasPointerCapture(e.pointerId))
                        return;
                      const b =
                        e.currentTarget.parentElement!.getBoundingClientRect();
                      move(
                        points.map((pt, k) =>
                          i === k
                            ? {
                                x: Math.min(
                                  1,
                                  Math.max(0, (e.clientX - b.left) / b.width),
                                ),
                                y: Math.min(
                                  1,
                                  Math.max(0, (e.clientY - b.top) / b.height),
                                ),
                              }
                            : pt,
                        ),
                      );
                    }}
                    onKeyDown={(e) => {
                      if (!e.key.startsWith("Arrow")) return;
                      e.preventDefault();
                      const x =
                          t.x +
                          Number(e.key === "ArrowRight") * 0.01 -
                          Number(e.key === "ArrowLeft") * 0.01,
                        y =
                          t.y +
                          Number(e.key === "ArrowDown") * 0.01 -
                          Number(e.key === "ArrowUp") * 0.01;
                      move(
                        points.map((pt, k) =>
                          i === k
                            ? {
                                x: Math.min(1, Math.max(0, x)),
                                y: Math.min(1, Math.max(0, y)),
                              }
                            : pt,
                        ),
                      );
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <p>
                Drag the four corners or use the arrow keys. The crop fills a
                square.
              </p>
              <div className="ss-actions">
                <button
                  className="ss-link"
                  onClick={() => move(cropGuess(img))}
                >
                  Auto crop
                </button>
                <button
                  className="ss-link"
                  onClick={() =>
                    move([
                      { x: 0, y: 0 },
                      { x: 1, y: 0 },
                      { x: 1, y: 1 },
                      { x: 0, y: 1 },
                    ])
                  }
                >
                  Whole photo
                </button>
              </div>
              <label className="ss-tick">
                <input
                  type="checkbox"
                  checked={clean}
                  onChange={(e) => remove(e.target.checked)}
                />
                Remove light paper around the edges
              </label>
              <label className="ss-range">
                Colour layers <output>{count}</output>
                <input
                  type="range"
                  min="2"
                  max="6"
                  value={count}
                  onChange={(e) => layers(+e.target.value)}
                />
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
        <div>
          {preview ? (
            <>
              <div className="ss-paper">
                <img src={preview.src} alt="Straightened square repeat" />
              </div>
              <div className="ss-ribbon">
                {preview.inks.map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </div>
              <p>
                Found {preview.inks.length} colours. Check fine marks against
                the photo before editing.{" "}
                {s.photo &&
                  "This replaces the current photo draft. Saved versions stay in My projects."}
              </p>
              <button className="ss-go" onClick={enter}>
                Edit layers <ArrowRight size={17} />
              </button>
            </>
          ) : (
            <p>
              {img
                ? "Adjusting the print…"
                : "Choose a photo to see your square and colours here."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
