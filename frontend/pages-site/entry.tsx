import Seasign from "@/components/seasign/Seasign";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import Archive from "@/components/Archive";
import Dashboard from "@/components/Dashboard";
import StudioEntry from "@/components/StudioEntry";
import Showcase from "@/components/market/Showcase";
import OrderPage from "@/components/market/OrderPage";
import Licensing from "@/components/market/Licensing";
import ApprovalSheet from "@/components/market/ApprovalSheet";
import { siteRoot } from "@/lib/site";
import { phase } from "./client";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-800.css";
import "@/app/globals.css";
import "@/components/market/licensing.css";
import "@/app/atelier.css";
import "@/app/studio.css";
import "@/app/collection.css";
import "@/components/seasign/seasign.css";

function App() {
  const [location, setLocation] = useState(window.location.href);
  const [progress, setProgress] = useState(phase);
  useEffect(() => {
    const route = () => setLocation(window.location.href);
    const update = () => setProgress(phase);
    window.addEventListener("popstate", route);
    window.addEventListener("batik-engine-progress", update);
    return () => {
      window.removeEventListener("popstate", route);
      window.removeEventListener("batik-engine-progress", update);
    };
  }, []);
  const url = new URL(location),
    route = url.pathname
      .slice(new URL(siteRoot).pathname.length)
      .replace(/(^\/|\/$)/g, "");
  const title =
    route === "dashboard"
      ? "My atelier"
      : route === "studio"
        ? "Textile studio"
        : route === "licensing"
          ? "Artist collections"
          : route === "licensing/review"
            ? "Buyer approval sheet"
            : "The motif archive";
  useEffect(() => {
    if (
      (!route && !url.searchParams.has("archive")) ||
      (route === "studio" && !url.search)
    )
      return;
    document.title = title + " · SEASIGN";
    if (url.hash) {
      const id = decodeURIComponent(url.hash.slice(1));
      requestAnimationFrame(() =>
        document.getElementById(id)?.scrollIntoView(),
      );
    } else window.scrollTo(0, 0);
  }, [location, title]);
  let view;
  const kind = url.searchParams.get("kind") || "",
    id = url.searchParams.get("id") || "";
  if (route === "studio")
    view = url.search ? (
      <StudioEntry key={url.search} />
    ) : (
      <Seasign start="studio" />
    );
  else if (
    route === "licensing" &&
    kind === "orders" &&
    /^[a-f0-9]{32}$/.test(id)
  )
    view = <OrderPage key={url.search} id={id} />;
  else if (route === "licensing" && kind && id)
    view = <Showcase key={url.search} id={id} kind={kind} />;
  else if (route === "licensing") view = <Licensing key={url.search} />;
  else if (route === "licensing/review")
    view = <ApprovalSheet code={url.searchParams.get("code") || ""} />;
  else if (route === "dashboard") view = <Dashboard key={url.search} />;
  else
    view = url.searchParams.has("archive") ? (
      <Archive key={url.search} />
    ) : (
      <Seasign />
    );
  return (
    <>
      {view}
      {progress && (
        <div role="status" className="pages-engine-status">
          {progress}
        </div>
      )}
    </>
  );
}
const host = document.getElementById("app");
if (host) createRoot(host).render(<App />);
