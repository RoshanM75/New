"""Redraw the original archive studies and their 768 px raster companions.

The measured repeat is 512 design units. Motif instances outside the frame are
deliberate: clipping a periodic field produces the same drawing across joins.
Only the optional rebuild step needs CairoSVG or an Inkscape executable.
"""

from __future__ import annotations

import html
import hashlib
import json
import math
from pathlib import Path
import shutil
import subprocess


ARCHIVE = Path(__file__).resolve().parent / "assets" / "swatches"
SIDE = 512
RASTER = 768


def path(d, fill="none", stroke="none", width=1):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>'


def circle(x, y, radius, fill, stroke="none", width=1):
    return (
        f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{radius:.2f}" fill="{fill}" '
        f'stroke="{stroke}" stroke-width="{width}"/>'
    )


def group(children, transform=""):
    return f'<g transform="{transform}">{"".join(children)}</g>'


def use(name, transform):
    return f'<use xlink:href="#{name}" transform="{transform}"/>'


def motif(name, children):
    return f'<g id="{name}">{"".join(children)}</g>'


def lattice(name, step_x, step_y, *, offset=(0, 0), stagger=0, extent=160):
    rows = math.ceil(extent / step_y) + 1
    cols = math.ceil((extent + abs(stagger)) / step_x) + 1
    result = []
    for j in range(-rows, math.ceil(SIDE / step_y) + rows):
        y = j * step_y + offset[1]
        for i in range(-cols, math.ceil(SIDE / step_x) + cols):
            x = i * step_x + offset[0] + (j % 2) * stagger
            if -extent <= x <= SIDE + extent and -extent <= y <= SIDE + extent:
                result.append(use(name, f"translate({x} {y})"))
    return result


def petal(length, width, base, inner, vein, stroke, flip=False):
    """Pointed lance leaf, drawn upward from its base with engraved side veins."""
    l, w = length, width
    sign = -1 if flip else 1
    d = (
        f"M0 0 C{-w * 0.86:.2f} {-l * 0.19:.2f} {-w * 1.16:.2f} {-l * 0.65:.2f} {w * 0.11:.2f} {-l:.2f} "
        f"C{w * 0.21:.2f} {-l * 0.82:.2f} {w * 1.34:.2f} {-l * 0.33:.2f} 0 0Z"
    )
    items = [
        path(d, base, stroke, 1.65),
        path(
            f"M0 -1 Q{-w * 0.32:.2f} {-l * 0.49:.2f} {w * 0.1:.2f} {-l * 0.91:.2f}",
            "none",
            vein,
            1.2,
        ),
    ]
    for i in range(1, 6):
        t = i / 7
        y = -l * t
        bulge = w * 0.68 * math.sin(t * math.pi)
        for side in (-1, 1):
            items.append(
                path(
                    f"M{-w * 0.12:.2f} {y:.2f} Q{side * bulge * 0.53:.2f} {y - l * 0.015:.2f} "
                    f"{side * bulge:.2f} {y - l * 0.10:.2f}",
                    "none",
                    inner,
                    0.85,
                )
            )
    return group(items, f"scale({sign} 1)")


def little_flower(petals, radius, petal_color, edge, centre):
    nodes = []
    for i in range(petals):
        angle = 360 * i / petals
        item = path(
            f"M0 -1 Q{-radius * 0.55:.2f} {-radius * 0.66:.2f} {-radius * 0.13:.2f} {-radius:.2f} "
            f"Q{radius * 0.24:.2f} {-radius * 1.12:.2f} {radius * 0.34:.2f} {-radius * 0.71:.2f} "
            f"Q{radius * 0.36:.2f} {-radius * 0.43:.2f} 0 -1Z",
            petal_color,
            edge,
            1,
        )
        nodes.append(group([item], f"rotate({angle:.2f})"))
    nodes += [
        circle(0, 0, radius * 0.24, centre, edge, 1),
        circle(0, 0, radius * 0.07, edge),
    ]
    return "".join(nodes)


def parang(colors):
    ink, soga, gold, wax, bark = colors
    # The diagonal coordinate map sends each 64 x 52 cell to an exactly
    # periodic square lattice along (64, -64) and (64, 64).
    link = [
        path(
            "M-43 -22 C-34 -33 -19 -39 -9 -33 C0 -29 -1 -18 -5 -11 C-9 -4 -9 1 -3 3 "
            "C5 6 13 -6 15 -15 C18 -28 26 -33 41 -32 C34 -29 32 -26 33 -21 "
            "C36 -7 29 8 17 15 C8 20 -1 19 -6 23 C-11 27 -10 31 -8 34 "
            "C-21 32 -25 24 -21 16 C-17 8 -12 5 -14 0 C-16 -5 -24 -3 -29 1 "
            "C-23 -11 -24 -19 -27 -20 C-31 -23 -36 -20 -43 -15Z",
            wax,
            ink,
            2.2,
        ),
        path(
            "M-37 -20 C-25 -33 -14 -33 -10 -28 C-5 -22 -12 -13 -14 -8 "
            "M-19 22 C-16 13 -10 9 -7 9 C3 10 11 3 16 -6 C20 -12 20 -22 28 -26 "
            "C25 -21 28 -14 25 -9 C22 0 17 5 10 10",
            "none",
            soga,
            2.1,
        ),
        path(
            "M-30 -25 C-21 -29 -16 -29 -14 -25 C-12 -21 -17 -17 -19 -14 "
            "M-15 23 C-11 16 -8 15 -4 15 C7 15 19 6 22 0",
            "none",
            bark,
            1.04,
        ),
        path("M7 8 Q17 -1 18 -9 M9 9 Q21 -2 22 -8", "none", gold, 1.1),
        path(
            "M-6 -16 C-2 -25 3 -28 6 -26 C9 -24 5 -17 0 -14 C-4 -11 -7 -11 -9 -8Z",
            soga,
            gold,
            1.1,
        ),
        path("M-2 -18 Q2 -23 4 -24", "none", wax, 1),
        *[circle(-30 + i * 3.4, -15 - 2 * math.sin(i / 2), 1.1, ink) for i in range(5)],
        *[circle(-5 + i * 4.4, 6.6 - 0.12 * i * i, 1, bark) for i in range(5)],
    ]
    separator = [
        path("M0 -10 Q2 -5 9 0 Q4 2 0 10 Q-3 4 -9 0 Q-3 -3 0 -10Z", gold, ink, 1.7),
        path("M0 -5 L4 0 0 5 -4 0Z", wax, bark, 1),
        circle(0, 0, 1.25, ink),
    ]
    blossom = little_flower(5, 6.1, wax, bark, soga)
    defs = [motif("blade", link), motif("stone", separator), motif("flower", [blossom])]
    body = []
    interval = 128 / math.sqrt(2)
    for band in range(-7, 13):
        b = band * interval
        # Each row has two narrow filament lines and a dotted spine.
        for d, w, color in (
            (-43, 2.5, wax),
            (-40.2, 1.2, gold),
            (35, 1.8, soga),
            (39.5, 2, wax),
        ):
            body.append(
                group(
                    [path("M-900 0H900", "none", color, w)],
                    f"rotate(-45) translate(0 {b + d:.4f})",
                )
            )
        for col in range(-8, 9):
            a = col * interval + (band % 2) * interval * 0.5
            px = (a + b) / math.sqrt(2)
            py = (b - a) / math.sqrt(2)
            if -95 <= px <= SIDE + 95 and -95 <= py <= SIDE + 95:
                pose = f"translate({px:.5f} {py:.5f}) rotate(-45)"
                body += [
                    use("blade", pose),
                    use("stone", pose + " translate(46 -2)"),
                    use("flower", pose + " translate(14 27)"),
                ]
                for n in range(9):
                    body.append(group([circle(-41 + n * 10, -36.5, 1.05, gold)], pose))
    return defs, body


def kawung(colors):
    base, dark, wax, gold, bark = colors
    petal_shape = [
        path(
            "M0 -4 C-8 -10 -25 -31 -25 -50 C-24 -70 -12 -84 0 -89 "
            "C13 -81 25 -68 25 -50 C25 -33 12 -13 0 -4Z",
            wax,
            dark,
            3,
        ),
        path(
            "M0 -11 C-13 -29 -22 -40 -20 -54 C-18 -66 -13 -74 -5 -81 "
            "M4 -16 Q18 -35 19 -48 Q22 -61 13 -72",
            "none",
            bark,
            1.8,
        ),
        path("M0 -19 C-2 -29 -4 -45 -2 -62 C-2 -71 1 -79 2 -82", "none", gold, 1.35),
        path(
            "M-3 -29 C-14 -30 -19 -41 -15 -47 C-9 -46 -6 -38 -3 -29Z "
            "M1 -54 C3 -61 8 -66 12 -66 C15 -62 8 -54 1 -51Z",
            gold,
            bark,
            1.2,
        ),
        *[
            circle(-10 + 1.8 * math.cos(i * 0.6), -54 - i * 3.2, 1.25, bark)
            for i in range(6)
        ],
        *[circle(6 + i * 0.8, -27 - i * 3.1, 1.2, bark) for i in range(6)],
        circle(0, -43, 3.1, dark),
        circle(0, -43, 1.1, wax),
    ]
    arms = [use("oval", f"rotate({angle})") for angle in (45, 135, 225, 315)]
    arms.extend(
        [
            path(
                "M0 -10 Q3 -5 10 0 Q4 3 0 11 Q-4 4 -10 0 Q-4 -3 0 -10Z", dark, gold, 1.5
            ),
            path("M0 -5 L5 0 0 5 -5 0Z", wax),
            circle(0, 0, 1.35, base),
        ]
    )
    gap = []
    for a in (0, 90, 180, 270):
        p = [
            path("M1 -5 Q3 -18 9 -21 Q14 -21 13 -15 Q10 -10 1 -5Z", gold, dark, 1.2),
            circle(8, -17, 1.1, wax),
        ]
        gap.append(group(p, f"rotate({a})"))
    gap += [little_flower(4, 8.2, dark, gold, wax)]
    defs = [motif("oval", petal_shape), motif("cross", arms), motif("sprig", gap)]
    body = lattice("cross", 128, 128, offset=(16, 16), extent=98)
    body += lattice("sprig", 128, 128, offset=(80, 16), extent=29)
    body += lattice("sprig", 128, 128, offset=(16, 80), extent=29)
    return defs, body


def pucuk(colors):
    dark, jade, gold, wax, brown = colors
    shoot = [
        path(
            "M-51 1 Q-30 -26 -19 -55 Q-8 -81 0 -117 Q7 -85 18 -57 Q31 -25 51 1Z",
            jade,
            wax,
            2.3,
        ),
        path(
            "M-43 -2 Q-21 -36 -11 -65 Q-5 -86 0 -102 Q7 -74 16 -49 Q26 -22 43 -2Z",
            dark,
            gold,
            2.3,
        ),
        path(
            "M-30 -6 Q-15 -27 -8 -46 Q-4 -62 0 -74 Q6 -50 12 -35 Q17 -20 29 -6Z",
            jade,
            wax,
            1.3,
        ),
        path("M0 -4 C-1 -21 1 -49 0 -94", "none", gold, 2.2),
        *[circle(0, -82 - i * 4.3, 0.98, wax) for i in range(4)],
    ]
    for i, (y, length) in enumerate(
        [(-9, 31), (-20, 25), (-32, 18), (-44, 11.5), (-53, 8)]
    ):
        for side in (-1, 1):
            x, tip = side * length, y - length * 0.68
            shoot += [
                path(
                    f"M0 {y} Q{x * 0.21:.2f} {tip:.2f} {x:.2f} {tip - 0.8:.2f} "
                    f"Q{x * 0.73:.2f} {y + 1:.2f} 0 {y}Z",
                    gold if i % 2 == 0 else wax,
                    dark,
                    1,
                ),
                path(
                    f"M1 {y} Q{x * 0.64:.2f} {y - 2:.2f} {x * 0.84:.2f} {tip + 1:.2f}",
                    "none",
                    brown,
                    0.8,
                ),
            ]
    for j in range(7):
        level = j / 7
        y = -8 - j * 8.8
        x = 38 * (1 - level) ** 1.24
        shoot += [circle(x, y, 1.2, wax), circle(-x, y, 1.2, wax)]
    bud = [
        path(
            "M0 1 C-9 -10 -12 -20 -6 -28 C-1 -34 0 -38 0 -43 "
            "C5 -34 12 -29 9 -20 C7 -12 3 -7 0 1Z",
            brown,
            gold,
            1.5,
        ),
        path("M0 -4 Q-4 -20 2 -31 Q3 -21 0 -10", "none", wax, 1.2),
    ]
    band = [
        path("M-64 -7H64 M-64 7H64", "none", gold, 1.5),
        path("M-64 -4H64 M-64 4H64", "none", wax, 1),
    ]
    for x in range(-64, 65, 8):
        band.append(path(f"M{x - 2} 0 l2 -2 2 2 -2 2Z", wax))
    unit = [
        use("shoot", "translate(0 121)"),
        use("bud", "translate(32 78) scale(.58)"),
        use("bud", "translate(-38 79) scale(.55)"),
        use("shoot", "translate(64 137) rotate(180)"),
        use("band", "translate(0 129)"),
    ]
    stipple = [
        circle(-2.6, 0, 0.9, jade),
        circle(0, -2.4, 1.15, jade),
        circle(2.6, 0, 0.9, jade),
    ]
    defs = [
        motif("shoot", shoot),
        motif("bud", bud),
        motif("band", band),
        motif("spears", unit),
        motif("stipple", stipple),
    ]
    field = lattice("stipple", 32, 16, offset=(9, 6), stagger=16, extent=5)
    return defs, field + lattice("spears", 128, 256, offset=(26, -37), extent=265)


def cengkih(colors):
    field, ink, wax, coral, moss = colors
    clove = [
        path(
            "M-1 0 Q-6 -13 -4 -22 L-8 -30 Q-9 -32 -7 -33 L-3 -30 "
            "Q-7 -35 -4 -38 Q2 -42 5 -37 Q7 -34 4 -30 L9 -33 Q10 -30 7 -27 L3 -22 "
            "Q5 -12 1 0Z",
            coral,
            ink,
            1.7,
        ),
        path(
            "M-4 -31 Q0 -34 5 -31 M0 -2 L0 -24 M-2 -35 Q0 -37 2 -35", "none", wax, 1.1
        ),
    ]
    branch = [
        path(
            "M1 8 C4 -10 1 -19 -7 -34 C-15 -49 -19 -69 -16 -83 "
            "M-9 -38 Q-25 -35 -35 -48 M-15 -63 Q-4 -66 3 -78",
            "none",
            ink,
            2.8,
        ),
        path("M1 3 Q1 -15 -6 -27 M-12 -45 Q-18 -65 -16 -74", "none", wax, 0.95),
    ]
    for x, y, a, sc in [
        (-5, -27, 54, 0.7),
        (-9, -37, -44, 0.88),
        (-14, -54, 66, 0.67),
        (-15, -67, -40, 0.62),
    ]:
        branch.append(
            group(
                [petal(38, 12, moss, wax, field, ink)],
                f"translate({x} {y}) rotate({a}) scale({sc})",
            )
        )
    for x, y, a, sc in [(-16, -80, -9, 0.8), (-33, -46, -51, 0.72), (1, -76, 38, 0.62)]:
        branch.append(use("clove", f"translate({x} {y}) rotate({a}) scale({sc})"))
    stem = [use("branch", f"rotate({a}) scale(.80)") for a in (18, 108, 198, 288)]
    stem += [
        little_flower(4, 17, coral, ink, wax),
        little_flower(4, 9, wax, ink, field),
    ]
    filler = [little_flower(4, 6.4, coral, ink, wax)]
    for a in range(0, 360, 45):
        filler.append(group([circle(0, -10, 1.1, ink)], f"rotate({a})"))
    defs = [
        motif("clove", clove),
        motif("branch", branch),
        motif("plant", stem),
        motif("filler", filler),
    ]
    body = lattice("plant", 128, 128, offset=(48, 40), stagger=64, extent=110)
    body += lattice("filler", 128, 128, offset=(112, 38), stagger=64, extent=15)
    return defs, body


def buketan(colors):
    ink, pink, wax, leaf, red, shade = colors
    defs = [
        motif("leaf", [petal(36, 11, leaf, ink, wax, ink)]),
        motif("darkleaf", [petal(29, 9, shade, leaf, wax, ink, flip=True)]),
    ]
    bloom = []
    # Three rings of deliberately asymmetric engraved petals model a full bloom.
    for ring, (count, size, angle, fill) in enumerate(
        [(9, 29, 3, red), (8, 23, 21, pink), (6, 14, 9, red)]
    ):
        for i in range(count):
            L = size * (1 + 0.055 * math.sin(i * 2.17 + ring))
            d = (
                f"M0 -2 C{-L * 0.35:.2f} {-L * 0.25:.2f} {-L * 0.66:.2f} {-L * 0.72:.2f} {-L * 0.47:.2f} {-L * 0.90:.2f} "
                f"Q{-L * 0.31:.2f} {-L * 1.07:.2f} {-L * 0.12:.2f} {-L * 0.94:.2f} "
                f"Q{L * 0.03:.2f} {-L * 1.15:.2f} {L * 0.23:.2f} {-L * 0.98:.2f} "
                f"Q{L * 0.57:.2f} {-L * 1.01:.2f} {L * 0.51:.2f} {-L * 0.70:.2f} "
                f"Q{L * 0.50:.2f} {-L * 0.42:.2f} 0 -2Z"
            )
            veins = [
                path(d, fill, ink, 1.3),
                path(
                    f"M0 -4 Q{-L * 0.28:.2f} {-L * 0.48:.2f} {-L * 0.23:.2f} {-L * 0.83:.2f} "
                    f"M2 -5 Q{L * 0.21:.2f} {-L * 0.42:.2f} {L * 0.20:.2f} {-L * 0.71:.2f}",
                    "none",
                    wax if ring == 1 else pink,
                    0.8,
                ),
            ]
            bloom.append(group(veins, f"rotate({i * 360 / count + angle:.2f})"))
    bloom.append(circle(0, 0, 5.5, wax, ink, 1))
    for i in range(7):
        a = i * 2 * math.pi / 7
        bloom.append(circle(3.3 * math.cos(a), 3.3 * math.sin(a), 0.65, ink))
    defs += [
        motif("rose", bloom),
        motif("daisy", [little_flower(7, 12, wax, ink, pink)]),
    ]
    bouquet = [
        path(
            "M-8 82 C-7 58 -16 37 -5 13 C7 -11 9 -35 7 -54 "
            "M-9 71 C-21 43 -49 34 -63 10 Q-74 -6 -68 -29 "
            "M-8 65 C11 33 35 21 48 -11 Q57 -31 53 -45 "
            "M-5 51 C-1 18 -29 -13 -40 -35 Q-48 -50 -48 -59 "
            "M-7 54 C2 36 29 38 60 20 M-10 64 Q-45 53 -64 42",
            "none",
            leaf,
            3,
        ),
        path(
            "M-8 77 C-8 48 -10 37 -3 19 M11 32 Q37 13 46 -6 M-26 41 Q-49 28 -57 16",
            "none",
            wax,
            1.1,
        ),
    ]
    for x, y, a, sz, name in [
        (-9, 48, -64, 0.73, "leaf"),
        (-6, 35, 31, 0.68, "darkleaf"),
        (-6, 17, -54, 0.74, "leaf"),
        (5, -9, 42, 0.63, "leaf"),
        (-21, 46, -80, 0.65, "darkleaf"),
        (-34, 34, -9, 0.76, "leaf"),
        (-58, 14, -69, 0.76, "leaf"),
        (-64, 4, 12, 0.61, "darkleaf"),
        (-66, -8, -46, 0.51, "leaf"),
        (22, 27, 65, 0.81, "leaf"),
        (33, 12, -12, 0.73, "darkleaf"),
        (44, -4, 55, 0.78, "leaf"),
        (48, -15, -17, 0.52, "leaf"),
        (-21, -1, 7, 0.78, "darkleaf"),
        (-31, -17, -72, 0.72, "leaf"),
        (-43, -40, -62, 0.59, "leaf"),
        (37, 33, 42, 0.61, "darkleaf"),
        (56, 23, 72, 0.61, "leaf"),
        (-46, 50, -79, 0.56, "leaf"),
    ]:
        bouquet.append(use(name, f"translate({x} {y}) rotate({a}) scale({sz})"))
    for x, y, a, sz in [(7, -44, 9, 1.18), (-47, -51, -19, 0.72), (53, -38, 23, 0.60)]:
        bouquet.append(use("rose", f"translate({x} {y}) rotate({a}) scale({sz})"))
    for x, y, sz in [(-69, -29, 0.89), (58, 21, 0.7), (-61, 42, 0.59), (52, -60, 0.64)]:
        bouquet.append(use("daisy", f"translate({x} {y}) scale({sz})"))
    bouquet += [
        path(
            "M-9 60 Q-35 57 -30 67 Q-27 72 -11 64 Q4 58 11 65 Q11 72 -9 65 "
            "M-11 65 Q-19 73 -24 77 M-9 65 Q-1 71 2 79",
            "none",
            pink,
            2.4,
        ),
        circle(-10, 64, 2, wax),
    ]
    defs.append(motif("spray", bouquet))
    st = [
        path("M-7 12 Q-6 4 -2 1 Q4 -6 9 -8", "none", shade, 1.3),
        use("darkleaf", "translate(-4 4) rotate(-54) scale(.34)"),
        use("daisy", "translate(10 -8) scale(.43)"),
    ]
    reserve = [
        path(
            "M0 -1 Q-3 -4 -6 -3 Q-7 -1 -5 0 Q-2 2 0 -1Z M2 -2 Q1 -5 4 -7 Q6 -6 5 -4Z",
            shade,
        ),
        circle(1, 2, 0.8, leaf),
    ]
    defs += [motif("scatter", st), motif("seed", reserve)]
    body = lattice("seed", 32, 32, offset=(16, 6), stagger=16, extent=9)
    body += lattice("spray", 256, 128, offset=(65, 50), stagger=128, extent=110)
    body += lattice("scatter", 128, 128, offset=(109, 115), stagger=64, extent=24)
    return defs, body


def mega(colors):
    ground, blue, slate, pale, wax, shadow = colors
    # The broad closed profile has notches as well as lobes. Progressively
    # offset ink strokes build the nested contours around the same silhouette.
    contour = (
        "M-120 14 C-92 13 -76 6 -57 -8 C-68 -7 -72 -8 -78 -11 "
        "C-65 -13 -55 -18 -46 -25 C-48 -17 -43 -15 -34 -18 "
        "C-11 -29 -3 -48 16 -47 C31 -47 34 -34 28 -27 "
        "C25 -23 22 -23 20 -24 C27 -22 32 -23 43 -30 "
        "C67 -45 80 -45 94 -41 C80 -39 71 -31 65 -23 "
        "C77 -29 87 -28 95 -25 C83 -23 74 -16 66 -8 "
        "C89 -18 105 -17 119 -12 C106 -10 96 -3 81 3 "
        "C65 10 53 10 40 8 C30 7 22 10 10 18 C-6 30 -21 36 -32 32 "
        "C-44 28 -42 20 -38 15 C-44 14 -52 18 -61 23 C-78 31 -94 33 -106 28 "
        "C-93 27 -82 23 -73 16 C-91 21 -108 19 -120 14Z"
    )
    cloud = []
    for color, width in [
        (shadow, 18),
        (wax, 15),
        (blue, 12),
        (pale, 9),
        (blue, 5.5),
        (ground, 2.1),
    ]:
        cloud.append(path(contour, blue, color, width))
    ribbons = []
    for transform, fill, line, width in [
        ("translate(-1 0) scale(.86 .82)", slate, ground, 2.4),
        ("translate(-2 -1) scale(.72 .66)", pale, blue, 2.4),
        ("translate(-2 -1) scale(.59 .51)", slate, wax, 2.2),
        ("translate(-3 -2) scale(.43 .36)", blue, ground, 2.4),
    ]:
        ribbons.append(group([path(contour, fill, line, width)], transform))
    cloud.append('<g clip-path="url(#silhouette)">' + "".join(ribbons) + "</g>")
    cloud += [
        path(
            "M-41 5 Q-23 1 -11 -9 Q-4 -17 2 -18 Q7 -17 3 -13 "
            "Q16 -17 22 -19 M-20 7 Q-4 1 4 -4 Q12 -7 21 -6",
            "none",
            pale,
            1.05,
        )
    ]
    whorl = [
        path(
            "M-36 6 Q-22 5 -12 -3 C-3 -11 2 -13 5 -11 Q11 -8 3 -3 "
            "Q8 -3 15 -7 Q23 -12 32 -10 Q21 -6 16 0 Q7 9 -1 7 Q-6 6 -4 3 "
            "Q-19 13 -33 11 Q-25 10 -19 6Z",
            shadow,
            slate,
            1.45,
        ),
        path("M-16 4 Q-7 0 1 -7 M-4 7 Q6 2 12 1", "none", pale, 1),
    ]
    defs = [
        '<clipPath id="silhouette">' + path(contour, ground) + "</clipPath>",
        motif("cloud", cloud),
        motif("whorl", whorl),
    ]
    body = lattice("cloud", 256, 128, offset=(39, 34), stagger=128, extent=140)
    body += lattice("whorl", 128, 128, offset=(61, 95), stagger=64, extent=42)
    return defs, body


def lasem(colors):
    red, wax, ink, rose, slate = colors
    beads = [path("M0 2 Q-1 -14 2 -39", "none", wax, 1.9)]
    for i in range(6):
        level = -3 - i * 5.6
        reach = 10.8 - i * 1.25
        for side in (-1, 1):
            y = level - (2 if side == -1 else 0)
            x = side * reach
            beads += [
                path(f"M0 {y + 2} Q{x / 2} {y + 2} {x} {y - 4}", "none", wax, 1.3),
                circle(x, y - 4, 3.3 - i * 0.22, rose if i % 2 else wax, ink, 0.9),
                circle(x - 0.6, y - 4.9, 0.8, wax),
            ]
    beads.append(circle(2, -40, 2.3, wax, ink, 1))
    spray = [
        path(
            "M-24 61 C-5 44 -15 13 4 -7 S29 -42 24 -61 M-9 28 Q-31 22 -35 1 M3 -6 Q-10 -16 -13 -38 M13 -18 Q39 -21 43 -37",
            "none",
            ink,
            4.6,
        ),
        path(
            "M-24 61 C-5 44 -15 13 4 -7 S29 -42 24 -61 M-9 28 Q-31 22 -35 1 M3 -6 Q-10 -16 -13 -38 M13 -18 Q39 -21 43 -37",
            "none",
            wax,
            2,
        ),
    ]
    for x, y, a, scale in [
        (24, -59, -8, 0.92),
        (-13, -36, -27, 0.72),
        (43, -36, 37, 0.70),
        (-35, 1, -48, 0.78),
        (-9, 24, 46, 0.74),
        (-17, 47, -62, 0.59),
        (9, -12, 9, 0.52),
    ]:
        spray.append(use("beads", f"translate({x} {y}) rotate({a}) scale({scale})"))
    for x, y, a in [(-16, 41, 66), (5, -8, -62), (16, -28, 56)]:
        spray.append(
            group(
                [petal(27, 6.5, slate, red, wax, ink)],
                f"translate({x} {y}) rotate({a})",
            )
        )
    ripple = [
        path("M-9 1 Q-3 -5 2 -2 T9 -3", "none", rose, 1.3),
        circle(-7, 5, 0.95, wax),
        circle(-3, 3, 0.7, wax),
    ]
    defs = [motif("beads", beads), motif("spray", spray), motif("ripple", ripple)]
    return defs, (
        lattice("ripple", 32, 32, stagger=16, extent=11)
        + lattice("spray", 128, 128, offset=(49, 71), stagger=64, extent=108)
    )


def nitik(colors):
    ground, wax, umber, gold, bark = colors

    # Assemble each figure on a square grid, preserving space between canting marks.
    def dot(x, y, width, ink):
        return path(
            f"M{x - width / 2:.2f} {y - width / 2:.2f}h{width:.2f}v{width:.2f}h{-width:.2f}Z",
            ink,
        )

    flower = []
    for row in range(-7, 8):
        for col in range(-7, 8):
            major, minor = sorted((abs(row), abs(col)), reverse=True)
            ink = None
            if major == 0 or (major == 2 and minor < 2):
                ink = gold
            elif (2 < major <= 6 and minor == 0) or (
                major in (3, 4, 5) and minor == major
            ):
                ink = wax
            elif (3 <= major <= 7 and minor == 1 and major != 5) or (
                3 <= major <= 5 and minor == major - 1
            ):
                ink = umber
            elif major == 7 and minor in (0, 3) or major == 6 and minor == 6:
                ink = gold
            elif major == 3 and minor == 2:
                ink = bark
            if ink:
                flower.append(
                    dot(col * 6.25, row * 6.25, 3.25 if ink == umber else 4.1, ink)
                )
    diamond = []
    for row in range(-4, 5):
        for col in range(-4, 5):
            radius = abs(col) + abs(row)
            if radius in (0, 2, 4):
                diamond.append(
                    dot(col * 5.4, row * 5.4, 3.6, wax if radius == 2 else gold)
                )
    ends = [
        dot(-4, 0, 2.8, umber),
        dot(0, -4, 2.8, umber),
        dot(4, 0, 2.8, umber),
        dot(0, 4, 2.8, umber),
    ]
    defs = [motif("nitik", flower), motif("diamond", diamond), motif("mark", ends)]
    body = lattice("mark", 32, 32, offset=(13, 13), extent=8)
    body += lattice("nitik", 128, 128, offset=(25, 25), stagger=64, extent=52)
    body += lattice("diamond", 128, 128, offset=(89, 25), stagger=64, extent=26)
    body += lattice("diamond", 128, 128, offset=(57, 89), stagger=64, extent=26)
    return defs, body


def gentongan(colors):
    blue, red, wax, ochre, teal = colors
    leaf = [
        path(
            "M0 0 C-6 -15 -20 -20 -18 -34 L-13 -31 Q-23 -50 -17 -62 L-12 -57 Q-16 -75 0 -92 Q0 -78 9 -70 L8 -76 Q22 -59 17 -46 L21 -48 Q24 -28 13 -18 Q5 -10 0 0Z",
            red,
            wax,
            2,
        ),
        path("M0 -3 C7 -26 -11 -52 -1 -83", "none", blue, 2.8),
    ]
    for i in range(7):
        y = -13 - i * 8.2
        x = 2.4 * math.sin(i * 0.83)
        size = 12 * math.sin((i + 0.7) * math.pi / 8) + 2
        for side in (-1, 1):
            end = x + side * size
            leaf += [
                path(
                    f"M{x:.1f} {y:.1f} Q{end:.1f} {y - 4:.1f} {end:.1f} {y - 13:.1f}",
                    "none",
                    wax,
                    1.15,
                ),
                circle((x + end) * 0.5, y - 6.4, 1.05, ochre),
            ]
    stem = [
        path(
            "M-35 61 C-4 42 18 18 28 -20 Q31 -42 21 -56 M-14 45 Q-38 31 -37 5 M4 25 Q20 41 40 29",
            "none",
            wax,
            3.2,
        ),
        use("leaf", "translate(-2 32) rotate(-38) scale(.76)"),
        use("leaf", "translate(27 -17) rotate(9) scale(.89)"),
        use("leaf", "translate(28 -29) rotate(60) scale(.55)"),
        use("leaf", "translate(-34 13) rotate(-61) scale(.49)"),
        use("leaf", "translate(33 31) rotate(62) scale(.56)"),
    ]
    for x, y, a in [(16, 2, 65), (-20, 39, -85), (22, -8, -34)]:
        stem.append(
            group(
                [petal(33, 10, teal, blue, ochre, wax)],
                f"translate({x} {y}) rotate({a})",
            )
        )
    bud = [little_flower(5, 9, ochre, blue, wax), circle(0, 0, 2, red)]
    lines = [
        path("M-6 3 Q2 2 4 -5 M-2 6 Q6 5 8 -2", "none", teal, 1.25),
        circle(-7, 6, 0.9, ochre),
    ]
    defs = [
        motif("leaf", leaf),
        motif("stem", stem),
        motif("flower", bud),
        motif("rills", lines),
    ]
    return defs, (
        lattice("rills", 32, 32, offset=(12, 7), stagger=16, extent=11)
        + lattice("stem", 128, 128, offset=(43, 67), stagger=64, extent=120)
        + lattice("flower", 128, 128, offset=(108, 74), stagger=64, extent=12)
    )


def block_batik(colors):
    sand, indigo, red, wax, leaf = colors
    blade = [
        path(
            "M0 -6 C-6 -13 -20 -16 -21 -29 Q-22 -39 -14 -47 Q-8 -51 0 -58 Q8 -51 14 -47 Q22 -39 21 -29 C20 -16 6 -13 0 -6Z",
            red,
            wax,
            2.6,
        ),
        path(
            "M0 -8 Q-15 -24 -12 -32 Q-10 -40 0 -49 Q10 -39 12 -31 Q15 -23 0 -8Z",
            indigo,
            wax,
            1.8,
        ),
        path("M0 -16 V-40 M0 -25 l-5 -7 M0 -22 l6 -9", "none", wax, 1.4),
    ]
    corner = [
        path("M0 -17 Q4 -6 17 0 Q5 4 0 17 Q-5 5 -17 0 Q-5 -5 0 -17Z", leaf, wax, 2),
        path("M0 -8 l8 8 -8 8 -8 -8Z", indigo),
        circle(0, 0, 2, wax),
    ]
    pieces = []
    for a in (0, 90, 180, 270):
        pieces += [
            use("petal", f"rotate({a})"),
            group(
                [
                    path("M9 -11 Q21 -35 44 -44 Q35 -20 9 -11Z", leaf, wax, 2),
                    path("M12 -13 Q26 -26 37 -37", "none", indigo, 1.5),
                ],
                f"rotate({a})",
            ),
        ]
    pieces += [
        circle(0, 0, 8, indigo, wax, 2.3),
        little_flower(4, 5.2, sand, indigo, red),
    ]
    defs = [motif("petal", blade), motif("flower", pieces), motif("corner", corner)]
    return defs, (
        lattice("flower", 128, 128, offset=(32, 32), extent=63)
        + lattice("corner", 128, 128, offset=(96, 96), extent=20)
    )


def awan_larat(colors):
    jade, gold, cream, fern, bark = colors
    spine = "M0 0 C34 -25 62 -28 94 -5 S156 28 192 8 S232 18 256 0"
    turns = (
        "M40 -17 C60 -48 99 -55 120 -34 C139 -13 114 3 104 -11 Q99 -20 109 -23 "
        "M160 17 C183 41 225 48 237 24 Q243 12 232 12 M186 11 Q199 -17 216 -22"
    )
    # Curves cross the ends of the 256-unit band with the same tangent.
    scroll = [
        path(spine, "none", gold, 6),
        path(spine, "none", cream, 1.3),
        path(turns, "none", gold, 3.8),
        path(turns, "none", cream, 0.9),
    ]
    folded = [
        path(
            "M0 0 Q2 -14 16 -22 Q24 -26 28 -35 C30 -21 25 -5 14 -3 Q7 -2 0 0Z",
            fern,
            gold,
            1.6,
        ),
        path("M3 -1 Q14 -10 25 -26", "none", cream, 1.1),
    ]
    for x, y, angle, sc in [
        (22, -13, -69, 0.70),
        (45, -23, -21, 0.88),
        (74, -45, 53, 0.58),
        (101, -45, 102, 0.67),
        (130, 13, 87, 0.82),
        (151, 17, 12, 0.65),
        (189, 13, -30, 0.8),
        (215, -22, 28, 0.70),
        (224, 39, 144, 0.68),
        (250, 4, 50, 0.58),
    ]:
        scroll.append(use("leaf", f"translate({x} {y}) rotate({angle}) scale({sc})"))
    scroll.append(
        group([little_flower(5, 7.7, gold, jade, cream)], "translate(110 -23)")
    )
    borders = [path("M0 0 H256", "none", bark, 1.3), path("M0 4 H256", "none", gold, 1)]
    for x in range(4, 256, 8):
        borders.append(circle(x, 2, 0.7, cream))
    defs = [
        motif("leaf", folded),
        motif("scroll", scroll),
        motif("reverse", [use("scroll", "translate(256 0) scale(-1 -1)")]),
        motif("hem", borders),
    ]
    return defs, (
        lattice("scroll", 256, 256, offset=(0, 61), extent=275)
        + lattice("reverse", 256, 256, offset=(0, 189), extent=275)
        + lattice("hem", 256, 128, offset=(0, 124), extent=258)
    )


def sidomukti(colors):
    field, soga, cream, bark, gold = colors
    frame = [
        path("M0 -61 L61 0 0 61 -61 0Z", "none", gold, 2),
        path("M0 -55 L55 0 0 55 -55 0Z", "none", bark, 1.5),
    ]
    wing = [
        path(
            "M0 6 C-5 -8 -32 -31 -34 -15 Q-34 0 -17 7 Q-31 3 -25 17 Q-18 27 -7 18Z",
            soga,
            cream,
            1.6,
        ),
        path(
            "M-1 9 Q-16 -10 -29 -15 Q-27 -3 -9 6 M-12 9 Q-21 9 -23 15",
            "none",
            field,
            1.4,
        ),
        circle(-25, -10, 2.1, gold),
        circle(-18, -5, 1.3, cream),
        circle(-17, 15, 1.7, gold),
    ]
    butterfly = [
        use("wing", "scale(1)"),
        use("wing", "scale(-1 1)"),
        path("M0 17 Q-3 8 0 -5 Q3 6 0 17Z", cream),
        path("M0 -4 Q-2 -11 -6 -12 M0 -4 Q2 -11 6 -12", "none", gold, 1.3),
    ]
    tree = [
        path("M-14 29 Q-2 19 -2 1 V-26 Q1 -31 3 -26 V1 Q3 20 14 29Z", soga, gold, 1.2)
    ]
    for side in (-1, 1):
        half = [
            path(
                "M0 14 Q-18 10 -21 -3 M0 3 Q-11 -5 -15 -15 M0 -8 Q-7 -14 -8 -21",
                "none",
                cream,
                1.8,
            )
        ]
        for x, y in [(-21, -3), (-15, -15), (-8, -21), (-12, 8)]:
            half.append(path(f"M{x} {y}q-9 -3 -8 -11q9 2 8 11Z", soga, gold, 1))
        tree.append(group(half, f"scale({side} 1)"))
    tree += [
        path("M0 -21 Q-9 -28 0 -37 Q9 -29 0 -21Z", gold, cream, 1),
        path("M-16 30 Q0 25 16 30", "none", cream, 1.5),
    ]
    ukel = [
        path("M-6 4 Q-1 -6 4 -4 Q9 -2 5 2 Q1 5 1 0", "none", bark, 1.45),
        circle(-4, -2, 0.9, gold),
    ]
    defs = [
        motif("frame", frame),
        motif("wing", wing),
        motif("butterfly", butterfly),
        motif("tree", tree),
        motif("ukel", ukel),
    ]
    body = lattice("ukel", 16, 16, offset=(4, 7), stagger=8, extent=10)
    body += lattice("frame", 128, 64, offset=(32, 28), stagger=64, extent=65)
    body += lattice("tree", 128, 128, offset=(32, 28), extent=42)
    body += lattice("butterfly", 128, 128, offset=(96, 92), extent=42)
    return defs, body


DRAWINGS = {
    "parang-kusumo": parang,
    "kawung-beton": kawung,
    "pucuk-rebung": pucuk,
    "bunga-cengkih": cengkih,
    "peranakan-buketan": buketan,
    "mega-mendung": mega,
    "lasem-batik": lasem,
    "batik-tulis-nitik": nitik,
    "madura-gentongan": gentongan,
    "malaysian-block-batik": block_batik,
    "awan-larat": awan_larat,
    "sidomukti": sidomukti,
}


def render_svg(study):
    definitions, field = DRAWINGS[study["id"]](study["palette"])
    desc = study["description"] + " " + study["credit"] + "."
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
        f'width="{RASTER}" height="{RASTER}" viewBox="0 0 {SIDE} {SIDE}" '
        'stroke-linecap="round" stroke-linejoin="round">\n'
        f"<title>{html.escape(study['name'])} · {html.escape(study['accession'])}</title>\n"
        f"<desc>{html.escape(desc)}</desc>\n<defs>{''.join(definitions)}</defs>\n"
        f'<rect width="{SIDE}" height="{SIDE}" fill="{study["palette"][0]}"/>\n'
        + "\n".join(field)
        + "\n</svg>\n"
    )


def rasterize(svg_path):
    png_path = svg_path.with_suffix(".png")
    try:
        import cairosvg
    except ImportError:
        inkscape = shutil.which("inkscape")
        if not inkscape:
            raise SystemExit("To rebuild PNGs, install CairoSVG or Inkscape.")
        subprocess.run(
            [
                inkscape,
                str(svg_path),
                "--export-type=png",
                f"--export-filename={png_path}",
            ],
            check=True,
        )
    else:
        cairosvg.svg2png(
            url=str(svg_path),
            write_to=str(png_path),
            output_width=RASTER,
            output_height=RASTER,
        )


if __name__ == "__main__":
    catalog_file = ARCHIVE / "catalog.json"
    records = json.loads(catalog_file.read_text(encoding="utf-8"))
    for record in records:
        svg_file = ARCHIVE / (record["id"] + ".svg")
        svg_file.write_text(render_svg(record), encoding="utf-8")
        rasterize(svg_file)
        record["sha256"] = hashlib.sha256(
            svg_file.with_suffix(".png").read_bytes()
        ).hexdigest()
    catalog_file.write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
