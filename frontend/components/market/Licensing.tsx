"use client";
import { pagesEdition } from "@/lib/site";
import { AssetImage } from "@/components/Asset";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Plus,
  Search,
  UserRound,
} from "lucide-react";
import Header, { Mark } from "../Header";
import { errorText } from "@/lib/api";
import { market, money, type Desk, type Member, type Work } from "@/lib/market";
import { AccountDialog, TaskForm } from "./Forms";
import { ArtworkEditor, WorkRecord } from "./Portfolio";
import { BriefDialog, Earnings, OrderRecord } from "./BuyerDesk";

const blank: Desk = { works: [], sheets: [], earnings: [] };

export default function Licensing() {
  const [member, setMember] = useState<Member | null>(null),
    [desk, setDesk] = useState<Desk>(blank);
  const [works, setWorks] = useState<Work[]>([]),
    [commission, setCommission] = useState(0);
  const [tab, setTab] = useState<"catalogue" | "desk">("catalogue"),
    [query, setQuery] = useState("");
  const [chosen, select] = useState<string[]>([]),
    [account, setAccount] = useState(false);
  const [editor, setEditor] = useState<Work | "new" | null>(null),
    [brief, setBrief] = useState(false);
  const [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++seq.current;
    try {
      const [catalogue, session] = await Promise.all([
        market<{ works: Work[]; commission_bps: number }>("/catalogue"),
        market<{ member: Member | null }>("/session"),
      ]);
      const next = session.member ? await market<Desk>("/desk") : blank;
      if (request !== seq.current) return;
      setMember(session.member);
      setWorks(catalogue.works);
      setCommission(catalogue.commission_bps);
      setDesk(next);
      select((ids) =>
        ids.filter((id) => catalogue.works.some((w) => w.id === id)),
      );
      setError("");
    } catch (e) {
      if (request === seq.current) setError(errorText(e));
    } finally {
      if (request === seq.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    return () => {
      seq.current++;
    };
  }, [refresh]);
  const selected = works
    .filter((w) => chosen.includes(w.id))
    .sort((a, b) => chosen.indexOf(a.id) - chosen.indexOf(b.id));
  const filtered = works.filter((w) =>
    [w.title, w.region, w.collection, ...w.shares.map((s) => s.name)]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );
  const selectWork = (work: Work) =>
    select((ids) =>
      ids.includes(work.id)
        ? ids.filter((id) => id !== work.id)
        : [...ids, work.id],
    );
  return (
    <>
      <Header
        section="licensing"
        action={
          member ? (
            <button
              className="button outline headerbtn"
              onClick={() => setTab("desk")}
            >
              <UserRound size={14} />@{member.handle}
            </button>
          ) : (
            <button
              className="button outline headerbtn"
              onClick={() => setAccount(true)}
            >
              Sign in
            </button>
          )
        }
      />
      <main className="market-shell">
        {pagesEdition && <p className="pages-local-note">This licensing pilot saves accounts, artwork and example settlements in this browser. Export a buyer sheet for someone on another device.</p>}
        {tab === "catalogue" ? (
          <section className="market-hero">
            <div>
              <span className="eyebrow">
                <i className="kicker-rule" /> Licensing desk
              </span>
              <h1>
                Artist <em>collections</em>
              </h1>
              <p>
                Meet the artists through their work. Study their original repeats, compare colourways and agree on credit and usage before production.
              </p>
            </div>
            <figure className="market-hero-plate">
              <AssetImage
                src="/plate-kawung.webp"
                alt="Indigo and ochre Kawung archive study"
              />
              <figcaption>
                <span>Archive study</span>
                <b>BF.002 / Kawung Beton</b>
              </figcaption>
            </figure>
          </section>
        ) : (
          <h1 className="market-desk-title">Licensing desk</h1>
        )}
        <div className="market-nav">
          <div className="market-tabs">
            <button
              aria-pressed={tab === "catalogue"}
              onClick={() => setTab("catalogue")}
            >
              Licence catalogue
            </button>
            <button
              aria-pressed={tab === "desk"}
              onClick={() => setTab("desk")}
            >
              My desk
            </button>
          </div>
          {member && (
            <TaskForm
              compact
              label="Sign out"
              run={async () => {
                await market("/logout", {});
                setMember(null);
                setDesk(blank);
                setEditor(null);
                setBrief(false);
                select([]);
                setTab("catalogue");
                await refresh();
              }}
            />
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error} <button onClick={() => void refresh()}>Retry</button>
          </p>
        )}
        {loading ? (
          <p className="market-empty" role="status">
            Opening artist collections…
          </p>
        ) : tab === "catalogue" ? (
          <section className="market-section">
            <div className="market-section-head">
              <div>
                <span className="eyebrow">Production licences</span>
                <h2>Available artwork</h2>
              </div>
              <label className="market-search">
                <Search size={15} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search artwork, artists or regions"
                  placeholder="Search artwork, artists or regions"
                />
              </label>
            </div>
            {filtered.length ? (
              <div className="market-grid">
                {filtered.map((w) => {
                  const picked = chosen.includes(w.id);
                  const conflict =
                    !picked &&
                    selected.length > 0 &&
                    (selected.length >= 3 ||
                      !w.terms.remix ||
                      selected.some((x) => !x.terms.remix));
                  return (
                    <article className="market-card" key={w.id}>
                      <AssetImage
                        className="market-swatch"
                        src={w.image}
                        alt={w.title}
                      />
                      <div>
                        <span className="eyebrow">{w.region}</span>
                        <h3>{w.title}</h3>
                        <p>
                          {w.shares.map((s) => s.name).join(" & ")} ·{" "}
                          {w.collection}
                        </p>
                        <small>
                          {w.terms.exclusive
                            ? "Exclusive artwork"
                            : "Non-exclusive"}{" "}
                          · Up to {w.terms.max_run} units
                        </small>
                        <small>
                          {[
                            "Finished print",
                            w.terms.recolour && "Recolour",
                            w.terms.remix && "Remix",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                        <div className="market-keyline">
                          <b>{money(w.terms.fee_minor)}</b>
                          {(!member || member.role === "buyer") && (
                            <button
                              className="button outline"
                              aria-pressed={picked}
                              disabled={conflict}
                              onClick={() => selectWork(w)}
                            >
                              {picked ? (
                                <Check size={14} />
                              ) : (
                                <Plus size={14} />
                              )}{" "}
                              {picked ? "Selected" : "Select"}
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="market-empty woven artist-empty">
                <Mark size={40} />
                <h3>
                  {query ? "No matching artwork" : "No published artwork yet"}
                </h3>
                <p>
                  {query
                    ? "Try another artist, region or title."
                    : "Artists can upload private drafts and submit their work for rights review. Approved designs appear here."}
                </p>
                {!query && (!member || member.role === "artist") && (
                  <button
                    className="textlink"
                    onClick={() => {
                      setTab("desk");
                      if (!member) setAccount(true);
                      else setEditor("new");
                    }}
                  >
                    Open artist desk <ArrowUpRight size={15} />
                  </button>
                )}
              </div>
            )}
            {selected.length > 0 && (
              <div className="market-selection">
                <div>
                  <b>{selected.map((w) => w.title).join(" + ")}</b>
                  <small>
                    {money(selected.reduce((s, w) => s + w.terms.fee_minor, 0))}{" "}
                    design licence · Up to three remix-permitted motifs
                  </small>
                </div>
                <button
                  className="button dark"
                  onClick={() =>
                    member?.role === "buyer" ? setBrief(true) : setAccount(true)
                  }
                >
                  Prepare buyer sheet <ArrowUpRight size={15} />
                </button>
              </div>
            )}
          </section>
        ) : !member ? (
          <section className="market-empty">
            <h2>Open your desk</h2>
            <p>
              Sign in to manage artwork, buyer approvals or workshop samples.
            </p>
            <button className="button dark" onClick={() => setAccount(true)}>
              Sign in or create an account
            </button>
          </section>
        ) : (
          <>
            {(member.role === "artist" || member.role === "operator") && (
              <section className="market-section">
                <div className="market-section-head">
                  <div>
                    <span className="eyebrow">{member.name}</span>
                    <h2>
                      {member.role === "artist"
                        ? "Portfolio"
                        : "Rights review queue"}
                    </h2>
                  </div>
                  {member.role === "artist" && (
                    <button
                      className="button dark"
                      onClick={() => setEditor("new")}
                    >
                      <Plus size={15} />
                      Upload collection
                    </button>
                  )}
                </div>
                {desk.works.length ? (
                  <div className="market-records">
                    {desk.works.map((w) => (
                      <WorkRecord
                        key={w.id}
                        work={w}
                        member={member}
                        refresh={refresh}
                        edit={() => setEditor(w)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="market-empty">
                    {member.role === "artist"
                      ? "Upload your first collection to set licence terms and contributor shares."
                      : "All submitted works have been reviewed."}
                  </p>
                )}
              </section>
            )}
            {member.role !== "artist" && (
              <section className="market-section">
                <div className="market-section-head">
                  <h2>
                    {member.role === "workshop"
                      ? "Workshop jobs"
                      : "Buyer sheets"}
                  </h2>
                  {member.role === "buyer" && (
                    <button
                      className="button outline"
                      onClick={() => setTab("catalogue")}
                    >
                      Select artwork
                    </button>
                  )}
                </div>
                {desk.sheets.length ? (
                  <div className="market-records">
                    {desk.sheets.map((s) => (
                      <OrderRecord
                        key={s.id}
                        sheet={s}
                        member={member}
                        refresh={refresh}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="market-empty">
                    {member.role === "workshop"
                      ? "Sheets assigned to your workshop appear here."
                      : "Buyer sheets appear here when a supplier prepares a brief."}
                  </p>
                )}
              </section>
            )}
            {(member.role === "artist" || member.role === "operator") && (
              <Earnings
                rows={desk.earnings}
                operator={member.role === "operator"}
                refresh={refresh}
              />
            )}
          </>
        )}
      </main>
      {account && (
        <AccountDialog
          close={() => setAccount(false)}
          done={(m) => {
            setMember(m);
            setAccount(false);
            setTab("desk");
            void refresh();
            if (m.role === "buyer" && selected.length) setBrief(true);
            else select([]);
          }}
        />
      )}
      {editor && member && (
        <ArtworkEditor
          member={member}
          work={editor === "new" ? undefined : editor}
          commission={commission}
          close={() => setEditor(null)}
          done={refresh}
        />
      )}
      {brief && selected.length > 0 && (
        <BriefDialog
          works={selected}
          close={() => setBrief(false)}
          created={async () => {
            select([]);
            setTab("desk");
            await refresh();
          }}
        />
      )}
    </>
  );
}
