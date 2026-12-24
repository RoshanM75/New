"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Copy,
  FolderInput,
  Heart,
  Pencil,
  Plus,
  Trash2,
  X,
  Clock3,
} from "lucide-react";
import {
  api,
  imageOf,
  seeds,
  initialPlan,
  methodNames,
  errorText,
  type Specimen,
  type HistoryItem,
} from "@/lib/api";
import {
  change,
  toggleId,
  useAtelier,
  dateLabel,
  saveProject,
  newProject,
  uid,
  type Project,
} from "@/lib/atelier";
import { pagesEdition } from "@/lib/site";
import Header, { Mark } from "./Header";
import { AssetImage } from "./Asset";
import { Favourite, Featured, StorageNotice } from "./Collections";
import Dialog from "./Dialog";

const sections = {
  projects: "Projects",
  favourites: "Favourites",
  palettes: "Colour palettes",
  inspiration: "Inspiration",
  recent: "Recently viewed",
  exports: "Exports",
};
function Empty({
  title,
  children,
  studio = false,
}: {
  title: string;
  children: ReactNode;
  studio?: boolean;
}) {
  return (
    <div className="atelier-empty woven">
      <Mark size={54} />
      <div>
        <h3>{title}</h3>
        <p>{children}</p>
      </div>
      <Link
        className="button outline"
        href={studio ? "/studio?new=1" : "/?archive=1#collection"}
      >
        {studio ? "Start designing" : "Browse archive"}{" "}
        <ArrowUpRight size={16} />
      </Link>
    </div>
  );
}

function ProjectCard({
  project: p,
  legacy = false,
}: {
  project: Project;
  legacy?: boolean;
}) {
  const [action, setAction] = useState(""),
    [value, setValue] = useState("");
  const proof = p.versions[0].proof;
  const href = legacy ? "/studio?proof=" + proof.id : "/studio?project=" + p.id;
  function update(fields: Partial<Project>) {
    return saveProject({ ...p, ...fields, updated: new Date().toISOString() });
  }
  return (
    <article className="project-card">
      <div className="project-photo">
        <Link href={href} aria-label={"Continue " + p.name}>
          <AssetImage src={proof.repeat_url} alt={p.name + " repeat"} />
        </Link>
        <button
          className="favourite"
          aria-label={"Favourite " + p.name}
          aria-pressed={p.favourite}
          onClick={() => update({ favourite: !p.favourite })}
        >
          <Heart fill={p.favourite ? "currentColor" : "none"} size={17} />
        </button>
      </div>
      <div className="project-media">
        <span className="mono">{dateLabel(p.updated)}</span>
        <span
          className={"badge " + (proof.decision === "review" ? "warn" : "pass")}
        >
          {proof.decision === "review" ? "Needs review" : "Ready to sample"}
        </span>
      </div>
      <h3>{p.name}</h3>
      <p>{proof.source_names.join(" × ")}</p>
      <p>
        {methodNames[proof.constraints.method]} ·{" "}
        {proof.constraints.motif_scale_mm} mm{p.folder && " · " + p.folder}
      </p>
      <div className="project-actions">
        <Link href={href} className="textlink">
          Continue editing <ArrowUpRight size={15} />
        </Link>
        {(["Rename", "Duplicate", "Move to folder"] as const).map(
          (label, i) => {
            const Icon = [Pencil, Copy, FolderInput][i];
            return (
              <button
                className="iconbtn"
                key={label}
                title={label}
                aria-label={label + " " + p.name}
                onClick={() => {
                  setAction(label);
                  setValue(
                    i === 2 ? p.folder : i === 1 ? p.name + " copy" : p.name,
                  );
                }}
              >
                <Icon size={15} />
              </button>
            );
          },
        )}
      </div>
      {action && (
        <Dialog title={action} onClose={() => setAction("")}>
          <form
            className="atelier-form"
            onSubmit={(e) => {
              e.preventDefault();
              const move = action === "Move to folder";
              if (!move && !value.trim()) return;
              if (action === "Duplicate" && legacy && !saveProject(p)) return;
              if (
                update(
                  move
                    ? { folder: value.trim() }
                    : {
                        name: value.trim(),
                        ...(action === "Duplicate"
                          ? { id: uid(), favourite: false }
                          : {}),
                      },
                )
              )
                setAction("");
            }}
          >
            <label>
              {action === "Move to folder" ? "Folder name" : "Project name"}
              <input
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                maxLength={100}
                required={action !== "Move to folder"}
              />
            </label>
            {action === "Move to folder" && (
              <p className="small muted">
                Use an existing folder name or create one. Leave blank to move
                out of a folder.
              </p>
            )}
            <button className="button dark">Save</button>
          </form>
        </Dialog>
      )}
    </article>
  );
}

function Motifs({
  ids,
  items,
  board,
}: {
  ids: string[];
  items: Specimen[];
  board?: string;
}) {
  const favourites = useAtelier().favourites;
  return (
    <div className="motif-shelf">
      {ids.map((id) => {
        const s = items.find((x) => x.id === id);
        return s ? (
          <article key={s.id} className="archive-card">
            <Link href={"/?specimen=" + encodeURIComponent(id) + "#collection"}>
              <AssetImage alt="" src={imageOf(s)} />
              <small className="accession">{s.accession}</small>
              <h3>{s.name}</h3>
              <p>{s.region}</p>
            </Link>
            {board ? (
              <button
                className="favourite"
                aria-label={"Remove " + s.name + " from collection"}
                onClick={() =>
                  change((a) => ({
                    boards: a.boards.map((b) =>
                      b.id === board
                        ? { ...b, ids: b.ids.filter((i) => i !== id) }
                        : b,
                    ),
                  }))
                }
              >
                <X size={16} />
              </button>
            ) : (
              <Favourite
                id={id}
                name={s.name}
                active={favourites.includes(id)}
              />
            )}
          </article>
        ) : (
          <p key={id}>Specimen unavailable on this device.</p>
        );
      })}
    </div>
  );
}

function isStarter(row: HistoryItem) {
  const p = row.constraints;
  return (
    row.reference ||
    (p.swatch_ids.join() === initialPlan.swatch_ids.join() &&
      p.method === initialPlan.method &&
      p.max_dye_baths === initialPlan.max_dye_baths &&
      p.motif_scale_mm === initialPlan.motif_scale_mm &&
      p.seed === initialPlan.seed &&
      !p.rotation &&
      [1, initialPlan.density].includes(p.density ?? 1) &&
      (p.layout ?? "straight") === "straight" &&
      !p.colours?.length &&
      !p.recolour_of)
  );
}
export default function Dashboard() {
  const store = useAtelier();
  const [tab, setTab] = useState("projects"),
    [folder, setFolder] = useState(""),
    [items, setItems] = useState(seeds),
    [rows, setRows] = useState<HistoryItem[] | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    const q =
      new URLSearchParams(window.location.search).get("tab") || "projects";
    if (Object.hasOwn(sections, q)) setTab(q);
    let active = true;
    const fail = (e: unknown) => {
      if (active) setError(errorText(e));
    };
    api<Specimen[]>("/api/swatches")
      .then((v) => {
        if (active) setItems(v);
      })
      .catch(fail);
    api<HistoryItem[]>("/api/generations")
      .then((v) => {
        if (active) setRows(v.filter((r) => !isStarter(r)));
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, []);
  const projects = [...store.projects].sort((a, b) =>
    b.updated.localeCompare(a.updated),
  );
  const linked = new Set(
    projects.flatMap((p) => p.versions.map((v) => v.proof.id)),
  );
  const history = (rows || []).filter((r) => !linked.has(r.id));
  const folders = Array.from(new Set(projects.map((p) => p.folder)))
    .filter(Boolean)
    .sort();
  const activeFolder = folders.includes(folder) ? folder : "";
  const filtered = projects.filter(
    (p) => !activeFolder || p.folder === activeFolder,
  );
  const fav = projects.filter((p) => p.favourite);
  const cards = (ps: Project[]) => (
    <div className="project-shelf">
      {ps.map((p) => (
        <ProjectCard project={p} key={p.id} />
      ))}
    </div>
  );
  return (
    <>
      <Header section="dashboard" />
      <main className="page-width dashboard">
        <section className="atelier-welcome woven">
          <div>
            <div className="eyebrow">
              <Mark size={21} />
              Personal workspace
            </div>
            <h1>
              My <em>atelier</em>
            </h1>
            <p>
              A space for your textile studies, collected motifs and colourways.
            </p>
            <div className="opening-actions">
              <Link className="button dark" href="/studio?new=1">
                <Plus size={17} />
                New project
              </Link>
              <Link className="textlink" href="/?archive=1#collection">
                Explore archive <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
          <Link
            className="welcome-plate"
            href="/?specimen=kawung-beton#collection"
          >
            <AssetImage src="/plate-kawung.webp" alt="Kawung Beton study" />
            <span>
              BF.002 &nbsp; / &nbsp; Kawung Beton study{" "}
              <ArrowUpRight size={16} />
            </span>
          </Link>
        </section>
        <div className="dash-tabs" aria-label="Atelier sections">
          {Object.entries(sections).map(([id, label]) => (
            <button
              key={id}
              aria-pressed={tab === id}
              onClick={() => {
                setTab(id);
                const url = new URL(window.location.href);
                url.searchParams.set("tab", id);
                window.history.replaceState(window.history.state, "", url);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="storage-note">
          <Clock3 size={14} />{" "}
          {pagesEdition
            ? "Projects and files live in this browser. Export important work before clearing site data."
            : "Project names and collections stay in this browser. Proofs live on the connected studio server."}
        </div>
        {store.error && <StorageNotice />}
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        <section className="dash-section" key={tab}>
          {tab === "projects" && (
            <>
              <div className="dash-heading">
                <h2>Continue designing</h2>
                {!!folders.length && (
                  <select
                    value={activeFolder}
                    aria-label="Project folder"
                    onChange={(e) => setFolder(e.target.value)}
                  >
                    <option value="">All folders</option>
                    {folders.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                )}
              </div>
              {cards(filtered)}
              {!projects.length && rows === null && !error && (
                <div className="project-shelf" aria-label="Loading projects">
                  {[0, 1, 2].map((n) => (
                    <div className="skeleton" key={n} />
                  ))}
                </div>
              )}
              {!projects.length && rows && !history.length && (
                <Empty title="Your first repeat starts here" studio>
                  Choose a swatch and generate a repeat or save a version to
                  keep it in your atelier.
                </Empty>
              )}
              {!activeFolder && !!history.length && (
                <>
                  {!!projects.length && (
                    <h3 className="subhead">Earlier proofs</h3>
                  )}
                  <div className="project-shelf">
                    {history.map((r) => (
                      <ProjectCard project={newProject(r)} legacy key={r.id} />
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {tab === "favourites" && (
            <>
              <h2>Favourites</h2>
              {cards(fav)}
              {!!store.favourites.length && (
                <Motifs ids={store.favourites} items={items} />
              )}
              {!fav.length && !store.favourites.length && (
                <Empty title="Keep favourite studies close">
                  Use the heart on a specimen or project to see it here.
                </Empty>
              )}
            </>
          )}
          {tab === "recent" && (
            <>
              <h2>Recently viewed</h2>
              {store.recent.length ? (
                <Motifs items={items} ids={store.recent} />
              ) : (
                <Empty title="Retrace your research">
                  Specimens you open in the archive will appear here.
                </Empty>
              )}
            </>
          )}
          {tab === "inspiration" && (
            <>
              <h2>Inspiration collections</h2>
              {store.boards.map((b) => (
                <div key={b.id}>
                  <h3 className="subhead">
                    {b.name}{" "}
                    <Link className="textlink" href="/?archive=1#collection">
                      <Plus size={14} />
                      Add from archive
                    </Link>
                  </h3>
                  <Motifs ids={b.ids} items={items} board={b.id} />
                </div>
              ))}
              {!store.boards.length && (
                <Empty title="Collect references for a brief">
                  Open a specimen and choose “Save to collection” to start your
                  first board.
                </Empty>
              )}
            </>
          )}
          {tab === "palettes" && (
            <>
              <h2>Saved colour palettes</h2>
              {store.palettes.length ? (
                <div className="project-shelf">
                  {store.palettes.map((p) => (
                    <article key={p.id} className="palette-card">
                      <div>
                        {p.colours.map((c, i) => (
                          <span key={i}>
                            <i style={{ background: c }} />
                            {c}
                          </span>
                        ))}
                      </div>
                      <h3>{p.name}</h3>
                      <div className="project-actions">
                        <Link
                          className="textlink"
                          href={"/studio?palette=" + p.id}
                        >
                          Try in studio <ArrowUpRight size={16} />
                        </Link>
                        <button
                          className="iconbtn"
                          aria-label={"Remove palette " + p.name}
                          onClick={() =>
                            change((a) => ({
                              palettes: a.palettes.filter((x) => x.id !== p.id),
                            }))
                          }
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <Empty title="Find a starting colour">
                  Save a specimen palette or create your own in the studio.
                </Empty>
              )}
            </>
          )}
          {tab === "exports" && (
            <>
              <h2>Export history</h2>
              {store.exports.length ? (
                <>
                  <p>Downloads requested on this browser</p>
                  {store.exports.map((x, i) => (
                    <Link
                      href={"/studio?proof=" + x.proof}
                      className="export-row"
                      key={i}
                    >
                      <span>{x.name}</span>
                      <span>{x.kind}</span>
                      <span>{new Date(x.at).toLocaleString()}</span>
                      <ArrowUpRight size={16} />
                    </Link>
                  ))}
                </>
              ) : (
                <Empty title="Take a proof with you" studio>
                  Bundle and presentation downloads from this studio will appear
                  here.
                </Empty>
              )}
            </>
          )}
        </section>
        <Featured />
      </main>
    </>
  );
}
