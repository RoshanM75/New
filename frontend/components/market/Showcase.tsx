"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronLeft, Copy, Share2 } from "lucide-react";
import Header, { Mark } from "../Header";
import { AssetImage } from "../Asset";
import Garment from "../Garment";
import { errorText, methodNames } from "@/lib/api";
import {
  field,
  market,
  marketPath,
  money,
  publicRecord,
  displayPhoto,
  storyImage,
  type Catalogue,
  type Listing,
} from "@/lib/market";
import { pagesEdition, pageHref, sharedMarket } from "@/lib/site";
import { TaskForm } from "./Forms";

function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export function ShareLink({
  href,
  label = "Copy link",
  allowShare = true,
}: {
  href?: string;
  label?: string;
  allowShare?: boolean;
}) {
  const [done, setDone] = useState(false),
    [manual, setManual] = useState("");
  function url() {
    if (href) return new URL(pageHref(href), window.location.origin).href;
    if (!allowShare) return window.location.href;
    return window.location.origin + window.location.pathname;
  }
  return (
    <div className="share-tools">
      <button
        className="textlink"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url());
            setDone(true);
            setTimeout(() => setDone(false), 2500);
          } catch {
            setManual(url());
          }
        }}
      >
        {done ? <Check size={15} /> : <Copy size={15} />}
        <span aria-live="polite">{done ? "Copied" : label}</span>
      </button>
      {!pagesEdition && allowShare && (
        <button
          aria-label="Share"
          className="iconbtn"
          onClick={async () => {
            try {
              if (navigator.share)
                await navigator.share({ title: document.title, url: url() });
              else setManual(url());
            } catch (e) {
              if ((e as Error).name !== "AbortError") setManual(url());
            }
          }}
        >
          <Share2 size={15} />
        </button>
      )}
      {manual && (
        <input
          aria-label="Link to copy"
          value={manual}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  );
}

function Credits({ work }: { work: Listing }) {
  return (
    <>
      {work.shares.map((c, i) => (
        <span key={c.artist}>
          {i > 0 && " & "}
          <Link className="credit-link" href={marketPath("artists", c.artist)}>
            {c.name}
          </Link>
        </span>
      ))}
    </>
  );
}

function DesignRow({ works }: { works: Listing[] }) {
  return (
    <div className="originals">
      {works.map((w) => (
        <article key={w.id}>
          <Link href={marketPath("designs", w.id)}>
            <AssetImage loading="lazy" src={displayPhoto(w)} alt={w.title} />
            <h3>
              {w.title} <ArrowUpRight size={17} />
            </h3>
          </Link>
          <p>
            <Credits work={w} /> · From {money(w.terms.fee_minor)}
          </p>
        </article>
      ))}
    </div>
  );
}

export function Spotlight({ initial }: { initial?: Catalogue }) {
  const [catalog, set] = useState(initial);
  useEffect(() => {
    let active = true;
    if (!initial && !sharedMarket)
      market<Catalogue>("/catalogue")
        .then((c) => {
          if (active) set(c);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [initial]);
  const story = catalog?.stories?.[0];
  const work =
    catalog?.works.find((w) => w.id === story?.work) ?? catalog?.works[0];
  const artist =
    work?.shares.find((c) => c.artist === work.owner) ?? work?.shares[0];
  if (!work || !artist)
    return (
      <div className="archive-disclosure">
        <Mark size={23} />
        <span>
          <strong>Archive studies</strong> · Experiment with these drawings in
          the studio. Artist originals and their licence terms appear
          separately.
        </span>
        <Link className="textlink" href="/licensing">
          Artist collections <ArrowUpRight size={15} />
        </Link>
      </div>
    );
  return (
    <section className="spotlight">
      <Link className="spot-image" href={marketPath("designs", work.id)}>
        <AssetImage src={displayPhoto(work)} alt={work.title} />
      </Link>
      <div>
        <div className="eyebrow">Featured artist</div>
        <h2>
          <Link href={marketPath("artists", artist.artist)}>{artist.name}</Link>
        </h2>
        <p>
          {catalog?.profiles?.[artist.artist]?.slice(0, 175) ||
            work.collection + " · " + work.region}
        </p>
        <Link className="textlink" href={marketPath("designs", work.id)}>
          {work.title} · from {money(work.terms.fee_minor)}{" "}
          <ArrowUpRight size={15} />
        </Link>
      </div>
      {story ? (
        <Link className="spot-story" href={marketPath("stories", story.id)}>
          <AssetImage
            src={storyImage(story.id)}
            alt={"Physical sample for " + work.title}
          />
          <span>
            Finished sample · {story.title} <ArrowUpRight size={15} />
          </span>
        </Link>
      ) : (
        <Link
          className="spot-story"
          href={marketPath("collections", work.collection_id)}
        >
          <AssetImage
            src={
              work.photos.find((p) => p.kind === "garment" || p.kind === "wax")
                ?.url || work.image
            }
            alt={work.collection}
          />
          <span>
            Collection · {work.collection} <ArrowUpRight size={15} />
          </span>
        </Link>
      )}
    </section>
  );
}

function QuoteForm({
  work,
  view,
  garment,
  scale,
  setScale,
  setGarment,
}: {
  scale: string;
  setScale: (scale: string) => void;
  setGarment: (kind: "kemeja" | "kebaya" | "tunic") => void;
  work: Listing;
  view: string;
  garment: string;
}) {
  const secret = useRef("");
  return (
    <section className="enquiry-panel" id="quote">
      <div>
        <div className="eyebrow">Production brief</div>
        <h2>Request a quote</h2>
        <p>
          Send your brief before creating an account. The licensing desk will
          review the run and prepare a proof for approval.
        </p>
        <p>
          From <strong>{money(work.terms.fee_minor)}</strong> for the design
          licence. Fabric, sampling and production are quoted separately.
        </p>
        {pagesEdition && (
          <p className="notice">
            Browser demo only. Use example details. This saves a practice
            request on this device and contacts no one.
          </p>
        )}
      </div>
      <TaskForm
        label={pagesEdition ? "Save practice request" : "Submit quote request"}
        run={async (d) => {
          secret.current ||= randomToken();
          const reply = await market<{ id: string; guest: boolean }>(
            "/quotes",
            {
              work: work.id,
              view_id: view || null,
              secret: secret.current,
              contact: field(d, "contact"),
              email: field(d, "email"),
              project: field(d, "project"),
              use: field(d, "use"),
              territory: field(d, "territory"),
              units: Number(field(d, "units")),
              method: field(d, "method"),
              scale_mm: Number(field(d, "scale")),
              garment: field(d, "garment"),
            },
          );
          const path =
            marketPath("orders", reply.id) +
            (reply.guest ? "#" + secret.current : "");
          window.location.assign(pageHref(path));
        }}
      >
        <div className="brief-grid">
          <label>
            Your name
            <input
              name="contact"
              required
              maxLength={120}
              autoComplete="name"
            />
          </label>
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
            />
          </label>
          <label>
            Collection or project
            <input
              name="project"
              required
              maxLength={120}
              placeholder="Resort collection"
            />
          </label>
          <label>
            Intended use
            <input
              name="use"
              required
              maxLength={120}
              placeholder="Printed shirts"
            />
          </label>
          <label>
            Units · up to {work.terms.max_run}
            <input
              name="units"
              type="number"
              inputMode="numeric"
              min={1}
              max={work.terms.max_run}
              required
            />
          </label>
          <label>
            Sales territory
            <input
              name="territory"
              required
              maxLength={120}
              placeholder="Malaysia"
            />
          </label>
          <label>
            Production method
            <select name="method" defaultValue="mill_digital">
              {Object.entries(methodNames).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Repeat width in mm
            <input
              name="scale"
              type="number"
              min={20}
              max={150}
              value={scale}
              onChange={(e) => setScale(e.target.value)}
              required
            />
          </label>
          <label>
            Garment for proof
            <select
              value={garment}
              onChange={(e) =>
                setGarment(e.target.value as "kemeja" | "kebaya" | "tunic")
              }
              name="garment"
            >
              <option value="kemeja">Kemeja</option>
              <option value="kebaya">Kebaya</option>
              <option value="tunic">Resort tunic</option>
            </select>
          </label>
        </div>
        <small>
          Contact details are used by the licensing desk for this order. No
          payment is taken here.
        </small>
      </TaskForm>
    </section>
  );
}

function Design({ work }: { work: Listing }) {
  const view = useRef("");
  const [viewId, setView] = useState("");
  const [garment, setGarment] = useState<"kemeja" | "kebaya" | "tunic">(
    "kemeja",
  );
  const [scale, setScale] = useState("80");
  const width = Math.min(150, Math.max(20, Number(scale) || 80));
  const [ratio, setRatio] = useState(1);
  const photos = [
    ...work.photos,
    { kind: "repeat", url: work.image, caption: "Watermarked artwork detail" },
  ];
  const [selected, select] = useState(0);
  useEffect(() => {
    if (!view.current) view.current = randomToken();
    const id = view.current;
    market("/works/" + work.id + "/view", { view_id: id })
      .then(() => setView(id))
      .catch(() => {});
  }, [work.id]);
  const { terms } = work;
  return (
    <>
      <section className="licence-detail">
        <div className="cloth-gallery">
          <figure>
            <AssetImage
              className="cloth-main"
              src={photos[selected].url}
              alt={photos[selected].caption}
            />
            <figcaption>{photos[selected].caption}</figcaption>
          </figure>
          <div>
            {photos.map((p, i) => (
              <button
                aria-label={"Show " + p.kind}
                aria-pressed={i === selected}
                key={p.kind}
                onClick={() => select(i)}
              >
                <AssetImage
                  src={p.url}
                  alt=""
                  onLoad={(e) => {
                    if (p.kind === "repeat")
                      setRatio(
                        e.currentTarget.naturalHeight /
                          e.currentTarget.naturalWidth,
                      );
                  }}
                />
                {p.kind}
              </button>
            ))}
          </div>
        </div>
        <div className="design-terms">
          <div className="eyebrow">Licensable original · {work.region}</div>
          <h1>{work.title}</h1>
          <p>
            By <Credits work={work} /> ·{" "}
            <Link
              className="credit-link"
              href={marketPath("collections", work.collection_id)}
            >
              {work.collection}
            </Link>
          </p>
          <div className="price">
            From <strong>{money(terms.fee_minor)}</strong> per production
            licence
          </div>
          <dl>
            <dt>Use</dt>
            <dd>Finished print for the agreed product and territory</dd>
            <dt>Run limit</dt>
            <dd>{terms.max_run.toLocaleString("en")} units</dd>
            <dt>Rights</dt>
            <dd>{terms.exclusive ? "Exclusive" : "Non-exclusive"}</dd>
            <dt>Recolour</dt>
            <dd>{terms.recolour ? "Permitted" : "Original colours only"}</dd>
            <dt>Original file</dt>
            <dd>
              {terms.include_source
                ? "Included with an unchanged print after payment"
                : "Print files only"}
            </dd>
            <dt>Remix</dt>
            <dd>{terms.remix ? "Permitted" : "Finished design only"}</dd>
          </dl>
          {terms.restricted && (
            <p className="review-note">
              This design needs custodian clearance for the proposed use before
              a licence can be issued.
            </p>
          )}
          <div className="market-row">
            <a className="button dark" href="#quote">
              Request a quote <ArrowUpRight size={16} />
            </a>
            <a className="textlink" href="#drape">
              View on garment
            </a>
          </div>
        </div>
      </section>
      <section className="drape-study" id="drape">
        <div>
          <div className="eyebrow">Garment simulation</div>
          <h2>Try it on a garment</h2>
          <p>
            The preview uses a watermarked {width} mm repeat. Choose the
            silhouette for your proof.
          </p>
          <div className="market-tabs">
            {(["kemeja", "kebaya", "tunic"] as const).map((k) => (
              <button
                key={k}
                aria-pressed={garment === k}
                onClick={() => setGarment(k)}
              >
                {k === "tunic"
                  ? "Resort tunic"
                  : k === "kemeja"
                    ? "Kemeja"
                    : "Kebaya"}
              </button>
            ))}
          </div>
        </div>
        <div className="garment-study">
          <Garment
            kind={garment}
            scaleMm={width}
            heightRatio={ratio}
            texture={work.image}
          />
        </div>
      </section>
      <QuoteForm
        scale={scale}
        setScale={setScale}
        setGarment={setGarment}
        work={work}
        view={viewId}
        garment={garment}
      />
    </>
  );
}

export default function Showcase({
  kind,
  id,
  initial,
}: {
  kind: string;
  id: string;
  initial?: Catalogue;
}) {
  const [catalog, set] = useState(initial),
    [error, fail] = useState("");
  useEffect(() => {
    if (initial) return;
    let active = true;
    market<Catalogue>("/catalogue")
      .then((c) => {
        if (active) set(c);
      })
      .catch((e) => fail(errorText(e)));
    return () => {
      active = false;
    };
  }, [initial]);
  const record = catalog && publicRecord(catalog, kind, id);
  useEffect(() => {
    if (pagesEdition && record) document.title = record.title + " · SEASIGN";
  }, [record]);
  const story = record?.story;
  return (
    <>
      <Header section="licensing" />
      <main className="market-shell public-folio">
        <div className="folio-tools">
          <Link className="textlink" href="/licensing">
            <ChevronLeft size={15} />
            All designs
          </Link>
          {pagesEdition ? (
            <span className="small muted">Browser-only preview</span>
          ) : (
            <ShareLink />
          )}
        </div>
        {error ? (
          <p role="alert" className="error">
            {error}
          </p>
        ) : !catalog ? (
          <div className="skeleton" />
        ) : !record ? (
          <p className="notice">
            This design is unavailable in the current collection.
          </p>
        ) : kind === "designs" ? (
          <Design key={id} work={record.work} />
        ) : story ? (
          <article className="sample-feature">
            <div className="eyebrow">From artwork to sample</div>
            <h1>{story.title}</h1>
            <p>
              <Credits work={record.work} /> · {record.work.title}
            </p>
            <div className="story-grid">
              {[
                ["01", "The artwork", story.concept, record.work.image],
                [
                  "02",
                  "The workshop",
                  story.making,
                  record.work.photos.find((p) => p.kind === "wax")?.url ||
                    displayPhoto(record.work),
                ],
                [
                  "03",
                  "The physical sample",
                  story.result,
                  storyImage(story.id),
                ],
              ].map(([n, title, copy, url]) => (
                <figure key={n}>
                  <AssetImage
                    src={url}
                    alt={title + " for " + record.work.title}
                  />
                  <figcaption>
                    <span className="eyebrow">{n}</span>
                    <h2>{title}</h2>
                    <p>{copy}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
            <Link
              className="button dark"
              href={marketPath("designs", story.work)}
            >
              View design and licence <ArrowUpRight size={16} />
            </Link>
          </article>
        ) : (
          <>
            <section className="folio-intro woven">
              <div className="eyebrow">
                {kind === "artists" ? "Artist profile" : "Original collection"}
              </div>
              <h1>{record.title}</h1>
              {kind === "artists" ? (
                <p>
                  {catalog.profiles?.[id] ||
                    Array.from(new Set(record.works.map((w) => w.region))).join(
                      " · ",
                    )}
                </p>
              ) : (
                <p>
                  <Credits work={record.work} />
                </p>
              )}
            </section>
            <DesignRow works={record.works} />
          </>
        )}
        {catalog?.stories
          ?.filter((s) => !story && record?.works.some((w) => w.id === s.work))
          .map((s) => (
            <Link
              className="story-teaser"
              key={s.id}
              href={marketPath("stories", s.id)}
            >
              <AssetImage
                src={storyImage(s.id)}
                alt="Approved physical sample"
              />
              <div>
                <div className="eyebrow">Workshop story</div>
                <h2>{s.title}</h2>
              </div>
              <ArrowUpRight />
            </Link>
          ))}
      </main>
    </>
  );
}
