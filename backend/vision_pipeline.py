"""Deterministic image-conditioned CPU engine. Arrays are RGB or uint8 mask pixels."""

import sys
from pathlib import Path
from typing import Protocol

import cv2
import numpy as np
from PIL import Image

from .schemas import Generate, Layer, Rewards

SIZE = 512
ENGINE = "cpu-contour-weave/1.2" + ("-wasm" if sys.platform == "emscripten" else "")
THRESHOLDS = {"batik_cap": 1.2, "batik_tulis": 0.8}
cv2.setNumThreads(1)


class SynthesisAdapter(Protocol):
    """A GPU/IP-Adapter integration can provide this same bounded RGB tile."""

    version: str

    def render(self, images: list[np.ndarray], plan: Generate) -> np.ndarray: ...


def symmetric_edge_blend(rgb: np.ndarray, width: int = 6) -> np.ndarray:
    """Fade opposing edges towards their shared value, preserving the interior."""
    work = rgb.astype(np.float32).copy()
    for axis in (0, 1):
        a = work.swapaxes(0, axis)
        near, far = a[:width].copy(), a[-width:][::-1].copy()
        amount = (0.5 * (1 - np.arange(width) / width) ** 2)[:, None, None]
        a[:width] = near + amount * (far - near)
        a[-width:] = (far + amount * (near - far))[::-1]
    return np.rint(work).clip(0, 255).astype(np.uint8)


def motif_cutout(image: np.ndarray):
    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    border = np.median(np.r_[gray[0], gray[-1], gray[:, 0], gray[:, -1]])
    _, mask = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    if border > np.median(gray):
        mask = 255 - mask
    contours, _ = cv2.findContours(mask, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    side = image.shape[0]
    viable = []
    for contour in contours:
        x, y, w, h = cv2.boundingRect(contour)
        area = cv2.contourArea(contour)
        if side * 0.06 < min(w, h) and max(w, h) < side * 0.72 and area > w * h * 0.16:
            viable.append((area, x, y, w, h, contour))
    if viable:
        _, x, y, w, h, c = max(viable, key=lambda v: v[0])
        matte = np.zeros((h, w), np.uint8)
        cv2.drawContours(
            matte, [c - np.array([[[x, y]]], np.int32)], -1, 255, cv2.FILLED
        )
        return image[y : y + h, x : x + w], matte, w >= h
    side //= 3
    patch = image[side : 2 * side, side : 2 * side]
    matte = np.zeros(patch.shape[:2], np.uint8)
    cv2.ellipse(
        matte, (side // 2, side // 2), (side // 2 - 1, side // 3), 0, 0, 360, 255, -1
    )
    return patch, matte, True


def structural_symmetry(image: np.ndarray) -> str:
    """Score reflection/rotation after phase alignment, independent of tile origin."""
    gray = cv2.resize(cv2.cvtColor(image, cv2.COLOR_RGB2GRAY), (80, 80)).astype(
        np.float32
    )
    candidates = {
        "half-turn": np.rot90(gray, 2),
        "mirror-x": np.fliplr(gray),
        "mirror-y": np.flipud(gray),
        "quarter-turn": np.rot90(gray),
    }
    errors = {}
    for name, other in candidates.items():
        other = np.ascontiguousarray(other)
        shift, _ = cv2.phaseCorrelate(other, gray)
        aligned = np.roll(other, (round(shift[1]), round(shift[0])), axis=(0, 1))
        errors[name] = float(np.mean(np.abs(gray - aligned)))
    return min(errors, key=errors.get)


def manufacturing_cell(img: np.ndarray, method: str) -> np.ndarray:
    """Expand the measured fundamental repeat to keep wax-tool features legible."""
    rgb = cv2.resize(img, (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    if method == "mill_digital":
        return rgb
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    limits = []
    for axis in (0, 1):
        period = SIZE
        for divisor in (4, 2) if method == "batik_cap" else (2,):
            shift = SIZE // divisor
            if np.abs(gray - np.roll(gray, shift, axis=axis)).mean() < 2.5:
                period = shift
                break
        limits.append(period)
    return cv2.resize(
        rgb[: limits[0], : limits[1]], (SIZE, SIZE), interpolation=cv2.INTER_CUBIC
    )


class ProceduralAdapter:
    version = ENGINE

    def render(self, images: list[np.ndarray], plan: Generate) -> np.ndarray:
        rng = np.random.default_rng(plan.seed)
        src = [manufacturing_cell(i, plan.method) for i in images]
        dy, dx = np.indices((SIZE, SIZE), dtype=np.float32)
        phase = rng.uniform(0, 2 * np.pi, 2)
        magnitude = SIZE * (0.006 + 0.012 * plan.motif_scale_mm / 150)
        mapx = (
            dx
            + rng.integers(SIZE)
            + magnitude * np.sin(dy * 2 * np.pi / SIZE + phase[0])
        )
        mapy = (
            dy
            + rng.integers(SIZE)
            + magnitude * np.sin(dx * 4 * np.pi / SIZE + phase[1])
        )
        canvas = cv2.remap(
            src[0],
            mapx.astype("float32"),
            mapy.astype("float32"),
            cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_WRAP,
        )
        # Mirrored contours form new half-drop pairs on the torus. Each secondary
        # source supplies both geometry and unflattened interior pixel detail.
        for i, image in enumerate(src):
            cut, matte, horizontal = motif_cutout(image)
            symmetry = structural_symmetry(image)
            w = int(SIZE * ((0.15 if i == 0 else 0.31) + rng.uniform(0, 0.055)))
            h = max(16, min(SIZE // 3, round(w * cut.shape[0] / cut.shape[1])))
            cut = cv2.resize(cut, (w, h), interpolation=cv2.INTER_AREA)
            matte = cv2.resize(matte, (w, h), interpolation=cv2.INTER_LINEAR) / 255
            anchor = rng.integers(18, SIZE // 2, size=2)
            for row in range(2):
                for col in range(2):
                    x, y = anchor + [col * SIZE // 2 + row * SIZE // 4, row * SIZE // 2]
                    viewport = np.ix_(
                        (np.arange(h) + y - h // 2) % SIZE,
                        (np.arange(w) + x - w // 2) % SIZE,
                    )
                    flip = bool((row + col + i) % 2)
                    stamp, alpha = cut, matte
                    if flip:
                        if symmetry == "half-turn":
                            stamp, alpha = cut[::-1, ::-1], matte[::-1, ::-1]
                        elif symmetry == "mirror-y":
                            stamp, alpha = cut[::-1], matte[::-1]
                        elif symmetry == "quarter-turn":
                            stamp = cv2.resize(np.rot90(cut), (w, h))
                            alpha = cv2.resize(np.rot90(matte), (w, h))
                        else:
                            stamp, alpha = cut[:, ::-1], matte[:, ::-1]
                    if not horizontal and row:
                        stamp, alpha = stamp[::-1], alpha[::-1]
                    a = alpha[..., None]
                    canvas[viewport] = canvas[viewport] * (1 - a) + stamp * a
        # Small wax-dot clusters sit only in relatively quiet background areas.
        g = cv2.cvtColor(canvas, cv2.COLOR_RGB2GRAY)
        ink = np.percentile(canvas.reshape(-1, 3), 82, axis=0)
        if g.std() < 12:
            ink = (
                np.array([54, 48, 39]) if g.mean() > 126 else np.array([223, 202, 161])
            )
        for y in range(13, SIZE, 32):
            for x in range(11, SIZE, 32):
                col = (x + (y // 32 % 2) * 13) % SIZE
                if g[max(0, y - 4) : y + 5, max(0, col - 4) : col + 5].std() < 14:
                    for ox, oy in ((0, 0), (4, 3), (-3, 4)):
                        cv2.circle(
                            canvas,
                            ((col + ox) % SIZE, (y + oy) % SIZE),
                            1,
                            ink.tolist(),
                            -1,
                            cv2.LINE_AA,
                        )
        return symmetric_edge_blend(canvas)


def quantize(rgb: np.ndarray, count: int, seed: int):
    """Cluster float CIELAB so Euclidean distances are in Lab units."""
    lab = cv2.cvtColor(rgb.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
    flat = lab.reshape(-1, 3)
    rng = np.random.default_rng(seed)
    samples = flat[rng.choice(len(flat), size=min(14000, len(flat)), replace=False)]
    n = min(count, len(np.unique(samples, axis=0)))
    if n < 2:
        raise ValueError(
            "The artwork has insufficient contrast to separate two dye baths."
        )
    if sys.platform == "emscripten":
        # Use the OpenCV already loaded for contour tracing. A second ML runtime is unnecessary.
        cv2.setRNGSeed(seed)
        criteria = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_MAX_ITER, 100, 0.01)
        _, _, centers = cv2.kmeans(samples, n, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
        distances = np.stack([np.sum((flat - c) ** 2, axis=1) for c in centers])
        labels = distances.argmin(axis=0).reshape(lab.shape[:2])
    else:
        from sklearn.cluster import KMeans
        from threadpoolctl import threadpool_limits

        with threadpool_limits(limits=1):
            km = KMeans(
                n_clusters=n, n_init=3, random_state=seed, algorithm="lloyd"
            ).fit(samples)
            centers = km.cluster_centers_
            labels = km.predict(flat).reshape(lab.shape[:2])
    palette = (
        np.rint(
            255 * cv2.cvtColor(centers[None].astype("float32"), cv2.COLOR_LAB2RGB)[0]
        )
        .clip(0, 255)
        .astype(np.uint8)
    )
    order = np.argsort(centers[:, 0])
    # Merge centers that round to identical device RGB values.
    colors, translation = [], np.empty(n, np.uint8)
    for old in order:
        color = palette[old].tolist()
        if color not in colors:
            colors.append(color)
        translation[old] = colors.index(color)
    return translation[labels], np.array(colors, dtype=np.uint8)


def seam_quality(rgb: np.ndarray) -> float:
    a = rgb.astype(np.float32) / 255
    jump, curvature = [], []
    for axis in (0, 1):
        b = a.swapaxes(0, axis)
        jump.append(np.abs(b[0] - b[-1]).mean())
        seam_lap = (
            np.abs(b[-1] - 2 * b[0] + b[1]).mean()
            + np.abs(b[-2] - 2 * b[-1] + b[0]).mean()
        ) / 2
        bulk_lap = np.abs(b[:-2] - 2 * b[1:-1] + b[2:]).mean()
        curvature.append(max(0.0, float(seam_lap - bulk_lap)))
    return float(np.clip(1 - 1.8 * np.mean(jump) - 0.8 * np.mean(curvature), 0, 1))


def wax_measurements(mask: np.ndarray, mm_per_px: float, required: float):
    """On periodic geometry, compare round-tool opening and medial ridge widths."""
    n = mask.shape[0]
    tiled = np.tile(mask.astype(np.uint8), (3, 3))
    if not mask.any() or mask.all():
        return 0.0, 0.0, 0.0
    radius = max(1, int(np.ceil(required / (2 * mm_per_px) - 0.5)))
    disk = cv2.getStructuringElement(
        cv2.MORPH_ELLIPSE, (radius * 2 + 1, radius * 2 + 1)
    )
    opened = cv2.morphologyEx(tiled, cv2.MORPH_OPEN, disk)[n : 2 * n, n : 2 * n]
    distance = cv2.distanceTransform(tiled, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    peaks = (distance >= cv2.dilate(distance, np.ones((3, 3), np.uint8)) - 0.001) & (
        distance > 0
    )
    ds = distance[n : 2 * n, n : 2 * n][peaks[n : 2 * n, n : 2 * n]]
    if not ds.size:
        return 0.0, 0.0, 0.0
    # Pixel centers are half a pixel inside the occupied pixel cells.
    widths = np.maximum(1, 2 * ds - 1) * mm_per_px
    survived = np.count_nonzero(opened & mask) / np.count_nonzero(mask)
    feasible = float(0.5 * survived + 0.5 * np.mean(widths >= required))
    return feasible, float(widths.min()), float(np.quantile(widths, 0.1))


def containment(labels: np.ndarray, resist: np.ndarray) -> float:
    """Count correctly bounded dye cells, allowing chambers to cross a tile edge."""
    n = labels.shape[0]
    tiled = np.tile((~resist).astype(np.uint8), (3, 3))
    _, comps = cv2.connectedComponents(tiled, connectivity=4)
    exterior = np.unique(np.r_[comps[0], comps[-1], comps[:, 0], comps[:, -1], 0])
    center = comps[n : 2 * n, n : 2 * n]
    active = ~resist
    if not active.any():
        return 0.0
    num_colors = int(labels.max()) + 1
    counts = np.bincount(
        (center[active] * num_colors + labels[active]),
        minlength=(int(center.max()) + 1) * num_colors,
    )
    counts = counts.reshape(-1, num_colors)
    closed = ~np.isin(np.arange(len(counts)), exterior)
    # One continuous ground dye may legitimately span the bolt. Other planned
    # dyes must be held in bounded chambers with no competing dye labels.
    ground = int(np.bincount(labels[active]).argmax())
    targets = active & (labels != ground)
    if not targets.any():
        return float(counts[closed].sum() / active.sum())
    areas = counts[closed]
    if not areas.size:
        return 0.0
    totals = areas.sum(axis=1).clip(min=1)
    usable = areas.copy()
    usable[:, ground] = 0
    majority = usable.max(axis=1)
    return float(np.sum(majority * majority / totals) / targets.sum())


def verify(rgb, labels, wax, plan: Generate) -> Rewards:
    required = THRESHOLDS.get(plan.method)
    score, minimum, p10 = wax_measurements(
        wax, plan.motif_scale_mm / rgb.shape[0], required or 0.8
    )
    seam, contain = seam_quality(rgb), containment(labels, wax)
    return Rewards(
        seamless_continuity_score=round(seam, 5),
        wax_line_feasibility_score=round(score, 5),
        dye_containment_score=round(contain, 5),
        wax_applicable=required is not None,
        minimum_required_wax_mm=required,
        measured_min_wax_mm=round(minimum, 4),
        measured_p10_wax_mm=round(p10, 4),
        wax_coverage_fraction=round(float(wax.mean()), 6),
        seam_pass=seam >= 0.95,
        wax_pass=(minimum >= required and score >= 0.95) if required else None,
        containment_pass=contain >= 0.95 if required else None,
    )


def polygon_path(mask: np.ndarray) -> str:
    """Trace grid-cell outlines, preserving holes and exact integer boundaries."""
    padded = np.pad(mask, 1)
    h, w = mask.shape
    edges: dict[tuple, list] = {}
    # Clockwise around every filled cell, with interiors on the right.
    neighbors = [
        padded[:h, 1 : w + 1],
        padded[1 : h + 1, 2:],
        padded[2:, 1 : w + 1],
        padded[1 : h + 1, :w],
    ]
    steps = [(0, 0, 1, 0), (1, 0, 1, 1), (1, 1, 0, 1), (0, 1, 0, 0)]
    for near, (ax, ay, bx, by) in zip(neighbors, steps):
        ys, xs = np.nonzero(mask & ~near)
        for x, y in zip(xs.tolist(), ys.tolist()):
            edges.setdefault((x + ax, y + ay), []).append((x + bx, y + by))
    segments = []
    direction = {(1, 0): 0, (0, 1): 1, (-1, 0): 2, (0, -1): 3}
    while edges:
        first = next(iter(edges))
        current = first
        previous_dir = None
        turns = [first]
        while True:
            options = edges[current]

            def heading(p, origin=current):
                return direction[p[0] - origin[0], p[1] - origin[1]]

            if len(options) > 1 and previous_dir is not None:
                # A right turn separates contours touching at a single vertex.
                nxt = min(
                    options,
                    key=lambda p: (1, 0, 3, 2).index((heading(p) - previous_dir) % 4),
                )
            else:
                nxt = options[0]
            d = heading(nxt)
            if previous_dir is not None and previous_dir != d:
                turns.append(current)
            options.remove(nxt)
            if not options:
                del edges[current]
            previous_dir, current = d, nxt
            if current == first:
                break
        outline = f"M{first[0]} {first[1]}"
        last = first
        for p in turns[1:]:
            outline += f"H{p[0]}" if p[1] == last[1] else f"V{p[1]}"
            last = p
        segments.append(outline + "Z")
    return "".join(segments)


def prepare_resist(labels: np.ndarray, plan: Generate) -> np.ndarray:
    """Build a width-aware wax drawing around separations for the selected tool."""
    required = THRESHOLDS.get(plan.method)
    if required is None:
        return labels
    side = labels.shape[0]
    target_px = required * side / plan.motif_scale_mm
    # A periodic categorical low-pass removes speckle before proposing tool paths.
    sigma = max(0.7, target_px * 0.32)
    pad = int(np.ceil(4 * sigma)) + 2
    votes = []
    for i in range(int(labels.max()) + 1):
        plane = np.pad(np.float32(labels == i), pad, mode="wrap")
        votes.append(cv2.GaussianBlur(plane, (0, 0), sigma)[pad:-pad, pad:-pad])
    smooth = np.argmax(votes, axis=0).astype(np.uint8)
    boundaries = (smooth != np.roll(smooth, 1, axis=0)) | (
        smooth != np.roll(smooth, 1, axis=1)
    )
    radius = max(1, int(np.ceil(target_px / 2)))
    disk = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * radius + 1,) * 2)
    padded = np.pad(boundaries.astype(np.uint8), radius, mode="wrap")
    wax = cv2.dilate(padded, disk)[radius:-radius, radius:-radius].astype(bool)
    planned = smooth.copy()
    planned[wax] = labels.max()
    # Overcrowded motifs remain available for review instead of losing a dye entirely.
    counts = np.bincount(planned.ravel(), minlength=len(votes))
    if counts.min() < 8 or counts[-1] > 0.86 * labels.size:
        return labels
    return planned


def compose(rgb: np.ndarray, plan: Generate) -> np.ndarray:
    """Fit a whole number of complete repeat cells into the physical tile."""
    if plan.layout == "mirror":
        row = np.concatenate((rgb, rgb[:, ::-1]), axis=1)
        rgb = np.concatenate((row, row[::-1]))
    elif plan.layout == "half_drop":
        row = np.concatenate((rgb, np.roll(rgb, SIZE // 2, axis=0)), axis=1)
        rgb = np.concatenate((row, row))
    if plan.density > 1:
        rgb = np.tile(rgb, (plan.density, plan.density, 1))
    if rgb.shape[0] != SIZE:
        rgb = cv2.resize(rgb, (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    return np.ascontiguousarray(np.rot90(rgb, -(plan.rotation // 90)))


def write_assets(folder: Path, generation_id: str, plan: Generate, rgb: np.ndarray):
    labels, palette = quantize(compose(rgb, plan), plan.max_dye_baths, plan.seed)
    return write_channels(
        folder, generation_id, plan, prepare_resist(labels, plan), palette
    )


def recolour_assets(
    folder: Path, generation_id: str, plan: Generate, source: Path, layers: list[Layer]
):
    # Keep the actual channel masks even when the reference was generated on another CPU.
    labels = np.zeros((SIZE, SIZE), dtype=np.uint8)
    for i, layer in enumerate(layers):
        with Image.open(source / f"bath-{layer.index:02d}-mask.png") as mask:
            labels[np.asarray(mask) > 0] = i
    palette = np.array(
        [list(bytes.fromhex(layer.hex[1:])) for layer in layers], dtype=np.uint8
    )
    return write_channels(folder, generation_id, plan, labels, palette)


def write_channels(folder: Path, generation_id: str, plan: Generate, labels, palette):
    if len(plan.colours) > len(palette):
        raise ValueError(
            "This tile has fewer dye channels. Unlock the extra colours or choose another reference."
        )
    for i, colour in enumerate(plan.colours):
        if colour:
            palette[i] = list(bytes.fromhex(colour[1:]))
    if len(np.unique(palette, axis=0)) != len(palette):
        raise ValueError(
            "Two baths have the same colour. Choose distinct colours for each bath."
        )
    labels[-1, :] = labels[0, :]
    labels[:, -1] = labels[:, 0]
    rendered = palette[labels]
    # The final channel keeps its reserve geometry when its cloth colour changes.
    wax = labels == len(palette) - 1
    Image.fromarray(rendered).save(
        folder / "repeat.png", dpi=(SIZE * 25.4 / plan.motif_scale_mm,) * 2
    )
    Image.fromarray(np.uint8(wax) * 255).save(folder / "wax-mask.png")
    result = []
    prefix = f"/api/generations/{generation_id}/assets"
    for index, color in enumerate(palette):
        key = f"bath-{index + 1:02d}"
        hex_color = "#" + "".join(f"{v:02X}" for v in color)
        mask = labels == index
        alpha = np.uint8(mask) * 255
        rgba = np.zeros((*labels.shape, 4), np.uint8)
        rgba[:, :, :3], rgba[:, :, 3] = color, alpha
        Image.fromarray(rgba).save(folder / f"{key}.png")
        Image.fromarray(alpha).save(folder / f"{key}-mask.png")
        path = polygon_path(mask)
        size = plan.motif_scale_mm
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}mm" height="{size}mm" '
            f'viewBox="0 0 {SIZE} {SIZE}"><path fill="{hex_color}" fill-rule="evenodd" '
            f'shape-rendering="crispEdges" d="{path}"/></svg>'
        )
        (folder / f"{key}.svg").write_text(svg)
        result.append(
            Layer(
                index=index + 1,
                hex=hex_color,
                coverage=round(float(mask.mean()), 8),
                svg_url=f"{prefix}/{key}.svg",
                mask_url=f"{prefix}/{key}-mask.png",
                overlay_url=f"{prefix}/{key}.png",
            )
        )
    return result, verify(rendered, labels, wax, plan)
