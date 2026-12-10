"use client";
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
  ScanLine,
  List,
  ExternalLink,
} from "lucide-react";
import Header, { Mark } from "./Header";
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

export default function Archive() {
  const [items, setItems] = useState(seeds),
    [region, setRegion] = useState("All countries"),
    [profileType, setProfileType] = useState(""),
    [query, setQuery] = useState(""),
    [picked, select] = useState<Specimen | null>(null),
    [list, setList] = useState(false),
    [offline, setOffline] = useState(false);
  function refresh() {
    api<Specimen[]>("/api/swatches")
      .then((s) => {
        setItems(s);
        setOffline(false);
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
  const featured = items.find((s) => s.id === "kawung-beton") || seeds[1];
  return (
    <>
      <Header />
      <main className="archive-shell">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow hero-kicker">
              <span className="kicker-rule" />
              Vertical AI for Cultural Textiles
            </div>
            <h1>
              A living archive
              <br />
              <em>of textiles.</em>
            </h1>
            <p>
              Explore Southeast Asian batik, songket and ornament. Trace a motif
              to its source or study how an artisan makes a repeat.
            </p>
            <div className="hero-actions">
              <Link href="/studio" className="button dark">
                <DraftingCompass size={17} />
                Enter the studio
              </Link>
              <a href="#collection" className="textlink">
                <Grid2X2 size={15} />
                Browse archive
              </a>
              <Link href="/licensing" className="textlink">
                Artist collections
              </Link>
            </div>
          </div>
          <button
            className="feature-plate"
            onClick={() => select(featured)}
            aria-label="Inspect featured Kawung Beton specimen"
          >
            <div className="plate-image">
              <AssetImage
                src="/plate-kawung.webp"
                alt="Indigo and ochre Kawung Beton repeat across folded cotton, shown as a simulated textile."
                fetchPriority="high"
              />
              <span className="plate-stamp">
                <Scan size={14} />
                Featured specimen
              </span>
            </div>
            <div className="plate-caption">
              <span>
                <span className="accession">BF.002</span>
                <strong>Kawung Beton</strong>
                <i>Indigo color study</i>
              </span>
              <ScanLine size={17} />
            </div>
          </button>
        </section>
        <section
          className="collection"
          id="collection"
          aria-labelledby="collection-title"
        >
          <div className="section-heading">
            <div>
              <div className="eyebrow">
                <i className="caps-square" />
                Study collection
              </div>
              <h2 id="collection-title">The motif archive</h2>
            </div>
            <div className="index-stat">
              <span>{String(items.length).padStart(2, "0")}</span> specimens{" "}
              <b>/</b>
              <span>{String(countries.length).padStart(2, "0")}</span> countries
            </div>
          </div>
          <div className="archive-tools">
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
          {offline && (
            <div className="notice">
              Showing the bundled archive.{" "}
              <button onClick={refresh}>Reconnect to the studio service</button>
            </div>
          )}
          <div className={list ? "specimen-list" : "specimen-grid"}>
            {visible.map((s) => (
              <button
                key={s.id}
                className="specimen-card"
                onClick={() => select(s)}
              >
                <div className="swatch-frame">
                  <AssetImage
                    src={imageOf(s)}
                    alt={
                      s.name +
                      (s.kind === "study" ? " reference drawing" : " artwork")
                    }
                    loading="lazy"
                  />
                  <span className="swatch-inspect">
                    <Scan size={16} />
                  </span>
                </div>
                <div className="cardcopy">
                  <div className="card-top">
                    <span className="accession">{s.accession}</span>
                    <Palette colors={s.palette} />
                  </div>
                  <h3>{s.name}</h3>
                  <p className="card-profile-type">{typesOf(s).join(" · ")}</p>
                  <div className="card-origin">
                    <MapPin size={13} />
                    {s.region} · {s.country}
                  </div>
                </div>
              </button>
            ))}
          </div>
          {!visible.length && (
            <div className="empty">
              <Search />
              <h3>No matching specimens</h3>
              <button
                className="button outline"
                onClick={() => {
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
              <Palette colors={picked.palette} />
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
