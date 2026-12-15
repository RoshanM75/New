"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Download,
  Check,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { api, errorText, initialPlan, type Run } from "@/lib/api";
import { exportPresentation } from "@/lib/presentation";
import { pageHref, siteRoot, pagesEdition } from "@/lib/site";
import { logExport } from "@/lib/atelier";
import Header, { Mark } from "./Header";
import { useAsset } from "./Asset";
import { paintColours } from "./ColourEditor";
import Studio from "./Studio";
import Garment from "./Garment";

const storageKey = "BatikFoundation:tour:" + siteRoot;
const suggestions = [
  ["Indigo", "#1E3A5F"],
  ["Soga", "#8C4A27"],
  ["Jade", "#246E61"],
  ["Clove", "#902E3B"],
  ["Peacock", "#1A708A"],
];
const garments = { kemeja: "Kemeja", kebaya: "Kebaya", tunic: "Resort tunic" };
type GarmentName = keyof typeof garments;

export default function StudioEntry() {
  const [guided, guide] = useState<boolean>();
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    let seen = false;
    try {
      seen = !!localStorage.getItem(storageKey);
    } catch {}
    guide(
      q.has("tour") ||
        (!seen &&
          !["new", "advanced", "project", "proof", "palette", "context"].some(
            (k) => q.has(k),
          )),
    );
  }, []);
  if (guided === undefined)
    return (
      <div className="tour-wait" role="status">
        <Mark />
        Opening the studio…
      </div>
    );
  return guided ? <Guide /> : <Studio />;
}

function Guide() {
  const [run, setRun] = useState<Run>(),
    [colour, choose] = useState(""),
    [kind, wear] = useState<GarmentName>("kemeja");
  const [error, fail] = useState(""),
    [busy, setBusy] = useState(""),
    [painted, show] = useState({ texture: "", colour: "" }),
    [saved, setSaved] = useState(false);
  const { texture } = painted;
  const painting = painted.colour !== colour;
  const ref = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const original = useAsset(run?.repeat_url || "");
  useEffect(() => {
    let active = true;
    api<Run>("/api/generations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(initialPlan),
    })
      .then((r) => {
        if (active) {
          setRun(r);
          choose(r.layers[1].hex);
        }
      })
      .catch((e) => {
        if (active) fail(errorText(e));
      });
    return () => {
      active = false;
    };
  }, []);
  const changed = !!run && colour !== run.layers[1].hex;
  const invalid =
    !!run && run.layers.some((l, i) => i !== 1 && l.hex === colour);
  useEffect(() => {
    if (!run || !original || !canvas.current || invalid) return;
    let active = true;
    const image = new Image();
    image.src = original;
    image
      .decode()
      .then(() => {
        if (!active) return;
        const c = canvas.current?.getContext("2d", {
          willReadFrequently: true,
        });
        if (!c) throw new Error("Canvas unavailable. Try the advanced studio.");
        c.drawImage(image, 0, 0);
        paintColours(
          c,
          run,
          run.layers.map((l, i) => (i === 1 ? colour : l.hex)),
        );
        show({ texture: c.canvas.toDataURL("image/png"), colour });
        setSaved(false);
      })
      .catch((e) => fail(errorText(e)));
    return () => {
      active = false;
    };
  }, [run, colour, original, invalid]);
  const markDone = () => {
    try {
      localStorage.setItem(storageKey, "seen");
    } catch {}
  };
  async function advanced() {
    if (invalid || busy) return;
    setBusy("advanced");
    fail("");
    try {
      let path = "/studio?advanced=1";
      if (run && changed) {
        const proof = await api<Run>("/api/generations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...run.constraints,
            recolour_of: run.id,
            colours: run.layers.map((l, i) => (i === 1 ? colour : l.hex)),
          }),
        });
        path = "/studio?proof=" + proof.id;
      }
      markDone();
      window.location.assign(pageHref(path));
    } catch (e) {
      fail(errorText(e));
      setBusy("");
    }
  }
  async function download() {
    const svg = ref.current?.querySelector("svg");
    if (!run || !svg || !texture || painting || invalid) return;
    setBusy("download");
    fail("");
    try {
      await exportPresentation(
        svg,
        run,
        "Kawung Beton · " + colour,
        kind,
        true,
      );
      markDone();
      logExport(
        "Kawung Beton · " + colour,
        run.id,
        "Watermarked " + kind + " preview",
      );
      setSaved(true);
    } catch (e) {
      fail(errorText(e));
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <Header
        section="studio"
        action={
          <button
            className="button outline headerbtn"
            onClick={advanced}
            disabled={!!busy || invalid}
          >
            <SlidersHorizontal size={15} />
            Advanced
          </button>
        }
      />
      <main className="page-width first-run">
        <section className="guide-controls">
          <div className="eyebrow">
            <Mark size={22} />
            {pagesEdition
              ? "Studio introduction · Pages preview"
              : "Studio introduction"}
          </div>
          <h1>
            Try a <em>colourway.</em>
          </h1>
          <p>
            Start with Kawung Beton, an archive study from Yogyakarta. See one
            change across the repeat and the garment.
          </p>
          <fieldset disabled={!run || !!busy}>
            <legend>
              <span>01</span>Change one colour
            </legend>
            <div className="tour-inks">
              {suggestions.map(([title, c]) => (
                <button
                  key={title}
                  title={title}
                  aria-label={title}
                  aria-pressed={colour === c}
                  onClick={() => choose(c)}
                  style={{ background: c }}
                >
                  {c === colour && <Check size={17} />}
                </button>
              ))}
              <label title="Custom colour">
                <span aria-hidden="true">+</span>
                <input
                  type="color"
                  aria-label="Custom colour"
                  value={colour || "#8C4A27"}
                  onChange={(e) => choose(e.target.value.toUpperCase())}
                />
              </label>
              <button
                aria-label="Reset colour"
                title="Reset colour"
                className="iconbtn"
                onClick={() => run && choose(run.layers[1].hex)}
              >
                <RotateCcw size={16} />
              </button>
            </div>
            <small className="mono">
              {suggestions.find((s) => s[1] === colour)?.[0] ||
                (changed ? "Custom" : "Original")}{" "}
              · {colour}
            </small>
            {invalid && (
              <p className="error" role="alert">
                This colour already belongs to another bath. Choose a distinct
                shade.
              </p>
            )}
          </fieldset>
          <fieldset disabled={!!busy}>
            <legend>
              <span>02</span>Choose a garment
            </legend>
            <div className="market-tabs">
              {Object.entries(garments).map(([k, label]) => (
                <button
                  key={k}
                  aria-pressed={kind === k}
                  onClick={() => {
                    wear(k as GarmentName);
                    setSaved(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="tour-export">
            <button
              className="button dark"
              disabled={!texture || painting || !!busy || invalid}
              onClick={download}
            >
              <Download size={17} />
              {busy === "download"
                ? "Preparing…"
                : "Download watermarked preview"}
            </button>
            <small role="status">
              {saved ? "Preview prepared · " : ""}PNG · 1440 × 1800 · For visual
              review
            </small>
            <button
              className="textlink"
              onClick={advanced}
              disabled={!!busy || invalid}
            >
              {busy === "advanced"
                ? "Checking this colourway…"
                : "Open advanced studio"}{" "}
              <ArrowUpRight size={16} />
            </button>
            <small>
              Adjust dye layers, check wax lines and export production files.
            </small>
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </section>
        <section className="tour-canvas">
          <div className="guide-title">
            <span>BF.002 / Kawung Beton</span>
            <span>80 mm repeat</span>
          </div>
          <div className="tour-art" ref={ref}>
            {texture ? (
              <Garment texture={texture} kind={kind} scaleMm={80} />
            ) : (
              <div className="skeleton" />
            )}
          </div>
          <div className="guide-caption">
            <canvas
              aria-label="Recoloured repeat"
              width={run?.tile_size_px || 512}
              height={run?.tile_size_px || 512}
              ref={canvas}
            />
            <div>
              <strong>{garments[kind]} simulation</strong>
              <small>Archive study · No commercial licence</small>
            </div>
            <Link href="/licensing" className="textlink">
              Browse originals <ArrowUpRight size={14} />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
