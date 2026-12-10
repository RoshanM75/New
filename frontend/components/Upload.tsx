"use client";
import { useState, type FormEvent } from "react";
import { Upload as UploadIcon, Plus, Minus } from "lucide-react";
import Dialog from "./Dialog";
import { api, errorText, type Specimen } from "@/lib/api";
export default function Upload({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (s: Specimen) => void;
}) {
  const [file, setFile] = useState<File | null>(null),
    [name, setName] = useState(""),
    [region, setRegion] = useState(""),
    [country, setCountry] = useState(""),
    [artist, setArtist] = useState(""),
    [co, setCo] = useState(""),
    [split, setSplit] = useState(50),
    [joint, setJoint] = useState(false),
    [restricted, setRestricted] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Choose a PNG or SVG swatch first.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      if (file.size > 3 * 1024 * 1024)
        throw Error("Choose an image under 3 MiB.");
      const credits = joint
        ? [
            { artisan: artist, basis_points: 10000 - split * 100 },
            { artisan: co, basis_points: split * 100 },
          ]
        : [{ artisan: artist, basis_points: 10000 }];
      const form = new FormData();
      form.set("file", file);
      form.set(
        "metadata",
        JSON.stringify({
          name,
          region,
          country,
          credits,
          restricted,
          usage: "operator_declared",
        }),
      );
      const saved = await api<Specimen>("/api/swatches", {
        method: "POST",
        body: form,
      });
      onAdd(saved);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title="Accession a swatch" onClose={onClose}>
      <form className="upload-form" onSubmit={submit}>
        <label className="upload-drop">
          <UploadIcon />
          <b>{file?.name || "Choose a swatch file"}</b>
          <span>PNG or self-contained SVG · 3 MiB maximum</span>
          <input
            aria-label="Swatch file"
            type="file"
            accept=".svg,.png,image/svg+xml,image/png"
            aria-required="true"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setFile(f || null);
              if (f && !name) setName(f.name.replace(/\.[^.]+$/, ""));
            }}
          />
        </label>
        <label>
          Swatch name
          <input
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="form-pair">
          <label>
            Region
            <input
              required
              maxLength={120}
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            />
          </label>
          <label>
            Country
            <input
              required
              maxLength={120}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
          </label>
        </div>
        <label>
          Contributor credit
          <input
            required
            maxLength={120}
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="textlink"
          onClick={() => setJoint(!joint)}
        >
          {joint ? <Minus size={14} /> : <Plus size={14} />}{" "}
          {joint ? "Remove second contributor" : "Add a second contributor"}
        </button>
        {joint && (
          <div className="form-pair">
            <label>
              Second contributor
              <input
                value={co}
                maxLength={120}
                required
                onChange={(e) => setCo(e.target.value)}
              />
            </label>
            <label>
              Their share (%)
              <input
                type="number"
                min={1}
                max={99}
                required
                value={split}
                onChange={(e) => setSplit(Number(e.target.value))}
              />
            </label>
          </div>
        )}
        <label className="checklabel">
          <input
            type="checkbox"
            checked={restricted}
            onChange={(e) => setRestricted(e.target.checked)}
          />
          Flag culturally restricted use
        </label>
        <p className="muted small">
          The ledger records these credits as supplied by the uploader.
          Commercial licensing and payments are handled separately.
        </p>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <button className="button dark" disabled={busy || !file}>
          <UploadIcon size={16} />
          {busy ? "Adding swatch…" : "Add to archive"}
        </button>
      </form>
    </Dialog>
  );
}
