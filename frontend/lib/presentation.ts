import type { Run } from "./api";

// Bake the exact proof into a copy of the displayed SVG. The artwork and
// millimetre mapping in the live draft are untouched by presentation export.
export async function exportPresentation(
  svg: SVGSVGElement,
  run: Run,
  title: string,
  kind: string,
  watermarked = false,
) {
  const drawing = svg.cloneNode(true) as SVGSVGElement;
  const href = drawing.querySelector("image")?.getAttribute("href");
  if (!href) throw Error("Wait for the repeat to load before exporting.");
  const texture = await fetch(href);
  if (!texture.ok) throw Error("The repeat could not be loaded.");
  const blob = await texture.blob();
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Unable to read the repeat."));
    reader.readAsDataURL(blob);
  });
  drawing
    .querySelectorAll("image")
    .forEach((image) => image.setAttribute("href", data));
  drawing.setAttribute("width", "1260");
  drawing.setAttribute("height", "1446");
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(drawing)], {
      type: "image/svg+xml",
    }),
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1440;
    canvas.height = 1800;
    const c = canvas.getContext("2d");
    if (!c) throw Error("This browser cannot export presentation images.");
    c.fillStyle = "#f4f0e8";
    c.fillRect(0, 0, 1440, 1800);
    c.save();
    c.shadowColor = "#35271740";
    c.shadowOffsetY = 23;
    c.shadowBlur = 40;
    c.drawImage(image, 90, 120, 1260, 1446);
    c.restore();
    if (watermarked) {
      c.save();
      c.translate(720, 840);
      c.rotate(-Math.PI / 7);
      c.textAlign = "center";
      c.font = "500 39px 'IBM Plex Mono', monospace";
      c.fillStyle = "rgba(255,252,241,.75)";
      c.strokeStyle = "rgba(32,21,14,.3)";
      c.lineWidth = 3;
      for (const y of [-310, 0, 310]) {
        const stamp = "BATIKFOUNDATION  /  PREVIEW";
        c.strokeText(stamp, 0, y);
        c.fillText(stamp, 0, y);
      }
      c.restore();
    }
    c.fillStyle = "#8c4a27";
    c.font = "500 24px 'IBM Plex Mono', monospace";
    c.fillText("BATIKFOUNDATION    /    GARMENT SIMULATION", 80, 85);
    c.fillStyle = "#181816";
    c.font = "72px 'Instrument Serif', serif";
    c.fillText(title, 80, 1630, 1280);
    c.font = "28px 'IBM Plex Mono',monospace";
    c.fillText(
      (drawing.querySelector("title")?.textContent || "Garment").replace(
        " with generated textile",
        "",
      ) +
        "   /   " +
        run.manufacturing.repeat_width_mm +
        " mm repeat",
      80,
      1694,
      1280,
    );
    c.font = "21px 'IBM Plex Mono',monospace";
    c.fillStyle = "#645f55";
    c.fillText(
      watermarked
        ? "ARCHIVE STUDY   /   FOR VISUAL REVIEW ONLY"
        : run.id + "    ·    " + run.source_names.join(" × "),
      80,
      1742,
      1280,
    );
    const png = await new Promise<Blob>((res, rej) =>
      canvas.toBlob(
        (b) => (b ? res(b) : rej(Error("PNG export failed."))),
        "image/png",
      ),
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(png);
    link.download =
      run.id + "-" + kind + (watermarked ? "-preview.png" : "-simulation.png");
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
