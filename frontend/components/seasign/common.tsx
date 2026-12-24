import { createContext, useContext, useState, type ReactNode } from "react";
import { ArrowUpRight, Heart, ArrowRight } from "lucide-react";
import { pageHref } from "@/lib/site";
import { empty, rm, type Piece, type Shelf, type Patch } from "./library";
export const Desk = createContext<{
  s: Shelf;
  save: Patch;
  notify: (msg: string) => void;
}>({ s: empty(), save: () => {}, notify: () => {} });
export const useDesk = () => useContext(Desk);
export function Bloom() {
  return (
    <svg
      width="39"
      height="39"
      viewBox="-25 -25 50 50"
      fill="currentColor"
      aria-hidden="true"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={"rotate(" + 45 * i + ")"}>
          <path
            d="M0 -24Q-12 -15 0 -4Q12 -15 0 -24M0 -19Q5 -14 0 -9Q-5 -14 0 -19"
            fillRule="evenodd"
          />
          <circle cx="8" cy="-19" r="1.65" />
        </g>
      ))}
      <circle r="3.2" />
    </svg>
  );
}
export function Go({
  to,
  children,
  kind = "",
}: {
  to: string;
  children: ReactNode;
  kind?: string;
}) {
  return (
    <a
      className={"ss-go " + kind}
      href={to.startsWith("/") ? pageHref(to) : "#" + to}
    >
      {children}
      <ArrowUpRight size={18} />
    </a>
  );
}
export function Notice({ children }: { children?: ReactNode }) {
  return (
    <p className="ss-note">
      <span className="ss-small">Practice</span>{" "}
      {children || "Only on this device. No payment or message will be sent."}
    </p>
  );
}
export function Intro({
  tag,
  title,
  children,
}: {
  tag: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="ss-intro">
      <span className="ss-small">{tag}</span>
      <h1>{title}</h1>
      {children}
    </div>
  );
}
export function Line({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a className="ss-text" href={to.startsWith("/") ? pageHref(to) : "#" + to}>
      {children}
      <ArrowRight size={17} />
    </a>
  );
}
export function Chips({ colours }: { colours: string[] }) {
  return (
    <div className="ss-chips">
      {colours.map((c, i) => (
        <i key={i} style={{ background: c }} title={c} />
      ))}
    </div>
  );
}
export function Save({ p, full = false }: { p: Piece; full?: boolean }) {
  const { s, save, notify } = useDesk();
  const board = s.boards.find((b) => b.id === s.active) ?? s.boards[0],
    on = board.items.includes(p.id);
  const label =
    (on ? "Remove " + p.name + " from " : "Save " + p.name + " to ") +
    board.name;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      className={full ? "ss-out" : "ss-save"}
      onClick={() => {
        save({
          boards: s.boards.map((b) =>
            b.id !== board.id
              ? b
              : {
                  ...b,
                  items: on
                    ? b.items.filter((id) => id !== p.id)
                    : [...b.items, p.id],
                },
          ),
        });
        notify((on ? "Removed from " : "Saved to ") + board.name);
      }}
    >
      <Heart size={19} strokeWidth={1.6} fill={on ? "currentColor" : "none"} />
      {full && (on ? "Saved" : "Save to board")}
    </button>
  );
}
export function Tile({
  p,
  alt,
  mark = false,
}: {
  p: Piece;
  alt?: string;
  mark?: boolean;
}) {
  return (
    <div className="ss-tile">
      <img
        src={p.src}
        alt={alt || p.name + " · " + p.craft}
        loading="lazy"
        decoding="async"
      />
      {mark && <span>SEASIGN · Study</span>}
    </div>
  );
}
export function Grid({ items }: { items: Piece[] }) {
  return (
    <div className="ss-grid">
      {items.map((p) => (
        <article key={p.id}>
          <a href={"#design/" + p.id}>
            <Tile p={p} mark />
            <div className="ss-name">
              <h3>{p.name}</h3>
              <ArrowUpRight size={20} />
            </div>
            <div className="ss-row">
              <span>
                {p.craft} · {p.origin}
              </span>
              <Chips colours={p.colours.slice(0, 4)} />
            </div>
            <small>
              {rm(p.fee)} per run ·{" "}
              {p.edit ? "Colour changes allowed" : "Original colours"}
            </small>
          </a>
          <Save p={p} />
        </article>
      ))}
    </div>
  );
}
export function Switch({
  choices,
  value,
  onChange,
  label,
}: {
  choices: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="ss-tabs">
      {choices.map((c) => (
        <button
          type="button"
          aria-pressed={c === value}
          onClick={() => onChange(c)}
          key={c}
        >
          {c}
        </button>
      ))}
    </div>
  );
}
export function PhotoField({
  onReady,
  children,
}: {
  onReady: (src: string) => void;
  children?: ReactNode;
}) {
  const [error, warn] = useState("");
  const [busy, working] = useState(false);
  return (
    <>
      <label className="ss-file">
        {children || "Choose or take a photo"}
        <input
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            warn("");
            working(true);
            try {
              if (
                file.size > 15 * 1024 * 1024 ||
                !["image/png", "image/jpeg", "image/webp"].includes(file.type)
              )
                throw Error();
              const bmp = await createImageBitmap(file);
              const c = document.createElement("canvas"),
                scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
              c.width = Math.max(1, Math.round(bmp.width * scale));
              c.height = Math.max(1, Math.round(bmp.height * scale));
              const ctx = c.getContext("2d")!;
              ctx.fillStyle = "white";
              ctx.fillRect(0, 0, c.width, c.height);
              ctx.drawImage(bmp, 0, 0, c.width, c.height);
              bmp.close();
              onReady(c.toDataURL("image/webp", 0.87));
            } catch {
              warn("Choose a JPEG, PNG or WebP image under 15 MB.");
            } finally {
              working(false);
            }
          }}
        />
      </label>
      {busy && <small role="status">Opening image…</small>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
