"""Decode bounded PNG/SVG artwork to a local, inert square raster."""

import io
import re
from xml.etree.ElementTree import ParseError, tostring
import sys
from defusedxml import ElementTree
from defusedxml.common import DefusedXmlException
from PIL import Image, ImageOps, UnidentifiedImageError

LIMIT = 3 * 1024 * 1024
SVG_TAGS = {
    "svg",
    "g",
    "defs",
    "path",
    "rect",
    "circle",
    "ellipse",
    "line",
    "polyline",
    "polygon",
    "use",
    "clipPath",
    "pattern",
    "linearGradient",
    "radialGradient",
    "stop",
    "title",
    "desc",
    "metadata",
    "symbol",
}
REFERENCE = re.compile(r"url\(\s*['\"]?#([\w.:-]+)['\"]?\s*\)", re.I)


def safe_svg(body: bytes, long_edge: int | None = None) -> bytes:
    try:
        root = ElementTree.fromstring(body, forbid_dtd=True)
    except (DefusedXmlException, ParseError, ValueError) as exc:
        raise ValueError("SVG must be well-formed and self-contained.") from exc
    if root.tag.rsplit("}", 1)[-1] != "svg":
        raise ValueError("Choose a PNG or SVG swatch.")
    nodes = list(root.iter())
    if len(nodes) > 14000:
        raise ValueError("SVG has too many elements. Flatten it or upload a PNG.")
    ids = {n.attrib["id"]: n for n in nodes if "id" in n.attrib}
    references = {}
    for node in nodes:
        tag = node.tag.rsplit("}", 1)[-1]
        if tag not in SVG_TAGS:
            raise ValueError(
                f"Unsupported SVG element {tag}. Flatten the artwork or use PNG."
            )
        refs = []
        for name, value in node.attrib.items():
            name = name.rsplit("}", 1)[-1].lower()
            scrub = REFERENCE.sub("", value).lower()
            if (
                name == "base"
                or name.startswith("on")
                or any(t in scrub for t in ("url(", "javascript:", "@", "\\", "/*"))
            ):
                raise ValueError(
                    "SVG contains an unsupported external or active reference."
                )
            refs.extend(REFERENCE.findall(value))
            if name == "href":
                if not value.startswith("#"):
                    raise ValueError("SVG references must stay inside this swatch.")
                refs.append(value[1:])
        references[id(node)] = refs
    # Bound both recursive groups and repeated expansions of local symbols.
    memo = {}

    def cost(node, active):
        key = id(node)
        if key in active or len(active) > 64:
            raise ValueError("SVG references are recursive or too deeply nested.")
        if key in memo:
            return memo[key]
        total = 1
        for child in [*node, *[ids[r] for r in references[key] if r in ids]]:
            total += cost(child, active | {key})
            if total > 60000:
                raise ValueError(
                    "SVG is too complex to rasterize. Use a flattened PNG."
                )
        memo[key] = total
        return total

    cost(root, set())
    width = height = 512
    if long_edge is not None:
        # Fit the declared canvas, including rectangular repeats, to a bounded raster.
        units = {
            "": 1,
            "px": 1,
            "mm": 96 / 25.4,
            "cm": 96 / 2.54,
            "in": 96,
            "pt": 96 / 72,
        }

        def length(value):
            match = re.fullmatch(r"([0-9]*\.?[0-9]+)(px|mm|cm|in|pt)?", value.strip())
            return float(match[1]) * units[match[2] or ""] if match else 0

        w, h = (length(root.get(k, "")) for k in ("width", "height"))
        if not (w and h):
            parts = re.split(r"[\s,]+", root.get("viewBox", "").strip())
            w, h = map(float, parts[2:]) if len(parts) == 4 else (1, 1)
        if not (0 < w < 1e12 and 0 < h < 1e12 and 1 / 100 <= w / h <= 100):
            raise ValueError("Choose an SVG with a valid canvas size.")
        width, height = [max(1, round(v * long_edge / max(w, h))) for v in (w, h)]
    try:
        if sys.platform == "emscripten":
            from js import batikRasterize

            # Both renderers receive the same validated, self-contained SVG tree.
            if not root.get("viewBox") and root.get("width") and root.get("height"):
                ow = re.match(r"[0-9.]+", root.get("width"))
                oh = re.match(r"[0-9.]+", root.get("height"))
                if ow and oh:
                    root.set("viewBox", f"0 0 {ow[0]} {oh[0]}")
            root.set("width", str(width))
            root.set("height", str(height))
            png = batikRasterize(tostring(root, encoding="unicode"))
            return bytes(png.to_py())
        import cairosvg

        return cairosvg.svg2png(
            bytestring=tostring(root), output_width=width, output_height=height
        )
    except (
        ValueError,
        TypeError,
        MemoryError,
        OSError,
        RecursionError,
        ZeroDivisionError,
    ) as exc:
        raise ValueError("The SVG could not be rasterized.") from exc


def normalize(body: bytes) -> bytes:
    if not body or len(body) > LIMIT:
        raise ValueError("Choose an SVG or PNG up to 3 MiB.")
    if not body.startswith(b"\x89PNG\r\n\x1a\n"):
        body = safe_svg(body)
    try:
        with Image.open(io.BytesIO(body)) as im:
            if im.format != "PNG" or min(im.size) < 4 or max(im.size) > 4096:
                raise ValueError(
                    "PNG dimensions must be between 4 and 4096 pixels per side."
                )
            im.load()
            thumb = ImageOps.fit(
                im.convert("RGBA"), (512, 512), method=Image.Resampling.LANCZOS
            )
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ValueError("The PNG is damaged or too large to process.") from exc
    backing = Image.new("RGBA", thumb.size, "#F9F7F2")
    backing.alpha_composite(thumb)
    stream = io.BytesIO()
    backing.convert("RGB").save(stream, format="PNG")
    return stream.getvalue()
