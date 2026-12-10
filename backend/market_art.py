"""Freeze the approved artwork and the spatial assignment of its dye channels."""

import io
import json
import zipfile

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageOps, UnidentifiedImageError

from .schemas import Generate
from .uploads import LIMIT, safe_svg
from .vision_pipeline import SIZE, ProceduralAdapter, polygon_path, seam_quality

PNG = b"\x89PNG\r\n\x1a\n"
COLOURWAYS = {
    "Soga": ["#382719", "#825032", "#BB8255", "#F0D8AE"],
    "Indigo": ["#142C40", "#345674", "#7797A0", "#E3E4D2"],
}


def encoded(image, fmt="PNG", **kwargs):
    out = io.BytesIO()
    image.save(out, format=fmt, **kwargs)
    return out.getvalue()


def decode_master(raw):
    if not raw or len(raw) > LIMIT:
        raise ValueError("Choose a PNG or self-contained SVG up to 3 MiB.")
    is_png = raw.startswith(PNG)
    pixels = raw if is_png else safe_svg(raw, long_edge=2048)
    try:
        with Image.open(io.BytesIO(pixels)) as img:
            if img.format != "PNG" or min(img.size) < 4 or max(img.size) > 4096:
                raise ValueError("Artwork must be between 4 and 4096 pixels per side.")
            layer = img.convert("RGBA")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ValueError("The image could not be opened.") from exc
    paper = Image.new("RGBA", layer.size, "#F9F7F2")
    paper.alpha_composite(layer)
    return paper.convert("RGB"), "png" if is_png else "svg"


def preview(image):
    tile = image.copy()
    tile.thumbnail((240, 240), Image.Resampling.LANCZOS)
    draw = ImageDraw.Draw(tile, "RGBA")
    for y in range(6, tile.height, 65):
        draw.text(
            (4, y),
            "BATIKFOUNDATION / PROOF",
            fill=(255, 255, 255, 170),
            stroke_width=1,
            stroke_fill=(28, 26, 22, 115),
        )
    return encoded(tile)


def fabric_photo(raw):
    if not raw or len(raw) > LIMIT:
        raise ValueError("Choose a sample photo up to 3 MiB.")
    try:
        with Image.open(io.BytesIO(raw)) as im:
            if im.format not in ("JPEG", "PNG") or max(im.size) > 6000:
                raise ValueError(
                    "Choose a PNG or JPEG sample up to 6000 pixels per side."
                )
            im.thumbnail((1000, 1000))
            return encoded(
                ImageOps.exif_transpose(im).convert("RGB"), "JPEG", quality=85
            )
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ValueError("The sample photo could not be opened.") from exc


def prepared_plate(rows, brief, can_recolour):
    images = [decode_master(r["master"])[0] for r in rows]
    if brief.mode == "remix":
        plan = Generate(
            swatch_ids=brief.work_ids,
            method=brief.method,
            motif_scale_mm=brief.scale_mm,
        )
        inputs = [np.array(ImageOps.fit(img, (SIZE, SIZE))) for img in images]
        image = Image.fromarray(ProceduralAdapter().render(inputs, plan))
    else:
        image = images[0]

    # Fit a single palette, then freeze the labels. Switching colourways cannot move a line.
    sample = image.copy()
    sample.thumbnail((256, 256))
    indexed = sample.quantize(colors=4, dither=Image.Dither.NONE)
    rgb = indexed.getpalette()
    colours = [tuple(rgb[i * 3 : i * 3 + 3]) for _, i in indexed.getcolors()]
    colours.sort(key=lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])
    pal = Image.new("P", (1, 1))
    pal.putpalette(
        [v for c in colours + [colours[-1]] * (256 - len(colours)) for v in c]
    )
    indices = np.asarray(image.quantize(palette=pal, dither=Image.Dither.NONE))
    labels = Image.fromarray(np.minimum(indices, len(colours) - 1))
    swatches = [f"#{r:02X}{g:02X}{b:02X}" for r, g, b in colours]
    options = [{"name": "Original", "colours": swatches}]
    if can_recolour:
        for name, palette in COLOURWAYS.items():
            picks = np.linspace(0, len(palette) - 1, len(colours)).round().astype(int)
            options.append({"name": name, "colours": [palette[i] for i in picks]})
    plates = [preview(colour_image(image, labels, opt)) for opt in options]
    return encoded(image), encoded(labels), options, plates, image.size


def colour_image(original, labels, option):
    if option["name"] == "Original":
        return original
    palette = np.array(
        [ImageColor.getrgb(x) for x in option["colours"]], dtype=np.uint8
    )
    return Image.fromarray(palette[np.asarray(labels)])


def production_zip(receipt, art, option, original):
    with (
        Image.open(io.BytesIO(art["original_rgb"])) as rgb,
        Image.open(io.BytesIO(art["labels"])) as labels,
    ):
        image = colour_image(rgb, labels, option)
        width, height = image.size
        mm = receipt["brief"]["scale_mm"]
        height_mm = round(mm * height / width, 4)
        dpi = width * 25.4 / mm
        proof = image.copy()
        proof.thumbnail((512, 512))
        index_proof = labels.resize(proof.size, Image.Resampling.NEAREST)
        diagnostic_size = tuple(max(4, side) for side in proof.size)
        diagnostic = image.resize(diagnostic_size, Image.Resampling.LANCZOS)
        specifications = {
            "method": receipt["brief"]["method"],
            "width_mm": mm,
            "height_mm": height_mm,
            "size_px": image.size,
            "dpi": round(dpi, 2),
            "colourway": option,
            "vector_grid_px": proof.size,
            "colour_space": "sRGB",
            "seam_continuity": round(seam_quality(np.asarray(diagnostic)), 4),
            "sampling_note": "PNG separations use the native raster grid. SVG spot plates are traced at the stated vector grid. For the original colourway, spot plates approximate the full-colour artwork. Confirm the physical strike-off with the workshop.",
        }
        out = io.BytesIO()
        with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as bundle:
            bundle.writestr("repeat.png", encoded(image, dpi=(dpi, dpi)))
            if original:
                bundle.writestr(
                    "artist-original." + original["extension"], original["master"]
                )
            for n, colour in enumerate(option["colours"]):
                mask = np.asarray(labels) == n
                bundle.writestr(
                    f"bath-{n + 1:02}-mask.png", encoded(Image.fromarray(mask))
                )
                path = polygon_path(np.asarray(index_proof) == n)
                svg = (
                    f'<svg xmlns="http://www.w3.org/2000/svg" width="{mm}mm" height="{height_mm}mm" '
                    f'viewBox="0 0 {proof.width} {proof.height}"><path fill="{colour}" '
                    f'fill-rule="evenodd" d="{path}"/></svg>'
                )
                bundle.writestr(f"bath-{n + 1:02}.svg", svg)
            bundle.writestr("manufacturing.json", json.dumps(specifications, indent=2))
            bundle.writestr(
                "licence.json", json.dumps(receipt, ensure_ascii=False, indent=2)
            )
        return out.getvalue()
