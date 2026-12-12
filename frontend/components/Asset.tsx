"use client";
import {
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type ImgHTMLAttributes,
} from "react";
import { pagesEdition, publicAsset } from "@/lib/site";
import { errorText } from "@/lib/api";

export function useAsset(path: string) {
  const local = pagesEdition && path.startsWith("/api/");
  const [ready, setReady] = useState({ path: "", url: "" });
  useEffect(() => {
    if (!local) return;
    let active = true,
      url = "";
    import("../pages-site/client")
      .then((c) => c.localRequest(path))
      .then(async (r) => {
        if (!r.ok) throw Error("Asset unavailable.");
        return r.blob();
      })
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setReady({ path, url });
      })
      .catch(() => {
        if (active) setReady({ path, url: "" });
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [local, path]);
  return local ? (ready.path === path ? ready.url : "") : publicAsset(path);
}

export function AssetImage({
  src = "",
  ...props
}: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src?: string }) {
  const url = useAsset(src);
  return <img {...props} src={url || undefined} />;
}

export function AssetLink({
  href = "",
  download,
  children,
  onExport,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { onExport?: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!pagesEdition || !href.startsWith("/api/"))
    return (
      <a
        {...props}
        href={href}
        download={download}
        onClick={(e) => {
          props.onClick?.(e);
          if (!e.defaultPrevented) onExport?.();
        }}
      >
        {children}
      </a>
    );
  return (
    <>
      <button
        type="button"
        className={props.className}
        aria-label={props["aria-label"]}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const { localRequest } = await import("../pages-site/client");
            const response = await localRequest(href);
            if (!response.ok)
              throw Error("This file is unavailable for the current account.");
            const url = URL.createObjectURL(await response.blob()),
              a = document.createElement("a");
            a.href = url;
            a.download =
              typeof download === "string" && download
                ? download
                : response.headers
                    .get("content-disposition")
                    ?.match(/filename="?([^";]+)/i)?.[1] ||
                  (href.endsWith("/bundle")
                    ? "BatikFoundation-repeat.zip"
                    : href.split("/").pop() || "artwork");
            document.body.append(a);
            a.click();
            onExport?.();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
          } catch (e) {
            setError(errorText(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {children}
      </button>
      {error && <small role="alert">{error}</small>}
    </>
  );
}
