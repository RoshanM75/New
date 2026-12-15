"use client";
import { pagesEdition } from "@/lib/site";
import { Spotlight } from "./market/Showcase";
import type { Catalogue } from "@/lib/market";
import { AssetImage } from "@/components/Asset";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  DraftingCompass,
  Grid2X2,
  Layers3,
  MapPin,
  Scan,
  Search,
  SlidersHorizontal,
  X,
  ArrowUpRight,
  Expand,
  BookmarkPlus,
  Check,
  List,
  ExternalLink,
} from "lucide-react";
import Header, { Mark } from "./Header";
import { addPalette, change, toggleId, uid, useAtelier } from "@/lib/atelier";
import { Featured, Favourite, StorageNotice, edits } from "./Collections";
import Dialog from "./Dialog";
import { api, imageOf, seeds, type Specimen } from "@/lib/api";

export function Palette({ colors }: { colors: string[] }) {
  return (
    <span className="palette" aria-label={colors.join(", ")}>
      {colors.map((c, i) => (
        <i key={i} style={{ background: c }} title={c} />
      ))}
    </span>
  );
}

export default function Archive({ initial }: { initial?: Catalogue } = {}) {
  const [items, setItems] = useState(seeds),
    [region, setRegion] = useState("All countries"),
    [profileType, setProfileType] = useState(""),
    [query, setQuery] = useState(""),
    [picked, select] = useState<Specimen | null>(null),
    [list, setList] = useState(false),
    [offline, setOffline] = useState(false);
  const store = useAtelier();
  const [edit, setEdit] = useState(""),
    [enlarge, setEnlarge] = useState(false);
  const [organise, setOrganise] = useState(false),
    [board, setBoard] = useState("");
  const selection = edits.find((c) => c.id === edit);
  function inspect(s: Specimen) {
    select(s);
    setOrganise(false);
    setBoard("");
    change((a) => ({
      recent: [s.id, ...a.recent.filter((id) => id !== s.id)].slice(0, 16),
    }));
  }
  function choose(id: string) {
    setEdit(id);
    setProfileType("");
    setRegion("All countries");
    setQuery("");
    document.getElementById("collection")?.scrollIntoView();
  }
  function refresh() {
    api<Specimen[]>("/api/swatches")
      .then((s) => {
        setItems(s);
        setOffline(false);
        const q = new URLSearchParams(window.location.search);
        const opened = s.find((i) => i.id === q.get("specimen"));
        if (opened) inspect(opened);
        setEdit(q.get("edit") || "");
      })
      .catch(() => setOffline(true));
  }
  useEffect(() => {
    refresh();
  }, []);
  const countries = Array.from(new Set(items.map((s) => s.country))).sort();
  const typesOf = (s: Specimen) =>
    s.profile_types?.length ? s.profile_types : ["Unclassified"];
  const profileTypes = Array.from(new Set(items.flatMap(typesOf))).sort();
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const visible = items.filter((s) => {
    if (selection && !selection.items.includes(s.id)) return false;
    if (region !== "All countries" && s.country !== region) return false;
    if (profileType && !typesOf(s).includes(profileType)) return false;
    const searchable = [
      s.name,
      s.family,
      s.region,
      s.country,
      s.accession,
      ...typesOf(s),
      ...(s.crafts ?? []),
      ...(s.aliases ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return words.every((word) => searchable.includes(word));
  });
  const first = [
    "kawung-beton",
    "peranakan-buketan",
    "mega-mendung",
    "pucuk-rebung",
  ];
  const rank = (id: string) =>
    first.includes(id) ? first.indexOf(id) : first.length;
  visible.sort((a, b) => rank(a.id) - rank(b.id));
  const featured = items.find((s) => s.id === "kawung-beton") || seeds[1];
  return (
    <>
      <Header />
      <main>
        <section className="atelier-hero buyer-hero">
          <AssetImage
            className="paper-edge"
            src="/atelier-botanical.webp"
            alt=""
          />
          <AssetImage
            src="/atelier-botanical.webp"
            alt="Contemporary floral study in copper, cream and midnight indigo on folded cloth"
            fetchPriority="high"
          />
          <div className="page-width hero-inner">
            <div className="eyebrow">
              <span className="kicker-rule" />
              {pagesEdition
                ? "GitHub Pages · Studio preview"
                : "Batik design & licensing"}
            </div>
            <h1>
              License original
              <br />
              batik designs for
              <br />
              <em>your next collection.</em>
            </h1>
            <p>
              Explore artist collections, compare licence terms and request a
              proof for your production run.
            </p>
            <div className="opening-actions">
              <Link className="button dark" href="/licensing">
                Browse licensable designs <ArrowUpRight size={17} />
              </Link>
              <Link className="textlink" href="/studio?tour=1">
                Try the studio <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
          <button
            className="study-caption"
            aria-label="Enlarge botanical design study"
            onClick={() => setEnlarge(true)}
          >
            <span>Fig. 01</span> Botanical study <Expand size={15} />
          </button>
        </section>
        <div className="selvedge" aria-hidden="true" />
        <div className="archive-shell page-width">
          {store.error && <StorageNotice />}
          <Spotlight initial={initial} />
          <section
            className="collection"
            id="collection"
            aria-labelledby="collection-title"
          >
            <div className="archive-titles">
              <h2 id="collection-title">
                Motif archive{" "}
                <sup>{String(visible.length).padStart(2, "0")}</sup>
              </h2>
              <div className="tabs country-tabs" aria-label="Filter by country">
                {["All countries", ...countries].map((c) => (
                  <button
                    key={c}
                    aria-pressed={c === region}
                    className={c === region ? "active" : ""}
                    onClick={() => setRegion(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="search-tools">
                <label className="profile-filter">
                  <span className="sr-only">Profile type</span>
                  <select
                    value={profileType}
                    onChange={(e) => setProfileType(e.target.value)}
                  >
                    <option value="">All profile types</option>
                    {profileTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="search-field">
                  <Search size={15} />
                  <input
                    aria-label="Search specimens"
                    placeholder="Search specimens…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button
                      aria-label="Clear search"
                      onClick={() => setQuery("")}
                    >
                      <X size={13} />
                    </button>
                  )}
                </label>
                <div className="view-buttons">
                  <button
                    title="Grid view"
                    aria-label="Grid view"
                    aria-pressed={!list}
                    onClick={() => setList(false)}
                  >
                    <Grid2X2 size={15} />
                  </button>
                  <button
                    title="List view"
                    aria-label="List view"
                    aria-pressed={list}
                    onClick={() => setList(true)}
                  >
                    <List size={16} />
                  </button>
                </div>
              </div>
            </div>
            {selection && (
              <button
                className="button outline selected-edit"
                onClick={() => choose("")}
              >
                {selection.name} <X size={14} />
              </button>
            )}
            {offline && (
              <div className="notice">
                Showing the bundled archive.{" "}
                <button onClick={refresh}>
                  Reconnect to the studio service
                </button>
              </div>
            )}
            <div className={list ? "specimen-list" : "specimen-grid"}>
              {visible.map((s) => (
                <article key={s.id} className="archive-card">
                  <button
                    aria-label={s.accession + " " + s.name + " · " + s.region}
                    className="specimen-card"
                    onClick={() => inspect(s)}
                  >
                    <div className="swatch-frame">
                      <AssetImage
                        src={imageOf(s)}
                        alt={
                          s.name +
                          (s.kind === "study"
                            ? " reference drawing"
                            : " artwork")
                        }
                        loading="lazy"
                      />
                      <span className="swatch-inspect">
                        <Scan size={16} />
                      </span>
                    </div>
                    <div className="cardcopy">
                      <div className="card-top">
                        <span className="accession">
                          {s.accession} ·{" "}
                          {s.kind === "study" ? "Study" : "Upload"}
                        </span>
                        <Palette colors={s.palette} />
                      </div>
                      <h3>{s.name}</h3>
                      <p className="card-profile-type">
                        {typesOf(s).join(" · ")}
                      </p>
                      <div className="card-origin">
                        <MapPin size={13} />
                        {s.region} · {s.country}
                      </div>
                    </div>
                  </button>
                  <Favourite
                    id={s.id}
                    name={s.name}
                    active={store.favourites.includes(s.id)}
                  />
                </article>
              ))}
            </div>
            {!visible.length && (
              <div className="empty">
                <Mark size={50} />
                <h3>No matching specimens</h3>
                <button
                  className="button outline"
                  onClick={() => {
                    setEdit("");
                    setQuery("");
                    setRegion("All countries");
                    setProfileType("");
                  }}
                >
                  Reset filters
                </button>
              </div>
            )}
          </section>
          <Featured choose={choose} />
          <section className="artist-story">
            <button
              aria-label="Inspect featured Kawung Beton specimen"
              onClick={() => inspect(featured)}
            >
              <AssetImage
                loading="lazy"
                src="/plate-kawung.webp"
                alt="Kawung Beton simulated in indigo and ochre on folded cloth"
              />
              <span>
                BF.002 &nbsp; / &nbsp; Kawung Beton study <Expand size={15} />
              </span>
            </button>
            <div className="woven">
              <div className="eyebrow">
                <Mark size={20} />
                Artist collections
              </div>
              <h2>
                The hand behind
                <br /> <em>the repeat.</em>
              </h2>
              <p>
                On a hand-waxed cloth, even the smallest dot records a decision.
                The artist chooses the flow of the wax, the space between lines
                and the places where bare cotton will show through.
              </p>
              <p>
                Bring your drawings to the licensing desk to set the terms for
                their use and credit each contributor.
              </p>
              <Link className="textlink" href="/licensing">
                Visit artist collections <ArrowUpRight size={16} />
              </Link>
            </div>
          </section>
          <section id="method" className="method-section">
            <div>
              <div className="eyebrow">
                <i className="caps-square" />
                Studio method
              </div>
              <h2>From swatch to sample</h2>
            </div>
            <div className="method-grid">
              <article>
                <BookOpen />
                <h3>Trace the source</h3>
                <p>
                  Every reference carries an accession, region, and contributor
                  record. Each archive study pairs an original drawing with a
                  published cultural reference.
                </p>
              </article>
              <article>
                <Layers3 />
                <h3>Compose a repeat</h3>
                <p>
                  Combine up to three swatches. Set a repeat size and dye limit
                  for hand waxing, copper stamps, or mill printing.
                </p>
              </article>
              <article>
                <SlidersHorizontal />
                <h3>Inspect the proof</h3>
                <p>
                  Examine tile seams, proposed wax lines, and dye containment.
                  Workshop judgment determines when a physical sample is ready.
                </p>
              </article>
            </div>
          </section>
        </div>
      </main>
      <footer className="footer">
        <span>
          <Mark size={23} />
          BatikFoundation
        </span>
        <Link href="/licensing" className="textlink">
          Artist collections &amp; licensing
        </Link>
        <span className="mono">Textile archive &amp; design studio</span>
      </footer>
      {enlarge && (
        <Dialog title="Botanical study" wide onClose={() => setEnlarge(false)}>
          <AssetImage
            src="/atelier-botanical.webp"
            alt="Detail of indigo and copper floral design"
          />
          <p className="study-note">
            An AI-generated textile study for BatikFoundation. The folds and
            fabric are simulated.
          </p>
        </Dialog>
      )}
      {picked && (
        <Dialog title={picked.name} onClose={() => select(null)} wide>
          <div className="spec-detail">
            <div className="detail-photo">
              <AssetImage
                src={imageOf(picked)}
                alt={picked.name + " flat repeat"}
              />
            </div>
            <div className="detail-data">
              <div className="eyebrow">
                {picked.accession} &nbsp; / &nbsp;{" "}
                {picked.kind === "study"
                  ? "Procedural study"
                  : "Uploaded artwork"}
              </div>
              <h3>{picked.region}</h3>
              <p>{picked.description}</p>
              <div className="save-row">
                <Palette colors={picked.palette} />
                <button
                  className="textlink"
                  disabled={store.palettes.some(
                    (p) => p.colours.join() === picked.palette.join(),
                  )}
                  onClick={() => addPalette(picked.name, picked.palette)}
                >
                  {store.palettes.some(
                    (p) => p.colours.join() === picked.palette.join(),
                  ) ? (
                    <>
                      <Check size={14} />
                      Palette saved
                    </>
                  ) : (
                    "Save palette"
                  )}
                </button>
              </div>
              <div className="save-row">
                <Favourite
                  id={picked.id}
                  name={picked.name}
                  active={store.favourites.includes(picked.id)}
                />
                <button
                  className="textlink"
                  aria-expanded={organise}
                  onClick={() => setOrganise(!organise)}
                >
                  <BookmarkPlus size={16} />
                  Save to collection
                </button>
              </div>
              {organise && (
                <div className="board-picker">
                  {store.boards.map((b) => (
                    <label key={b.id}>
                      <input
                        type="checkbox"
                        checked={b.ids.includes(picked.id)}
                        onChange={() =>
                          change((a) => ({
                            boards: a.boards.map((x) =>
                              x.id === b.id
                                ? { ...x, ids: toggleId(x.ids, picked.id) }
                                : x,
                            ),
                          }))
                        }
                      />
                      {b.name}
                    </label>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (
                        board.trim() &&
                        change((a) => ({
                          boards: [
                            { id: uid(), name: board.trim(), ids: [picked.id] },
                            ...a.boards,
                          ],
                        }))
                      )
                        setBoard("");
                    }}
                  >
                    <input
                      placeholder="New collection"
                      aria-label="New collection"
                      value={board}
                      onChange={(e) => setBoard(e.target.value)}
                      maxLength={55}
                      required
                    />
                    <button className="button outline" disabled={!board.trim()}>
                      Create
                    </button>
                  </form>
                  <Link className="textlink" href="/dashboard?tab=inspiration">
                    View collections <ArrowUpRight size={14} />
                  </Link>
                </div>
              )}
              {store.error && <StorageNotice />}
              <dl>
                <dt>Profile type</dt>
                <dd>{typesOf(picked).join(" · ")}</dd>
                {!!picked.crafts?.length && (
                  <>
                    <dt>Craft context</dt>
                    <dd>{picked.crafts.join(" · ")}</dd>
                  </>
                )}
                {!!picked.aliases?.length && (
                  <>
                    <dt>Also indexed as</dt>
                    <dd>{picked.aliases.join(" · ")}</dd>
                  </>
                )}
                <dt>Origin</dt>
                <dd>{picked.country}</dd>
                <dt>Attribution</dt>
                <dd>{picked.credit}</dd>
              </dl>
              <p className="cultural-note">{picked.cultural_note}</p>
              {[
                ...(picked.source_url
                  ? [{ url: picked.source_url, title: picked.source_title }]
                  : []),
                ...(picked.related_sources ?? []),
              ].map((source) => (
                <a
                  key={source.url}
                  className="source-link"
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.title}
                  <ExternalLink size={13} />
                </a>
              ))}
              <Link
                className="button dark"
                href={"/studio?context=" + encodeURIComponent(picked.id)}
              >
                <DraftingCompass size={16} />
                Use in studio
              </Link>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
