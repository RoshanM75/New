export const pagesEdition = process.env.NEXT_PUBLIC_BATIK_PAGES === "1";

export const siteRoot =
  pagesEdition && typeof document !== "undefined"
    ? new URL(
        document.querySelector<HTMLMetaElement>('meta[name="batik-root"]')
          ?.content || "./",
        document.baseURI,
      ).href
    : "";

export function publicAsset(path: string) {
  if (!pagesEdition || !path.startsWith("/")) return path;
  if (path.startsWith("/specimens/"))
    path = "/backend/assets/swatches/" + path.slice(11);
  if (path.startsWith("/seasign/")) path = "/frontend/public" + path;
  if (path === "/plate-kawung.webp" || path === "/atelier-botanical.webp")
    path = "/frontend/public" + path;
  return new URL(path.slice(1), siteRoot).href;
}

export const sharedMarket = pagesEdition
  ? (process.env.NEXT_PUBLIC_BATIK_MARKET_URL || "").replace(/\/$/, "")
  : "";

export function pageHref(path: string) {
  if (!pagesEdition || !path.startsWith("/")) return path;
  // Private practice orders and proof codes must stay inside the Pages preview.
  if (
    sharedMarket &&
    path === "/licensing" &&
    !window.location.pathname.startsWith(
      new URL("licensing/", siteRoot).pathname,
    )
  )
    return sharedMarket + path;
  const item = path.match(
    /^\/licensing\/(designs|collections|artists|stories|orders)\/([a-z0-9_-]+)(#.*)?$/,
  );
  if (item)
    return publicAsset(
      "/licensing/?kind=" + item[1] + "&id=" + item[2] + (item[3] || ""),
    );
  const review = path.match(/^\/licensing\/review\/([^/?#]+)$/);
  if (review)
    return publicAsset(
      "/licensing/review/?code=" + encodeURIComponent(review[1]),
    );
  const url = new URL(path.slice(1), siteRoot);
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.href;
}
