import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { pageHref } from "@/lib/site";
import {
  Bloom,
  Go,
  Grid,
  Intro,
  useDesk,
  Line,
  Save,
  Switch,
  Tile,
  Notice,
  Chips,
} from "./common";
import {
  pieces,
  coast,
  makers,
  traditions,
  palettes,
  image,
  rm,
  cut,
  find,
  fresh,
  type Piece,
} from "./library";
import { Garment } from "./Preview";

const slides = [
  {
    tag: "Textiles of Southeast Asia",
    title: "From pattern",
    italic: "to piece.",
    body: "Try Southeast Asian patterns on clothing, discover their origins and see how artists earn.",
    action: "Browse designs",
    link: "designs",
    image: "cloth",
    alt: "Sunlight on folds of red floral batik",
    caption: "Floral batik",
  },
  {
    tag: "Collection 01  /  Resortwear",
    title: "From coast",
    italic: "to coast.",
    body: "Six prints, three palettes and a sea breeze. Start a collection with the rolling clouds of Cirebon.",
    action: "See the collection",
    link: "coast",
    image: "coast",
    alt: "A blue shirt with cloud patterns by the sea",
    caption: "Coastal Southeast Asia",
  },
  {
    tag: "For artists",
    title: "Your work,",
    italic: "your say.",
    body: "Bring a sketch to the table. Choose what a buyer can change and what you earn when they order again.",
    action: "Join as an artist",
    link: "join",
    image: "maker",
    alt: "Wax lines drawn with a canting on a flower",
    caption: "Drawing with wax",
  },
];
export function Home() {
  const [index, slide] = useState(0),
    s = slides[index];
  return (
    <>
      <section
        className={"ss-hero ss-slide" + index}
        aria-label="Featured stories"
      >
        <img
          className="ss-cover"
          key={s.image}
          src={image(s.image)}
          alt={s.alt}
          fetchPriority="high"
        />
        <div className="ss-wrap ss-frame">
          <div className="ss-lead" aria-live="polite" key={index}>
            <div className="ss-small">
              <i /> {s.tag}
            </div>
            <h1>
              {s.title}
              <br />
              <em>{s.italic}</em>
            </h1>
            <p>{s.body}</p>
            <div className="ss-actions">
              <Go to={s.link} kind="cream">
                {s.action}
              </Go>
              <Line to="studio">Try the studio</Line>
            </div>
          </div>
          <div className="ss-footline">
            <div className="ss-slide-buttons">
              <button
                aria-label="Previous story"
                onClick={() => slide((index + 2) % 3)}
              >
                <ArrowLeft />
              </button>
              <button
                aria-label="Next story"
                onClick={() => slide((index + 1) % 3)}
              >
                <ArrowRight />
              </button>
              <span>0{index + 1}</span>
              <div>
                <i style={{ width: ((index + 1) * 100) / 3 + "%" }} />
              </div>
              <span>03</span>
            </div>
            <span className="ss-caption">
              {s.caption} <span> / Illustrated scene</span>
            </span>
          </div>
        </div>
      </section>
      <section className="ss-wrap ss-section">
        <div className="ss-head">
          <div>
            <span className="ss-small">01 / The sample book</span>
            <h2>
              Selected <em>designs</em>
            </h2>
          </div>
          <Line to="designs">View all {pieces.length} designs</Line>
        </div>
        <Grid items={pieces.slice(0, 4)} />
        <p className="ss-soft">
          Explore with sample artwork and example prices. No designs here are
          offered for sale.{" "}
          <a href={pageHref("/licensing")}>Visit artist listings ↗︎</a>
        </p>
      </section>
      <section className="ss-spread">
        <img loading="lazy" alt={slides[1].alt} src={image("coast")} />
        <div>
          <span className="ss-small">02 / The resort collection</span>
          <h2>
            Coastal
            <br />
            <em>Southeast Asia</em>
          </h2>
          <p>
            Follow the blue of a cloud through batik, checks and gold borders.
            See six designs on a shirt, a scarf or a dress.
          </p>
          <Go to="coast" kind="cream">
            Open collection
          </Go>
        </div>
      </section>
      <section className="ss-wrap ss-section" id="process">
        <div className="ss-head">
          <div>
            <span className="ss-small">03 / How it works</span>
            <h2>
              From drawing <em>to dress</em>
            </h2>
          </div>
          <Line to="studio">Open studio</Line>
        </div>
        <div className="ss-process">
          {[
            [
              "01",
              "Find a design",
              "Meet the maker and check which colours and shapes you can change.",
              "designs",
            ],
            [
              "02",
              "Try it on",
              "Adjust a pattern on a garment. Turn it around and compare the original.",
              "studio",
            ],
            [
              "03",
              "Ask for a sample",
              "Review the cost, the artist’s share and the limits on use before you agree.",
              "quote/mega-mendung",
            ],
            [
              "04",
              "Make another run",
              "Approve the cloth together. Request fresh permission and pay the maker again.",
              "orders",
            ],
          ].map(([n, t, d, link]) => (
            <a key={n} href={"#" + link}>
              <span className="ss-small">
                {n} <ArrowUpRight size={18} />
              </span>
              <h3>{t}</h3>
              <p>{d}</p>
            </a>
          ))}
        </div>
      </section>
      <section className="ss-spread ss-for">
        <div>
          <Bloom />
          <h2>
            Made by you.
            <br />
            <em>On your terms.</em>
          </h2>
          <p>
            Set a price, keep control of your files and follow every order. Try
            the artist desk before you share a design.
          </p>
          <div className="ss-actions">
            <Go to="join">Join as an artist</Go>
            <Line to="protection">Your rights</Line>
          </div>
        </div>
        <img loading="lazy" alt={slides[2].alt} src={image("maker")} />
      </section>
    </>
  );
}
export function Browse({ start = "" }: { start?: string }) {
  const [q, search] = useState(start),
    [f, filter] = useState<Record<string, string>>({}),
    [show, expand] = useState(false);
  const choices: Record<string, string[]> = {
    Origin: pieces.map((p) => p.origin),
    Technique: pieces.map((p) => p.craft),
    Colour: pieces.map((p) => p.hue),
    Garment: pieces.flatMap((p) => p.uses),
    Changes: ["Change colours", "Edit shapes", "Keep as drawn"],
    Price: ["Under RM 800", "RM 800 or more"],
  };
  function fits(p: Piece) {
    return (
      (!q ||
        [p.name, p.origin, p.region, p.artist, p.craft, p.hue, p.text]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase())) &&
      (!f.Origin || p.origin === f.Origin) &&
      (!f.Technique || p.craft === f.Technique) &&
      (!f.Colour || p.hue === f.Colour) &&
      (!f.Garment || p.uses.includes(f.Garment)) &&
      (!f.Changes ||
        (f.Changes === "Change colours"
          ? p.edit
          : f.Changes === "Edit shapes"
            ? p.move
            : !p.edit)) &&
      (!f.Price || (f.Price === "Under RM 800" ? p.fee < 800 : p.fee >= 800))
    );
  }
  const items = pieces.filter(fits),
    num = Object.values(f).filter(Boolean).length;
  return (
    <div className="ss-wrap ss-section">
      <Intro tag="The sample book" title="Browse designs">
        <p>
          Try a print, compare prices or save it to a board. These are studies
          with example terms.{" "}
          <a href={pageHref("/licensing")}>Artist listings ↗︎</a>
        </p>
      </Intro>
      <div className="ss-tools">
        <label className="ss-search">
          <Search size={20} />
          <input
            type="search"
            placeholder="Find a design, craft or place"
            aria-label="Search designs"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button
          className="ss-out"
          aria-expanded={show}
          onClick={() => expand(!show)}
        >
          <SlidersHorizontal size={17} />
          Filters{num > 0 ? " (" + num + ")" : ""}
        </button>
        <span>
          {items.length} {items.length === 1 ? "design" : "designs"}
        </span>
        {(q || num > 0) && (
          <button
            className="ss-link"
            onClick={() => {
              search("");
              filter({});
            }}
          >
            Clear all
          </button>
        )}
      </div>
      {show && (
        <div className="ss-filters">
          {Object.entries(choices).map(([k, values]) => (
            <label key={k}>
              {k}
              <select
                value={f[k] || ""}
                onChange={(e) => filter({ ...f, [k]: e.target.value })}
              >
                <option value="">All</option>
                {[...new Set(values)].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      {items.length ? (
        <Grid items={items} />
      ) : (
        <p>No matches. Clear a filter or try a place such as Kelantan.</p>
      )}
    </div>
  );
}
export function Detail({ p }: { p: Piece }) {
  const { s, save } = useDesk();
  const edit = s.edits[p.id] || fresh(p);
  const { garment, back } = edit;
  const [mode, set] = useState("Cloth"),
    [zoom, scale] = useState(1);
  function adjust(garment: string, back: boolean) {
    save({ edits: { ...s.edits, [p.id]: { ...edit, garment, back } } });
  }
  const a = makers.findIndex((m) => m.name === p.artist);
  return (
    <div className="ss-wrap ss-section">
      <Line to="designs">All designs</Line>
      <div className="ss-split ss-detail">
        <div>
          <div className="ss-preview">
            {mode === "Cloth" ? (
              <div style={{ transform: "scale(" + zoom + ")" }}>
                <Tile p={p} mark />
              </div>
            ) : (
              <Garment p={p} edit={edit} />
            )}
          </div>
          <div className="ss-row">
            <Switch
              choices={["Cloth", "Clothing"]}
              value={mode}
              onChange={set}
              label="View"
            />
            {mode === "Cloth" ? (
              <label className="ss-inline">
                Zoom{" "}
                <input
                  min="1"
                  max="3"
                  step=".1"
                  type="range"
                  value={zoom}
                  onChange={(e) => scale(+e.target.value)}
                />
              </label>
            ) : (
              <button
                className="ss-link"
                onClick={() => adjust(garment, !back)}
              >
                {back ? "Show front" : "Show back"}
              </button>
            )}
          </div>
          {mode === "Clothing" && (
            <Switch
              choices={p.uses}
              value={garment}
              onChange={(v) => adjust(v, back)}
              label="Garment"
            />
          )}
        </div>
        <div>
          <span className="ss-small">
            {p.craft} / {p.region}
          </span>
          <h1>{p.name}</h1>
          <a className="ss-link" href={"#maker/" + a}>
            {p.artist} · Example profile ↗︎
          </a>
          <p>{p.text}</p>
          <Chips colours={p.colours} />
          <div className="ss-list">
            <div>
              One run of up to 100 pieces<b>{rm(p.fee)}</b>
            </div>
            <div>
              Artist receives after 15% fee<b>{rm(p.fee - cut(p.fee))}</b>
            </div>
            <div>
              Cloth sample · 10 workdays<b>RM 400</b>
            </div>
            <div>
              Production estimate<b>4–6 weeks</b>
            </div>
          </div>
          <p>
            {p.move
              ? "You may recolour and edit shapes."
              : p.edit
                ? "Change colours and keep the shapes."
                : "Keep the original colours and shapes."}{" "}
            Credit the artist. Ask again for another run.
          </p>
          <div className="ss-actions">
            <Go to={"studio/" + p.id}>Try in studio</Go>
            <Save p={p} full />
          </div>
          <Line to={"quote/" + p.id}>Request a sample</Line>
          <Notice>
            Digital study with example terms. No work is for sale here.
          </Notice>
        </div>
      </div>
      <section className="ss-reading">
        <h2>About the design</h2>
        <p>{p.care}</p>
        <a className="ss-link" href={p.link} target="_blank" rel="noreferrer">
          Read the cultural source ↗︎
        </a>
      </section>
    </div>
  );
}
export function Coast() {
  const [look, set] = useState(palettes[0].name);
  const inks = palettes.find((p) => p.name === look)!.inks;
  return (
    <>
      <section className="ss-spread">
        <img
          src={image("coast")}
          alt="Illustrated resort shirt with cloud motifs"
        />
        <div>
          <span className="ss-small">The resort collection / 01</span>
          <h1>
            Coastal
            <br />
            <em>Southeast Asia</em>
          </h1>
          <p>
            Start with the roll of a cloud, pick up warm sand and finish with a
            band of emerald. Six digital studies for the coast.
          </p>
          <Go
            to={
              "studio/mega-mendung/" +
              palettes.findIndex((p) => p.name === look)
            }
            kind="cream"
          >
            Try {look}
          </Go>
        </div>
      </section>
      <section className="ss-wrap ss-section">
        <div className="ss-head">
          <h2>
            Three <em>palettes</em>
          </h2>
          <Switch
            label="Choose a palette"
            value={look}
            choices={palettes.map((p) => p.name)}
            onChange={set}
          />
        </div>
        <div className="ss-ribbon">
          {inks.map((c) => (
            <i key={c} title={c} style={{ background: c }} />
          ))}
        </div>
        <div className="ss-grid ss-looks">
          {coast.slice(0, 3).map((p, i) => (
            <a
              key={p.id}
              href={
                "#studio/" +
                p.id +
                "/" +
                palettes.findIndex((p) => p.name === look) +
                "/" +
                ["Shirt", "Scarf", "Dress"][i]
              }
            >
              <Garment
                p={p}
                edit={{
                  ...fresh(p),
                  garment: ["Shirt", "Scarf", "Dress"][i],
                  inks: inks.slice(0, p.colours.length),
                }}
              />
              <h3>{p.name} ↗︎</h3>
            </a>
          ))}
        </div>
        <Notice>
          Collection studies with example prices. Select a garment to edit it.
        </Notice>
        <Grid items={coast} />
      </section>
    </>
  );
}
export function Cultures({ focus }: { focus: string }) {
  const [selected, pick] = useState(
    traditions.find((t) => t.id === focus) || traditions[0],
  );
  return (
    <section className="ss-wrap ss-section">
      <Intro tag="Explore by place" title="Threads of Southeast Asia">
        <p>
          Four ways of making cloth. Select a place to read about the process
          and try a related design.
        </p>
      </Intro>
      <div className="ss-tabs">
        {traditions.map((t) => (
          <button
            key={t.id}
            aria-pressed={selected === t}
            onClick={() => pick(t)}
          >
            {t.place}
          </button>
        ))}
      </div>
      <div className="ss-split ss-detail">
        <Tile p={find(selected.id)!} mark />
        <div>
          <span className="ss-small">
            {selected.place} / {selected.name}
          </span>
          <h2>{selected.title}</h2>
          <p>{selected.story}</p>
          <p>{selected.care}</p>
          <a
            className="ss-link"
            href={selected.link}
            target="_blank"
            rel="noreferrer"
          >
            Read more at UNESCO ↗︎
          </a>
          <br />
          <Go to={"design/" + selected.id}>Explore a study</Go>
        </div>
      </div>
      <Line to="/?archive=1#collection">Open the full reference archive</Line>
    </section>
  );
}
export function Profiles({ id }: { id: string }) {
  const m = makers[Number(id)] || makers[0];
  return (
    <section className="ss-wrap ss-section">
      <Intro tag="Meet the artists" title={id ? m.name : "Artist portfolios"}>
        <p>
          These are fictional studios for exploring the site. No real artist is
          represented.{" "}
          <a href={pageHref("/licensing")}>Check published work ↗︎</a>
        </p>
      </Intro>
      {id ? (
        <>
          <p>{m.story}</p>
          <Line to="makers">All profiles</Line>
          <Grid items={pieces.filter((p) => p.artist === m.name)} />
        </>
      ) : (
        <div className="ss-grid">
          {makers.map((m, i) => (
            <a key={m.name} href={"#maker/" + i}>
              <Tile p={pieces.find((p) => p.artist === m.name)!} mark />
              <h3>{m.name} ↗︎</h3>
              <p>{m.story}</p>
            </a>
          ))}
        </div>
      )}
      <Go to="join">Create your profile</Go>
    </section>
  );
}
