import { unzipSync } from "fflate";
import { siteRoot } from "@/lib/site";
import type { Plan } from "@/lib/api";

declare const __BATIK_RELEASE__: {
  id: string;
  constraints: Plan;
  catalogue: unknown[];
  engineHash: string;
  proofHash: string;
  svgHash: string;
  runtimeFile: string;
};
const release = __BATIK_RELEASE__;
const prefix = "BatikFoundation:" + siteRoot;
let worker: Worker | undefined;
let files: Promise<ReturnType<typeof unzipSync>> | undefined;
export let phase = "";
function announce(value: string) {
  phase = value;
  window.dispatchEvent(new Event("batik-engine-progress"));
}
function json(data: unknown) {
  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  });
}
function referenceFiles() {
  if (!files)
    files = fetch(siteRoot + "site/reference.zip?v=" + release.proofHash)
      .then(async (r) => {
        if (!r.ok) throw Error("The archive proof could not be opened.");
        return unzipSync(new Uint8Array(await r.arrayBuffer()));
      })
      .catch((e) => {
        files = undefined;
        throw e;
      });
  return files;
}
function isReference(p: Plan) {
  const d = release.constraints;
  return (
    p.swatch_ids?.length === 1 &&
    p.swatch_ids[0] === d.swatch_ids[0] &&
    p.method === d.method &&
    p.max_dye_baths === d.max_dye_baths &&
    p.motif_scale_mm === d.motif_scale_mm &&
    p.seed === d.seed &&
    !p.rotation &&
    (p.density ?? 1) === (d.density ?? 1) &&
    (p.layout ?? "straight") === "straight" &&
    !p.colours?.length &&
    !p.recolour_of
  );
}
async function proofResource(name: string) {
  const file = (await referenceFiles())[name];
  if (!file) return new Response(null, { status: 404 });
  const type = name.endsWith(".png")
    ? "image/png"
    : name.endsWith(".svg")
      ? "image/svg+xml"
      : "application/json";
  return new Response(Uint8Array.from(file).buffer, {
    headers: { "Content-Type": type },
  });
}

const pending = new Set<(e: Error) => void>();
async function run(path: string, options: RequestInit, session: string) {
  if (!worker) {
    worker = new Worker(siteRoot + "site/" + release.runtimeFile);
    worker.onmessage = (e) => {
      if (typeof e.data.phase === "string") announce(e.data.phase);
    };
    worker.onerror = () => {
      worker?.terminate();
      worker = undefined;
      announce("");
      for (const reject of pending)
        reject(Error("The browser worker stopped. Retry the operation."));
      pending.clear();
    };
  }
  const request = new Request(new URL(path, "https://local.batik"), options);
  const bytes = await request.arrayBuffer();
  const channel = new MessageChannel();
  return new Promise<Response>((resolve, reject) => {
    pending.add(reject);
    channel.port1.onmessage = (e) => {
      channel.port1.close();
      pending.delete(reject);
      const r = e.data;
      if (r.error) {
        reject(Error(r.error));
        return;
      }
      const cookie = r.cookie?.match(/^batik_member=([^;]*)/);
      if (cookie)
        sessionStorage.setItem(
          prefix + ":session",
          cookie[1].replaceAll('"', ""),
        );
      const headers = new Headers({
        "Content-Type": r.type || "application/octet-stream",
      });
      if (r.disposition) headers.set("Content-Disposition", r.disposition);
      resolve(new Response(r.body, { status: r.status, headers }));
    };
    worker!.postMessage(
      {
        port: channel.port2,
        config: {
          root: siteRoot,
          engineHash: release.engineHash,
          svgHash: release.svgHash,
        },
        method: request.method,
        path,
        bytes,
        contentType: request.headers.get("content-type") || "",
        session,
      },
      [channel.port2, bytes],
    );
  });
}

export async function localRequest(path: string, options: RequestInit = {}) {
  if (!path.startsWith("/api/")) throw Error("Unknown local operation.");
  const method = options.method?.toUpperCase() || "GET";
  const base = "/api/generations/" + release.id;
  if (
    method === "POST" &&
    path === "/api/generations" &&
    typeof options.body === "string" &&
    isReference(JSON.parse(options.body))
  )
    return proofResource("manufacturing.json");
  if (method === "GET") {
    if (path === base) return proofResource("manufacturing.json");
    if (path.startsWith(base + "/assets/"))
      return proofResource(path.slice((base + "/assets/").length));
    if (path === base + "/bundle")
      return fetch(siteRoot + "site/reference.zip?v=" + release.proofHash);
    if (path === "/api/swatches" && !localStorage.getItem(prefix + ":swatches"))
      return json(release.catalogue);
    if (
      path === "/api/market/session" &&
      !sessionStorage.getItem(prefix + ":session")
    )
      return json({ member: null });
    if (
      path === "/api/market/catalogue" &&
      !localStorage.getItem(prefix + ":market")
    )
      return json({ works: [], commission_bps: 1500 });
    if (path === "/api/generations" && !localStorage.getItem(prefix + ":runs"))
      return json([
        {
          ...(await (await proofResource("manufacturing.json")).json()),
          reference: true,
        },
      ]);
  }
  const response = await run(
    path,
    options,
    sessionStorage.getItem(prefix + ":session") || "",
  );
  if (response.ok && method !== "GET") {
    if (path === "/api/swatches")
      localStorage.setItem(prefix + ":swatches", "1");
    if (path === "/api/generations")
      localStorage.setItem(prefix + ":runs", "1");
    if (path.startsWith("/api/market/"))
      localStorage.setItem(prefix + ":market", "1");
  }
  if (response.ok && method === "GET" && path === "/api/generations") {
    const history = await response.json();
    if (!history.some((row: { id: string }) => row.id === release.id))
      history.push({
        ...(await (await proofResource("manufacturing.json")).json()),
        reference: true,
      });
    return json(history);
  }
  return response;
}
