"use client";
import { useEffect, useRef, useState } from "react";
import { Check, LockKeyhole, LockKeyholeOpen, ArrowRight } from "lucide-react";
import type { Run } from "@/lib/api";
import { addPalette, useAtelier, type Colourway } from "@/lib/atelier";
import { AssetImage, useAsset } from "./Asset";
import Dialog from "./Dialog";
import { StorageNotice } from "./Collections";

export function paintColours(
  context: CanvasRenderingContext2D,
  run: Run,
  colours: string[],
) {
  const size = run.tile_size_px;
  const pixels = context.getImageData(0, 0, size, size),
    p = pixels.data;
  const map = new Map(
    run.layers.map((l, i) => [
      parseInt(l.hex.slice(1), 16),
      parseInt(colours[i].slice(1), 16),
    ]),
  );
  for (let i = 0; i < p.length; i += 4) {
    const v = map.get((p[i] << 16) | (p[i + 1] << 8) | p[i + 2]);
    if (v === undefined) throw Error();
    p[i] = v >> 16;
    p[i + 1] = (v >> 8) & 255;
    p[i + 2] = v & 255;
  }
  context.putImageData(pixels, 0, 0);
}
function Compare({ run, colours }: { run: Run; colours: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const texture = useAsset(run.repeat_url);
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (!texture || !ref.current) return;
    let active = true;
    const image = new Image();
    image.src = texture;
    image
      .decode()
      .then(() => {
        const context = ref.current?.getContext("2d", {
          willReadFrequently: true,
        });
        if (!active || !context) return;
        context.drawImage(image, 0, 0);
        paintColours(context, run, colours);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [texture, run, colours]);
  return (
    <div className="compare">
      <figure>
        <AssetImage src={run.repeat_url} alt="Current repeat" />
        <figcaption>Current proof</figcaption>
      </figure>
      <figure>
        {failed ? (
          <p role="alert">
            The comparison could not be rendered. Reopen this proof and try
            again.
          </p>
        ) : (
          <canvas
            ref={ref}
            width={run.tile_size_px}
            height={run.tile_size_px}
            aria-label="New colourway preview"
          />
        )}
        <figcaption>Proposed colourway</figcaption>
      </figure>
    </div>
  );
}
function withPalette(run: Run, locks: number[], palette?: Colourway) {
  return run.layers.map((l, i) =>
    locks.includes(i) ? l.hex : (palette?.colours[i] ?? l.hex),
  );
}
export function ColourEditor({
  run,
  locks,
  lock,
  initial,
  busy,
  apply,
  close,
  error,
  projectName,
}: {
  run: Run;
  locks: number[];
  lock: (i: number) => void;
  initial?: Colourway;
  busy: boolean;
  apply: (colours: string[]) => void;
  close: () => void;
  error: string;
  projectName: string;
}) {
  const store = useAtelier();
  const [draft, setDraft] = useState(() => withPalette(run, locks, initial));
  const [name, setName] = useState(
    projectName + " · " + (store.palettes.length + 1),
  );
  const [chosen, setChosen] = useState(initial?.id || "");
  const palette = store.palettes.find((p) => p.id === chosen);
  const valid = draft.every((c) => /^#[0-9a-fA-F]{6}$/.test(c));
  const colours = draft.map((c) => c.toUpperCase());
  const unique = new Set(colours).size === draft.length;
  const changed = colours.some((c, i) => c !== run.layers[i].hex);
  const saved = store.palettes.some((p) => p.colours.join() === colours.join());
  function replace(i: number, c: string) {
    setChosen("");
    setDraft(draft.map((v, j) => (i === j ? c : v)));
  }
  return (
    <Dialog
      title="Compare colourways"
      onClose={() => {
        if (!busy) close();
      }}
      wide
    >
      <div className="colour-work">
        <Compare
          run={run}
          colours={valid ? colours : run.layers.map((l) => l.hex)}
        />
        <fieldset disabled={busy} className="colour-tools">
          <label>
            Saved palettes
            <select
              aria-label="Saved palettes"
              value={chosen}
              onChange={(e) => {
                const p = store.palettes.find((x) => x.id === e.target.value);
                setChosen(e.target.value);
                setDraft(withPalette(run, locks, p));
              }}
            >
              <option value="">Current colours</option>
              {store.palettes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.colours.length}
                </option>
              ))}
            </select>
          </label>
          {palette && palette.colours.length !== draft.length && (
            <p className="small muted">
              Colours are matched in order to the available channels. Unmatched
              baths keep their current colour.
            </p>
          )}
          <div className="colour-channels">
            {draft.map((c, i) => {
              const pinned = locks.includes(i);
              return (
                <div key={i}>
                  <span>Bath {i + 1}</span>
                  <input
                    aria-label={"Choose colour for bath " + (i + 1)}
                    type="color"
                    disabled={pinned}
                    value={/^#[0-9a-f]{6}$/i.test(c) ? c : run.layers[i].hex}
                    onChange={(e) => replace(i, e.target.value)}
                  />
                  <input
                    aria-label={"Hex for bath " + (i + 1)}
                    className="mono"
                    disabled={pinned}
                    maxLength={7}
                    value={c}
                    onChange={(e) => replace(i, e.target.value)}
                  />
                  <button
                    className="iconbtn"
                    aria-pressed={pinned}
                    aria-label={"Lock bath " + (i + 1)}
                    title={pinned ? "Unlock bath" : "Keep the original colour"}
                    onClick={() => {
                      if (!pinned) replace(i, run.layers[i].hex);
                      lock(i);
                    }}
                  >
                    {pinned ? (
                      <LockKeyhole size={16} />
                    ) : (
                      <LockKeyholeOpen size={16} />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
          <p className="small muted">
            A lock keeps the current proof’s colour through palette changes and
            new variations.
          </p>
          {!valid ? (
            <p className="error">
              Enter a six-digit hex colour starting with #.
            </p>
          ) : (
            !unique && (
              <p className="error">Choose a distinct colour for each bath.</p>
            )
          )}
          <div className="colour-save">
            <input
              aria-label="Colourway name"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className="button outline"
              disabled={!name.trim() || !valid || !unique || saved}
              onClick={() => addPalette(name, colours)}
            >
              {saved ? (
                <>
                  <Check size={14} />
                  Saved
                </>
              ) : (
                "Save colourway"
              )}
            </button>
          </div>
          {store.error && <StorageNotice />}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button
            className="button dark"
            disabled={!changed || !valid || !unique || busy}
            onClick={() => apply(colours)}
          >
            {busy ? "Checking colours…" : "Apply colours"}
            <ArrowRight size={16} />
          </button>
        </fieldset>
      </div>
    </Dialog>
  );
}
