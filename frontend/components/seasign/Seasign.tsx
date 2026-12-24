"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { ArrowUpRight, Heart, Menu, X, ChevronDown } from "lucide-react";
import { pageHref, siteRoot, pagesEdition } from "@/lib/site";
import { empty, find, type Shelf, type Patch } from "./library";
import { Desk, Bloom, Go, useDesk } from "./common";
import { Artists, ArtistDesk, Join, Protection } from "./Artist";
import { Home, Detail, Browse, Coast, Cultures, Profiles } from "./Explore";
import { Boards, Projects, Orders, Quote } from "./Work";
import { Capture, Table } from "./Table";

const primary = [
  ["designs", "Designs"],
  ["coast", "Collections"],
  ["cultures", "Explore cultures"],
  ["artists", "For artists"],
];
const space = [
  ["projects", "Saved projects"],
  ["boards", "Moodboards"],
  ["orders", "Sample orders"],
  ["desk", "Artist desk"],
  ["photo", "Turn a photo into a pattern"],
];
function Brand() {
  return (
    <a href="#home" aria-label="SEASIGN home" className="ss-brand">
      <Bloom />
      SEASIGN
    </a>
  );
}
function Nav({ page }: { page: string }) {
  const [menu, toggle] = useState(false),
    [pop, open] = useState(false);
  const { s } = useDesk();
  const close = () => {
    toggle(false);
    open(false);
  };
  const el = useRef<HTMLElement>(null);
  useEffect(() => {
    const check = (e: Event) => {
      if (!el.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", check);
    return () => document.removeEventListener("pointerdown", check);
  }, []);
  useEffect(() => close(), [page]);
  return (
    <header
      ref={el}
      className="ss-header"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="ss-wrap ss-nav">
        <Brand />
        <nav className={menu ? "open" : ""} id="ss-nav" aria-label="Main">
          {primary.map(([k, label]) => (
            <a
              href={"#" + k}
              key={k}
              aria-current={page === k ? "page" : undefined}
            >
              {label}
            </a>
          ))}
          <div className="ss-mobile">
            {[
              ["studio", "Design studio"],
              ["makers", "Artist profiles"],
              ...space,
              ["protection", "Your rights"],
            ].map(([k, l]) => (
              <a key={k} href={"#" + k}>
                {l}
              </a>
            ))}
          </div>
        </nav>
        <div className="ss-user">
          <a href="#boards" className="ss-heart" aria-label="Moodboards">
            <Heart
              size={21}
              fill={
                s.boards.some((b) => b.items.length) ? "currentColor" : "none"
              }
              strokeWidth={1.6}
            />
          </a>
          <button
            className="ss-work"
            aria-expanded={pop}
            onClick={() => open(!pop)}
          >
            Workspace <ChevronDown size={14} />
          </button>
          {pop && (
            <div className="ss-pop">
              {space.map(([k, label]) => (
                <a key={k} href={"#" + k}>
                  {label}
                </a>
              ))}
              <a href={pageHref("/licensing")}>Artist listings ↗︎</a>
            </div>
          )}
          <a className="ss-studio-link" href="#studio">
            Open studio <ArrowUpRight size={17} />
          </a>
          <button
            className="ss-burger"
            aria-label="Menu"
            aria-controls="ss-nav"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
function Footer() {
  const { save } = useDesk();
  function clear() {
    if (
      !window.confirm(
        "Remove all sample orders, boards, profile drafts, photos and projects from this browser? This cannot be undone.",
      )
    )
      return;
    save({ ...empty(), photo: undefined });
    location.hash = "home";
  }
  return (
    <footer className="ss-footer">
      <div className="ss-wrap">
        <div className="ss-footgrid">
          <div>
            <Brand />
            <p>A textile studio for Southeast Asia.</p>
          </div>
          <div>
            <h4>Discover</h4>
            <a href="#designs">All designs</a>
            <a href="#cultures">Explore cultures</a>
            <a href="#coast">Coastal Southeast Asia</a>
            <a href={pageHref("/?archive=1#collection")}>Reference archive</a>
          </div>
          <div>
            <h4>Artists</h4>
            <a href="#makers">Example portfolios</a>
            <a href="#join">Join as an artist</a>
            <a href="#protection">Protect your work</a>
            <a href="#desk">Artist desk</a>
          </div>
          <div>
            <h4>Workspace</h4>
            <a href="#orders">Orders</a>
            <a href="#projects">My projects</a>
            <a href={pageHref("/licensing")}>
              {pagesEdition
                ? "Artist listings & sign-in"
                : "Shared artist listings"}
            </a>
            <a href={pageHref("/studio?advanced=1")}>Workshop tools</a>
            <button type="button" onClick={clear}>
              Clear practice data
            </button>
          </div>
        </div>
        <div className="ss-end">
          SEASIGN　 /　 Preview edition{" "}
          <span>
            Sample studios and prices are fictional. Campaign images and garment
            models are AI illustrations.
          </span>
        </div>
      </div>
    </footer>
  );
}
function View({ route }: { route: string }) {
  const [page, id = "", arg = "", garment = ""] = route.split("/");
  switch (page) {
    case "designs":
      return <Browse />;
    case "design": {
      const p = find(id);
      return p ? <Detail p={p} /> : <Browse />;
    }
    case "maker":
    case "makers":
      return <Profiles id={id} />;
    case "artists":
      return <Artists />;
    case "desk":
      return <ArtistDesk />;
    case "join":
      return <Join id={id} />;
    case "protection":
      return <Protection />;
    case "boards":
    case "shared":
      return <Boards shared={page === "shared" ? id : ""} />;
    case "photo":
      return <Capture />;
    case "studio":
      return <Table id={id} look={arg} garment={garment} />;
    case "projects":
      return <Projects />;
    case "quote":
      return <Quote list={id} previous={arg} />;
    case "orders":
      return <Orders id={id} />;
    case "cultures":
      return <Cultures focus={id} />;
    case "coast":
      return <Coast />;
    case "home":
    case "process":
      return <Home />;
    default:
      return (
        <section className="ss-wrap ss-section">
          <h2>This page has moved.</h2>
          <Go to="home">Back to SEASIGN</Go>
        </section>
      );
  }
}
const key = "SEASIGN:showcase:1:" + siteRoot;
export default function Seasign({ start = "home" }: { start?: string }) {
  const [route, navigate] = useState(start),
    [s, set] = useState<Shelf>(empty),
    [ready, mount] = useState(false);
  const [info, say] = useState(""),
    [error, fail] = useState("");
  const timer = useRef<number>(undefined);
  const lastRead = useRef<Shelf | null>(null);
  const notify = useCallback((msg: string) => {
    say(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => say(""), 3000);
  }, []);
  const save: Patch = useCallback(
    (update) => set((prev) => ({ ...prev, ...update })),
    [],
  );
  useEffect(() => {
    function change() {
      navigate(location.hash.slice(1) || start);
    }
    change();
    function restore() {
      try {
        const data = JSON.parse(localStorage.getItem(key) || "null");
        if (
          data?.boards?.length &&
          Array.isArray(data.orders) &&
          Array.isArray(data.drafts)
        ) {
          const snapshot = { ...empty(), ...data };
          lastRead.current = snapshot;
          set(snapshot);
        }
      } catch {
        fail("Storage is unavailable. This visit will be temporary.");
      }
    }
    const sync = (event: StorageEvent) => {
      if (event.key === key) restore();
    };
    restore();
    window.addEventListener("storage", sync);
    mount(true);
    window.addEventListener("hashchange", change);
    window.addEventListener("popstate", change);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("storage", sync);
      window.removeEventListener("hashchange", change);
      window.removeEventListener("popstate", change);
    };
  }, [start]);
  useEffect(() => {
    if (!ready || lastRead.current === s) return;
    try {
      localStorage.setItem(key, JSON.stringify(s));
      lastRead.current = s;
      fail("");
    } catch {
      fail(
        "Your browser could not save the latest changes. Remove a large reference or allow storage and try again.",
      );
    }
  }, [s, ready]);
  const page = route.split("/")[0];
  useEffect(() => {
    document.title =
      "SEASIGN · " +
      ([
        ...primary,
        ...space,
        ["home", "Textiles of Southeast Asia"],
        ["coast", "Coastal Southeast Asia"],
      ].find(([k]) => k === page)?.[1] ||
        page.slice(0, 1).toUpperCase() + page.slice(1));
    if (page === "process") {
      document.getElementById("process")?.scrollIntoView();
      return;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    document.getElementById("ss-page")?.focus({ preventScroll: true });
  }, [route, page]);
  return (
    <Desk.Provider value={{ s, save, notify }}>
      <div className="ss">
        <Nav page={page} />
        {error && (
          <p role="alert" className="ss-alert">
            {error}
          </p>
        )}
        <main id="ss-page" tabIndex={-1}>
          {ready || route === "home" ? (
            <View key={route} route={route} />
          ) : (
            <div className="ss-loading">Opening studio…</div>
          )}
        </main>
        <Footer />
        {info && (
          <div className="ss-toast" role="status">
            {info}
          </div>
        )}
      </div>
    </Desk.Provider>
  );
}
