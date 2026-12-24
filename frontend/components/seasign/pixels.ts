import { image, type Edit, type Piece, garments } from "./library";
export const side = 640;
export function surface(w = side, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("Canvas unavailable");
  return ctx;
}
export async function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (v: number[]) =>
  "#" + v.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
function nearest(p: number[][], r: number, g: number, b: number) {
  let best = Infinity,
    idx = 0;
  for (let i = 0; i < p.length; i++) {
    const c = p[i],
      d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
    if (d < best) {
      idx = i;
      best = d;
    }
  }
  return idx;
}
export function colours(pixels: Uint8ClampedArray, count: number) {
  const samples: number[][] = [];
  for (let i = 0; i < pixels.length; i += 4 * 17)
    samples.push([pixels[i], pixels[i + 1], pixels[i + 2]]);
  samples.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
  let centres = Array.from(
    { length: count },
    (_, i) => samples[Math.floor(((i + 0.5) * samples.length) / count)],
  );
  for (let step = 0; step < 9; step++) {
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (const [r, g, b] of samples) {
      const row = sums[nearest(centres, r, g, b)];
      row[0] += r;
      row[1] += g;
      row[2] += b;
      row[3]++;
    }
    centres = sums.map(([r, g, b, n], i) =>
      n ? [r / n, g / n, b / n] : centres[i],
    );
  }
  return [...new Set(centres.map(hex))];
}
export type Point = { x: number; y: number };
export function cropGuess(img: HTMLImageElement) {
  const c = surface(200);
  c.drawImage(img, 0, 0, 200, 200);
  const a = c.getImageData(0, 0, 200, 200).data;
  let left = 200,
    top = 200,
    right = 0,
    bottom = 0;
  for (let n = 0; n < 40000; n++) {
    const i = n * 4,
      x = n % 200,
      y = Math.floor(n / 200);
    if (
      Math.abs(a[i] - a[0]) +
        Math.abs(a[i + 1] - a[1]) +
        Math.abs(a[i + 2] - a[2]) >
      95
    ) {
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + 1);
      bottom = Math.max(bottom, y + 1);
    }
  }
  if (right - left < 35 || bottom - top < 35) {
    left = top = 0;
    right = bottom = 200;
  }
  return [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ].map(([x, y]) => ({ x: x / 200, y: y / 200 }));
}
// Projective map from the unit square into four selected corners on the photo.
export function square(img: HTMLImageElement, points: Point[], clean: boolean) {
  const [a, b, c, d] = points;
  for (let i = 0; i < 4; i++) {
    const p = points[i],
      q = points[(i + 1) % 4],
      r = points[(i + 2) % 4];
    if ((q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x) < 0.006)
      throw Error("Keep the four handles in order and farther apart.");
  }
  const u = b.x - c.x,
    v = d.x - c.x,
    w = a.x - b.x + c.x - d.x;
  const l = b.y - c.y,
    m = d.y - c.y,
    n = a.y - b.y + c.y - d.y,
    det = u * m - v * l;
  const g = (w * m - v * n) / det,
    h = (u * n - w * l) / det;
  const ctx = surface(img.naturalWidth, img.naturalHeight);
  ctx.drawImage(img, 0, 0);
  const src = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
  const dst = surface(),
    out = dst.createImageData(side, side);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const s = (x + 0.5) / side,
        t = (y + 0.5) / side,
        k = g * s + h * t + 1;
      const px =
        ((b.x - a.x + g * b.x) * s + (d.x - a.x + h * d.x) * t + a.x) / k;
      const py =
        ((b.y - a.y + g * b.y) * s + (d.y - a.y + h * d.y) * t + a.y) / k;
      const i =
          4 *
          (Math.min(ctx.canvas.height - 1, Math.floor(py * ctx.canvas.height)) *
            ctx.canvas.width +
            Math.min(ctx.canvas.width - 1, Math.floor(px * ctx.canvas.width))),
        j = 4 * (x + y * side);
      for (let z = 0; z < 3; z++) out.data[j + z] = src[i + z];
      out.data[j + 3] = 255;
    }
  if (clean) {
    // Only remove pale background connected to the outside. Keep internal highlights.
    const mask = new Uint8Array(side * side);
    for (let n = 0; n < mask.length; n++) {
      const j = n * 4;
      mask[n] =
        Math.min(out.data[j], out.data[j + 1], out.data[j + 2]) > 209 ? 1 : 0;
    }
    const clear = (i: number) => {
      if (mask[i] === 1)
        flood(mask, i, 1, (n) => {
          mask[n] = 0;
          out.data.fill(255, 4 * n, 4 * n + 3);
          out.data[n * 4 + 3] = 0;
        });
    };
    for (let i = 0; i < side; i++) {
      clear(i);
      clear(side * (side - 1) + i);
      clear(side * i);
      clear(side * i + side - 1);
    }
  }
  dst.putImageData(out, 0, 0);
  return dst.canvas;
}
function flood(
  labels: Uint8Array,
  start: number,
  label: number,
  visit: (n: number) => void,
) {
  const q = [start],
    seen = new Uint8Array(labels.length);
  seen[start] = 1;
  for (let i = 0; i < q.length; i++) {
    const n = q[i];
    visit(n);
    for (const j of [
      n - side,
      n + side,
      n % side ? n - 1 : -1,
      (n + 1) % side ? n + 1 : -1,
    ]) {
      if (!seen[j] && labels[j] === label) {
        seen[j] = 1;
        q.push(j);
      }
    }
  }
}
export async function planes(p: Piece) {
  const img = await loadImage(p.src),
    ctx = surface();
  ctx.drawImage(img, 0, 0, side, side);
  const raw = ctx.getImageData(0, 0, side, side),
    labels = new Uint8Array(side * side),
    inks = p.colours.map(rgb);
  for (let i = 0; i < labels.length; i++) {
    const j = i * 4;
    labels[i] =
      raw.data[j + 3] === 0
        ? 255
        : nearest(inks, raw.data[j], raw.data[j + 1], raw.data[j + 2]);
  }
  return { raw, labels, inks, px: img.naturalWidth };
}
export type Planes = Awaited<ReturnType<typeof planes>>;
export function paint(base: Planes, e: Edit) {
  const { raw, labels, inks } = base,
    ctx = surface(),
    next = e.inks.map(rgb);
  const result = new ImageData(new Uint8ClampedArray(raw.data), side, side);
  const data = result.data;
  for (let i = 0; i < labels.length; i++) {
    const layer = labels[i];
    if (layer === 255) continue;
    for (let j = 0; j < 3; j++)
      data[i * 4 + j] += next[layer][j] - inks[layer][j];
  }
  if (e.pick) {
    const start = e.pick.y * side + e.pick.x,
      label = labels[start],
      ink = rgb(e.pick.ink);
    if (label !== 255) flood(labels, start, label, (n) => data.set(ink, 4 * n));
  }
  // Mark weak transitions on a separate plane so they cannot leak into saved art.
  const alert = surface(),
    weakPixels = alert.createImageData(side, side);
  let atRisk = 0,
    edges = 0;
  function inspect(i: number, other: number) {
    if (
      labels[i] === labels[other] ||
      labels[i] === 255 ||
      labels[other] === 255
    )
      return;
    edges++;
    const j = i * 4,
      k = other * 4;
    if (
      Math.abs(data[j] - data[k]) +
        Math.abs(data[j + 1] - data[k + 1]) +
        Math.abs(data[j + 2] - data[k + 2]) <
      48
    ) {
      atRisk++;
      weakPixels.data.set([255, 0, 107, 255], j);
      weakPixels.data.set([255, 0, 107, 255], k);
    }
  }
  for (let i = 1; i < labels.length; i++) {
    if (i % side) inspect(i, i - 1);
    if (i >= side) inspect(i, i - side);
  }
  alert.putImageData(weakPixels, 0, 0);
  const overlay = surface();
  overlay.translate(side / 2, side / 2);
  overlay.rotate((e.turn * Math.PI) / 2);
  overlay.drawImage(alert.canvas, -side / 2, -side / 2);
  ctx.putImageData(result, 0, 0);
  const rotated = surface();
  rotated.translate(side / 2, side / 2);
  rotated.rotate((e.turn * Math.PI) / 2);
  rotated.drawImage(ctx.canvas, -side / 2, -side / 2);
  return {
    canvas: rotated.canvas,
    overlay: overlay.canvas,
    weak: edges ? Math.round((100 * atRisk) / edges) : 0,
  };
}
// Project a measured repeat over a greyscale clothing template. Template
// luminance displaces the print across folds as well as shading the fabric.
export async function dress(
  canvas: HTMLCanvasElement,
  texture: HTMLCanvasElement,
  e: Edit,
) {
  const img = await loadImage(image("wardrobe"));
  const col = garments.indexOf(e.garment),
    src = [20, 417, 825, 1200, 1588][col];
  const w = [390, 395, 377, 390, 390][col],
    ctx = surface(600);
  ctx.drawImage(img, src, e.back ? 393 : 0, w, 392, 0, 0, 600, 600);
  const garment = ctx.getImageData(0, 0, 600, 600),
    data = garment.data;
  const tex = texture.getContext("2d")!.getImageData(0, 0, side, side).data;
  const span = [800, 660, 810, 1370, 1180][col],
    period = (600 * e.mm) / span;
  for (let i = 0; i < 360000; i++) {
    const n = i * 4,
      x = i % 600,
      y = Math.floor(i / 600),
      v = data[n + 1] / 215;
    if (v < 0.18) {
      data[n + 3] = 0;
      continue;
    }
    const u =
      (x +
        (e.x * period) / 100 +
        16 * (v - 1) +
        3 * Math.sin(y / 60 + x / 100)) /
      period;
    const t =
      (y + (e.y * period) / 100 + 5 * Math.cos(x / 59) + 6 * (v - 1)) / period;
    const fx = u - Math.floor(u),
      fy = t - Math.floor(t);
    const tx = e.flip && Math.floor(u) % 2 !== 0 ? 1 - fx : fx;
    const j =
      (Math.floor(fy * side) * side +
        Math.min(side - 1, Math.floor(tx * side))) *
      4;
    for (let z = 0; z < 3; z++)
      data[n + z] =
        (tex[j + 3] === 0 ? 247 : tex[j + z]) * v ** 1.65 +
        Math.max(0, v - 0.94) * 75;
    data[n + 3] = Math.min(1, (v - 0.18) * 3.7) * 255;
  }
  canvas.width = canvas.height = 600;
  canvas.getContext("2d")!.putImageData(garment, 0, 0);
}
