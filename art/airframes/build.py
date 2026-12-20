"""Blender 4.3. Run from the project root. See README.md for export commands."""

import sys, json, math
from pathlib import Path
from math import pi, sin, cos, sqrt, radians
import bpy, bmesh

sys.dont_write_bytecode = True
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from profiles import jets, vintage

fleet = json.loads((HERE / "fleet.json").read_text())
OUT = HERE.parents[1] / "public" / "aircraft"
SOURCE = OUT / "source"
for path in [OUT, SOURCE]:
    path.mkdir(exist_ok=True, parents=True)
bpy.context.preferences.filepaths.save_version = 0


# Drafting coordinates: lateral, longitudinal (nose negative), vertical.
def xyz(v):
    return (v[0], -v[1], v[2])


def rgb(code):
    return tuple((int(code[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


def mat(code):
    if code not in palette:
        m = bpy.data.materials.new("Finish." + code)
        m.diffuse_color = (*rgb(code), 1)
        m.metallic = 0.68 if code in (steel, titanium) else 0.28 if code == glass else 0.12
        m.roughness = 0.12 if code == glass else 0.38 if code in (steel, titanium) else 0.59
        m.use_nodes = True
        shader = m.node_tree.nodes.get("Principled BSDF")
        for k, v in [("Base Color", m.diffuse_color), ("Metallic", m.metallic), ("Roughness", m.roughness)]:
            shader.inputs[k].default_value = v
        if code == canopy:
            shader.inputs["Alpha"].default_value = 0.44
            shader.inputs["Roughness"].default_value = 0.14
            m.surface_render_method = "BLENDED"
            m.use_backface_culling = True
        palette[code] = m
    return palette[code]


steel = "64707a"
titanium = "453f3c"
black = "121a21"
glass = "244356"
canopy = "235173"
seal = "2b333b"
gold = "de9739"
red = "c0382c"
white = "e2e6df"


def shade(c, f):
    return "".join("%02x" % min(255, int(int(c[i : i + 2], 16) * f)) for i in (0, 2, 4))


# A mesh for each editable assembly. Subparts keep their material boundaries.
def geom(group, verts, faces, colour, smooth=True):
    vs, fs, cs, ss = parts.setdefault(group, ([], [], [], []))
    offset = len(vs)
    vs.extend(verts)
    fs.extend(tuple(i + offset for i in f) for f in faces)
    cs.extend(colour if isinstance(colour, list) else [colour] * len(faces))
    ss.extend([smooth] * len(faces))


def rings(group, rows, c, smooth=True, caps=True):
    n = len(rows[0])
    faces = []
    cols = []
    for j in range(len(rows) - 1):
        for i in range(n):
            a = j * n + i
            b = j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
            cols.append(c(j, i) if callable(c) else c)
    if caps:
        faces.extend([tuple(reversed(range(n))), tuple(range((len(rows) - 1) * n, len(rows) * n))])
        cols.extend((cols[0], cols[-1]))
    geom(group, [v for row in rows for v in row], faces, cols, smooth)


def power(v, k):
    return math.copysign(abs(v) ** k, v)


def loft(group, stations, c, x=0, n=36, k=1, smooth=True, caps=True):
    rows = []
    for y, z, r, h, *extra in stations:
        cx = extra[0] if extra else x
        rows.append(
            [
                (
                    cx + max(r, 0.002) * power(cos(i * 2 * pi / n), k),
                    y,
                    z + max(h, 0.002) * power(sin(i * 2 * pi / n), k),
                )
                for i in range(n)
            ]
        )
    rings(group, rows, c, smooth, caps)


def rod(g, a, b, r, c, n=8, r2=None):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    rings(
        g,
        [
            [tuple(p + rad * (u * cos(i * 2 * pi / n) + v * sin(i * 2 * pi / n))) for i in range(n)]
            for p, rad in [(a, r), (b, r if r2 is None else r2)]
        ],
        c,
    )


def line(g, pts, r, c):
    for a, b in zip(pts, pts[1:]):
        rod(g, a, b, r, c, 6)


def sheet(g, pts, c):
    geom(g, pts, [tuple(range(len(pts)))], c, False)


def cube(g, x, y, z, w, l, h, c):
    rings(
        g,
        [
            [(x + a * w / 2, y + b * l / 2, z + d * h / 2) for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
            for d in [-1, 1]
        ],
        c,
        False,
    )


def oval(g, x, y, z, w, l, h, c, n=20):
    loft(
        g,
        [(y - l * cos(i * pi / 14), z, w * sin(i * pi / 14), h * sin(i * pi / 14)) for i in range(15)],
        c,
        x,
        n,
    )


def band(g, x, y, z, w, h, t, c, k=1):
    loft(g, [(y - t / 2, z, w, h), (y + t / 2, z, w, h)], c, x, 36, k, caps=False)


def emblem(g, x, y, z, r, style):
    def disk(rad, colour, dz):
        sheet(
            g, [(x + rad * cos(i * pi / 18), y + rad * sin(i * pi / 18), z + dz) for i in range(36)], colour
        )

    if style == "jp":
        disk(r, white, 0)
        disk(0.93 * r, red, 0.006)
        return
    c = "27384a" if style == "us" else red
    if style != "ru":
        cube(g, x, y, z, 3.25 * r, 0.53 * r, 0.009, c)
        cube(g, x, y, z + 0.006, 3.12 * r, 0.28 * r, 0.008, white if style == "us" else gold)
    if style == "us":
        disk(r, c, 0.014)
    for size, colour, dz in [
        (1, white if style == "ru" else gold, 0),
        (0.88, red if style != "us" else white, 1),
    ]:
        if style == "us" and size == 1:
            continue
        pts = [
            (
                x + r * size * (1 if i % 2 == 0 else 0.425) * sin(i * pi / 5),
                y - r * size * (1 if i % 2 == 0 else 0.425) * cos(i * pi / 5),
                z + 0.02 + dz * 0.008,
            )
            for i in range(10)
        ]
        for i in range(10):
            sheet(g, [(x, y, z + 0.02 + dz * 0.008), pts[i], pts[(i + 1) % 10]], colour)


def wing(g, sections, c, side, insignia=False):
    # Sections are authored at structural breaks. Preserve dihedral, washout and sweep.
    def sample(t):
        j = next((j for j in range(1, len(sections)) if sections[j][0] >= t), len(sections) - 1)
        a, b = sections[j - 1], sections[j]
        return tuple(v + (w - v) * (t - a[0]) / (b[0] - a[0]) for v, w in zip(a, b))

    def point(t, u, upper=1, dz=0):
        _, x, y, end, z, thick = sample(t)
        v = sqrt(max(0, 4 * u * (1 - u))) * (1 - 0.68 * u)
        return (side * x, y + (end - y) * u, z + thick * (upper * v + 0.085 * sin(pi * u)) + dz)

    cuts = sorted(set([s[0] for s in sections] + [0.25, 0.38, 0.52, 0.65, 0.74, 0.85, 0.95]))
    n = 48
    rows = [
        [point(t, (1 - cos(i * 2 * pi / n)) / 2, 1 if i <= n // 2 else -1) for i in range(n)] for t in cuts
    ]

    def finish(j, i):
        if i >= 24:
            return belly
        if i >= 17:
            return shade(c, 0.89)
        if i < 3:
            return shade(c, 1.07)
        if camouflage and 1 < j < len(cuts) - 2 and (j + i // 6) % 4 == 0:
            return shade(c, 0.855)
        return c

    rings(g, rows, finish)
    for u in [0.125, 0.802]:
        line(g, [point(t, u, 1, 0.004) for t in cuts], 0.009 if insignia else 0.006, trim)
    if insignia and not prop and "stealth" not in layout:
        for fraction in [0.55, 0.77, 0.38, 0.91]:
            t = (fraction * B * 0.5 - sections[0][1]) / (B * 0.5 - sections[0][1])
            x, y, z = point(t, 0.36, -1)
            rail = g if g.startswith("Sweep") else "Rails"
            loft(
                rail,
                [
                    (y - 0.73, z - 0.23, 0.032, 0.04),
                    (y - 0.37, z - 0.135, 0.06, 0.19),
                    (y + 0.51, z - 0.121, 0.065, 0.23),
                    (y + 0.75, z - 0.22, 0.023, 0.05),
                ],
                trim,
                x,
                n=10,
                k=0.51,
            )
            cube(rail, x, y, z - 0.31, 0.12, 1.56, 0.07, steel)
            mounts.append([x, z - 0.445, y])
    for t in [0.33, 0.51, 0.625, 0.83] if insignia else [0.56]:
        line(g, [point(t, u, 1, 0.003) for u in [0.03, 0.125, 0.26, 0.435, 0.635, 0.802, 0.96]], 0.006, trim)
    if insignia:
        # Recessed aileron hinges, spoiler covers, inspection ports and fasteners.
        for left, right in [(0.125, 0.49), (0.512, 0.785), (0.81, 0.96)]:
            edge = 0.733 if prop else 0.689
            border = [point(left + (right - left) * i / 8, edge, 1, 0.009) for i in range(9)]
            line(g, [point(left, 0.976, 1, 0.009), *border, point(right, 0.976, 1, 0.009)], 0.011, seal)
            for i in range(1, 8):
                x, y, z = point(left + (right - left) * i / 8, edge - 0.024, 1, 0.011)
                rod(g, (x, y, z - 0.007), (x, y, z + 0.004), 0.014, steel, 6)
        for station in [0.28, 0.43, 0.566]:

            def panel(angle, scale):
                return point(
                    station + 0.019 * scale * cos(angle), 0.41 + 0.045 * scale * sin(angle), 1, 0.011
                )

            for j in range(16):
                a, b = pi * j / 8, pi * (j + 1) / 8
                sheet(g, [panel(a, 0.84), panel(a, 1), panel(b, 1), panel(b, 0.84)], trim)
        if not prop:
            for station in [0.19, 0.27]:
                corners = [
                    (station, 0.515),
                    (station + 0.07, 0.515),
                    (station + 0.07, 0.644),
                    (station, 0.644),
                    (station, 0.515),
                ]
                line(g, [point(t, u, 1, 0.009) for t, u in corners], 0.008, trim)
        x, y, z = point(0.704, 0.415, 1, 0.018)
        emblem(g, x, y, z, min(0.049 * B, (sample(0.704)[3] - sample(0.704)[2]) * 0.265), nation)
        for t in [0.38, 0.65, 0.86]:
            x, y, z = point(t, 0.84, -1)
            oval(g, x, y, z, 0.051, 0.31, 0.067, trim, 12)
        x, y, z = point(0.986, 0.21)
        oval(g, x, y, z, 0.061, 0.128, 0.052, red if side < 0 else "27a883", 12)
        if name in ["歼-15", "Su-33", "F-18", "F-18C", "F4F", "SBD"]:
            line(g, [point(0.65, u, 1, 0.014) for u in [0.01, 0.2, 0.35, 0.58, 0.8, 0.98]], 0.018, steel)


def fin(x, z, start, top, back, end, H, cant, side):
    angle = radians(cant)
    g = "Fin_" + str(side)

    def f(t, u, d):
        return (
            x + side * (H * t * sin(angle) + d),
            start + (top - start) * t + u * ((end - start) * (1 - t) + (back - top) * t),
            z + H * t * cos(angle),
        )

    rows = []
    for t in [0, 0.28, 0.56, 0.78, 0.9, 0.95, 1]:
        rows.append(
            [f(t, (1 - cos(i * pi / 12)) / 2, 0.086 * (1 - 0.7 * t) * sin(i * pi / 12)) for i in range(24)]
        )
    rings(g, rows, lambda j, i: trim if j == 5 or i in (9, 10, 11, 12, 13, 14) else skin)
    for face in [-1, 1]:
        line(g, [f(t, 0.805, face * 0.065 * (1 - 0.7 * t)) for t in [0.15, 0.95]], 0.009, seal)
        # Squadron colour slash and individually built serial digits.
        for t in [0.82, 0.85]:
            line(
                g,
                [f(t, u, face * 0.051) for u in [0.09, 0.45, 0.89]],
                0.021,
                red if nation in ["ru", "cn"] else white,
            )
        digits = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"]
        bars = [
            (0, 1, 1, 1),
            (1, 1, 1, 0.5),
            (1, 0.5, 1, 0),
            (0, 0, 1, 0),
            (0, 0, 0, 0.5),
            (0, 0.5, 0, 1),
            (0, 0.5, 1, 0.5),
        ]
        for j, num in enumerate(str(201 + index)):
            for a in digits[int(num)]:
                x1, y1, x2, y2 = bars[ord(a) - 97]

                def letter(u, v):
                    return f(
                        0.57 + 0.165 * v,
                        0.49 - side * face * ((j - 1) * 0.127 + (u - 0.5) * 0.083),
                        face * 0.068,
                    )

                rod(g, letter(x1, y1), letter(x2, y2), 0.014, seal if not prop else white, 5)


def cabin(a, b, h, w, tall, frames, facet=False):
    g = "Cockpit"
    stations = [
        (0, 0.04, 0.03),
        (0.09, 0.61, 0.42),
        (0.24, 0.87, 0.86),
        (0.39, 0.98, 1),
        (0.56, 1, 0.98),
        (0.75, 0.93, 0.84),
        (0.91, 0.7, 0.51),
        (1, 0.28, 0.12),
    ]

    def arc(t, r, v, angle, extra=0):
        return ((r * w + extra) * cos(angle), a + t * (b - a), h + (v * tall + extra) * sin(angle))

    n = 4 if facet else 24
    rings(
        g,
        [[arc(t, r, v, i * pi / n) for i in range(n + 1)] for t, r, v in stations],
        lambda j, i: canopy if i < n else seal,
        not facet,
    )
    # Cockpit tub, instrument coaming, harness and helmet below the glazing.
    crew = "Flight_deck"
    dual = "tandem" in layout or name in ["F-4", "SBD", "D3A", "E13A"]
    wide = name in ["B-17", "G4M", "PBY"]
    cube(crew, 0, a + 0.505 * (b - a), h + tall * 0.238, 1.18 * w, 0.55 * (b - a), 0.134, seal)
    seats = (
        [(0, 0.355), (0, 0.641)] if dual else [(-w * 0.32, 0.47), (w * 0.32, 0.47)] if wide else [(0, 0.456)]
    )
    for x, t in seats:
        y = a + t * (b - a)
        z = h + tall * (0.601 if t < 0.6 else 0.57)
        r = min(0.154, w * 0.302, tall * 0.24)
        cube(crew, x, y + r * 1.2, z - 0.102, r * 2.32, 0.124, 0.402, black)
        cube(crew, x, y + r * 1.21, z + 0.056, r * 1.58, 0.136, 0.131, trim)
        oval(crew, x, y, z - 0.218, r * 1.55, r, 0.16, "4a5140", 12)
        oval(crew, x, y, z, r, r * 1.1, r * 1.15, "816743" if prop else "bdc5c4", 16)
        oval(crew, x, y - r * 0.69, z + 0.006, r * 0.96, r * 0.56, r * 0.625, black, 12)
        for side in [-1, 1]:
            rod(
                crew,
                (x + side * r, y + 0.039, z - 0.112),
                (x + side * r * 0.55, y - r, z - 0.268),
                0.027,
                "b39f6c",
            )
        cube(crew, x, y - r * 1.85, z - 0.18, 2 * r, 0.108, 0.146, black)
    for j in frames:
        t, r, v = stations[j]
        line(g, [arc(t, r, v, i * pi / n, 0.012) for i in range(n + 1)], 0.022, trim)
    for s in [-1, 1]:
        line(g, [(s * r * w, a + t * (b - a), h) for t, r, v in stations], 0.032, seal)
        rod(
            g,
            (s * w * 0.76, a + 0.25 * (b - a), h - 0.095),
            (s * w * 0.76, a + 0.67 * (b - a), h - 0.095),
            0.018,
            gold,
        )
    if prop or facet:
        for theta in [0.56, pi / 2, pi - 0.56] if prop else [pi / 2]:
            line(g, [arc(t, r, v, theta, 0.012) for t, r, v in stations], 0.026, skin)
    if prop:
        mast = b - 0.14
        rod("Aerial", (0, mast, h - 0.12), (0, mast + 0.13, h + tall + 0.34), 0.026, trim)
        rod(
            "Aerial",
            (0, mast + 0.13, h + tall + 0.34),
            (0, L * 0.422, vintage[name][3] + spec["plan"]["fin"] * 0.965),
            0.009,
            seal,
        )


def jet():
    global skin, trim, belly, camouflage, nation
    nose, ca, cb, w, duct, inlet, offset, r, plan, tail, vert, cant, skin, radome = jets[name]
    nation = "cn" if index < 10 else "us" if index < 20 else "ru"
    trim = shade(skin, 0.67)
    belly = shade(skin, 1.12)
    camouflage = nation == "ru" or name in ["歼-11", "歼-15", "F-4", "F-22"]
    stealth = "stealth" in layout
    tunnel = duct == "tunnel"
    cone = duct == "cone"
    facet = duct == "facet"
    h = w * (0.8 if stealth else 1.06)
    k = 0.48 if stealth else 0.91
    start = 0 if not cone else 0.85

    def pos(t):
        return L * (t * 0.01 - 0.5)

    def stations(items):
        return [(pos(y), z * h, max(a * w, 0.004), max(d * h, 0.004)) for y, z, a, d in items]

    nosebody = stations(
        [
            (0, -0.21, start, start),
            (nose * 0.18, -0.18, 0.31 if not cone else 0.88, 0.24 if not cone else 0.88),
            (nose * 0.54, -0.1, 0.625 if not cone else 0.92, 0.53 if not cone else 0.92),
            (nose, 0, 0.79 if not cone else 0.98, 0.74 if not cone else 0.99),
        ]
    )
    loft("Radome", nosebody, radome if not cone else skin, n=8 if facet else 40, k=k, smooth=not facet)
    if cone:
        rod("Intake", (0, -L * 0.5 - 0.03, -0.21 * h), (0, -L * 0.5, -0.21 * h), w * 0.79, black, 36)
        rod("Intake", (0, -L * 0.565, -0.21 * h), (0, -L * 0.5, -0.21 * h), 0.012, radome, 32, w * 0.46)
    elif not stealth and name not in ["F-18", "F-18C", "F-15"]:
        rod("Pitot", (0, -L * 0.5, -0.21 * h), (0, -L * 0.534, -0.23 * h), 0.034, steel, 12, 0.006)
    wide = 1.75 if stealth else 1.26 if tunnel or offset else 1.01
    aft = 0.24 if offset else 0.88
    body = nosebody[-1:] + stations(
        [
            (ca + 3, 0.02, 0.88, 0.91),
            (ca + 9, 0.02, 1, 0.97),
            (cb, 0, 1.055, 1),
            (42, 0, wide * 0.94, 0.985),
            (55, 0, wide, 0.89),
            (68, -0.025, wide * 0.88, 0.798),
            (78, -0.06, 0.92, 0.72),
            (88, -0.12, 0.76, 0.58),
            (96, -0.17, aft, 0.39),
            (99, -0.19, aft * 0.68, 0.14),
        ]
    )
    if not offset:
        # Terminate inside the nacelle, ahead of the turbine face.
        body[-2:] = [(pos(99) - 1.12, -0.26 * h, r * 0.89, r * 0.94)]
    loft(
        "Fuselage", body, lambda j, i: belly if i > 20 else skin, n=8 if facet else 40, k=k, smooth=not facet
    )
    for y, z, a, d in body[1:9]:
        band("Seams", 0, y, z, a + 0.007, d + 0.007, 0.016, trim, k)
    loft(
        "Spine",
        stations(
            [
                (cb - 7, 0.73, 0.57, 0.38),
                (cb, 0.78, 0.59, 0.45),
                (56, 0.69, 0.46, 0.38),
                (73, 0.61, 0.27, 0.22),
                (88, 0.42, 0.06, 0.09),
            ]
        ),
        skin,
    )
    cabin(
        pos(ca),
        pos(cb + 1),
        h * 0.76,
        min(0.575, w * 0.72),
        0.67 if not facet else 0.78,
        [2, 4, 6] if "tandem" in layout or name == "F-4" else [2, 6],
        facet,
    )
    if tunnel or name in ["Su-57", "歼-10"]:
        sensor = 0.37 if name in ["Su-35", "Su-30", "Su-33", "歼-16", "歼-15"] else 0
        oval("IRST_mount", sensor, pos(ca), 0.69 * h, 0.218, 0.39, 0.215, trim)
        oval("IRST_glass", sensor, pos(ca) - 0.13, 0.83 * h, 0.156, 0.206, 0.156, glass)
    if name in ["F-16", "F-15", "F-18", "F-18C", "F-14", "F-4"]:
        sheet(
            "Antenna",
            [(0, pos(47), 0.79 * h), (0, pos(48), 1.57 * h), (0, pos(49), 1.57 * h), (0, pos(50), 0.8 * h)],
            trim,
        )
    for s in [-1, 1]:
        # Place ejection warnings and access panels on the interpolated skin.
        def decal(st, level):
            y = pos(st)
            j = next(j for j in range(1, len(body)) if body[j][0] >= y)
            a, b = body[j - 1], body[j]
            _, z, rx, rz = [i + (v - i) * (y - a[0]) / (b[0] - a[0]) for i, v in zip(a, b)]
            return (s * (0.012 + rx * (1 - abs(level) ** (2 / k)) ** (k / 2)), y, z + level * rz)

        if not facet:
            st = ca + 4
            tri = [decal(st, 0.38), decal(st + 1.35, 0.38), decal(st + 0.675, 0.11)]
            sheet("Rescue_mark", tri, red)
            line("Rescue_mark", tri + [tri[0]], 0.012, white)
            line(
                "Service_panels",
                [
                    decal(st + i, v)
                    for i, v in [
                        (-2, -0.16),
                        (1, -0.16),
                        (1.2, -0.36),
                        (0.93, -0.51),
                        (-2, -0.51),
                        (-2, -0.16),
                    ]
                ],
                0.009,
                trim,
            )
            line("Rescue_mark", [decal(st + 1.82, 0.33), decal(st + 3.58, 0.33)], 0.024, gold)
        if not cone and (s == 1 or duct != "chin"):
            ix = 0 if duct == "chin" else s * (offset if tunnel else w * 1.21)
            iz = -h * (1.06 if duct == "chin" else 0.73 if tunnel else 0.25)
            iw = r * (1.27 if duct == "chin" else 1.11 if offset else 0.8)
            ih = r * (0.75 if duct == "chin" else 1.07)
            y = pos(inlet)
            shape = 0.85 if duct in ["split", "chin"] else 0.32
            n = 6 if duct in ["diamond", "chine"] else 32
            loft(
                "Ducts",
                [
                    (y, iz, iw, ih),
                    (y + 0.18, iz, iw * 1.05, ih * 1.04),
                    (y + 1.5, iz * 0.88, iw * 1.12, ih * 1.1),
                    (pos(60), iz * 0.63, iw, ih, s * offset),
                    (pos(78), iz * 0.52, iw * 0.74, ih * 0.78, s * offset),
                ],
                skin,
                ix,
                n,
                shape,
                caps=False,
            )
            loft(
                "Intake_rim",
                [
                    (y + 0.58, iz, iw * 0.78, ih * 0.78),
                    (y + 0.035, iz, iw * 0.895, ih * 0.886),
                    (y - 0.058, iz, iw * 0.924, ih * 0.925),
                    (y - 0.043, iz, iw * 0.99, ih * 0.984),
                    (y + 0.019, iz, iw * 1.01, ih * 1.01),
                ],
                trim,
                ix,
                n,
                shape,
                caps=False,
            )
            loft(
                "Inlet",
                [(y + 0.566, iz, iw * 0.79, ih * 0.79), (y + 0.58, iz, iw * 0.796, ih * 0.796)],
                black,
                ix,
                n,
                shape,
            )
            if duct in ["ramp", "tunnel", "split"]:
                for j in range(3):
                    cube("Splitter", ix, y + 0.366, iz + (j - 1) * ih * 0.39, iw * 1.64, 0.285, 0.022, seal)
            if duct == "ramp":
                cube("Ramp", ix, y + 0.01, iz + 0.89 * ih, 2.08 * iw, 0.29, 0.075, steel)
            if tunnel:
                for j in range(8):
                    cube("Bypass", ix, y + 0.55 + j * 0.145, iz + ih + 0.042, iw * 1.25, 0.065, 0.018, trim)
        if offset or s == 1:
            x = offset * s
            z = -h * (0.46 if tunnel else 0.26)
            end = pos(95 if tunnel or name == "Su-57" else 99)
            flat = name in ["F-22", "F-117"]
            loft(
                "Nacelles",
                [
                    (pos(39), z, 0.62 * r, 0.63 * r),
                    (pos(52), z, 1.32 * r, 1.28 * r),
                    (pos(67), z, 1.28 * r, 1.21 * r),
                    (end - 1.45, z, 1.135 * r, 1.11 * r),
                    (end - 0.66, z, r, r),
                ],
                skin,
                x,
                k=0.45 if flat else 0.94,
            )
            if flat:
                cube("Exhaust", x, end - 0.51, z, 2.18 * r, 1.17, r * 0.95, titanium)
                cube("Exhaust", x, end + 0.08, z, 2 * r, 0.03, r * 0.69, black)
                for j in range(9):
                    cube(
                        "Petals",
                        x + (j - 4) * r * 0.217,
                        end - 0.35,
                        z + r * 0.5,
                        r * 0.19,
                        0.93,
                        0.055,
                        steel,
                    )
            else:
                loft(
                    "Exhaust",
                    [
                        (end - 1.4, z, r * 1.15, r * 1.14),
                        (end - 0.77, z, r * 1.06, r * 1.06),
                        (end, z, r * 0.9, r * 0.9),
                    ],
                    titanium,
                    x,
                    caps=False,
                )
                for j in range(20):
                    a = j * pi / 10

                    def p(angle, dy, rr):
                        return (x + r * rr * cos(angle), end + dy, z + r * rr * sin(angle))

                    rod("Actuators", p(a + 0.15, -0.802, 1.105), p(a + 0.15, -0.39, 1.035), 0.019, steel, 8)
                    rod("Actuators", p(a + 0.15, -0.42, 1.035), p(a + 0.15, -0.128, 0.968), 0.011, trim, 8)
                    sheet(
                        "Petals",
                        [
                            p(a, -0.8, 1.09),
                            p(a + 0.298, -0.8, 1.09),
                            p(a + 0.28, 0, 0.91),
                            p(a + 0.018, 0, 0.91),
                        ],
                        steel if j % 2 else titanium,
                    )
                rod("Turbine", (x, end - 0.66, z), (x, end - 0.61, z), r * 0.985, black, 40)
                for j in range(12):
                    a = j * pi / 6
                    rod(
                        "Turbine",
                        (x, end - 0.59, z),
                        (x + 0.82 * r * cos(a), end - 0.59, z + 0.82 * r * sin(a)),
                        0.023,
                        titanium,
                    )
                for radius in (0.42, 0.73):
                    loft(
                        "Flameholder",
                        [(end - 0.56, z, r * k, r * k) for k in (radius, radius + 0.072)],
                        "8a462b",
                        x,
                        n=40,
                        caps=False,
                        smooth=False,
                    )
                rod("Turbine", (x, end - 0.59, z), (x, end - 0.43, z), r * 0.27, titanium, 24, r * 0.113)
                band("Exhaust", x, end - 0.72, z, r * 1.093, r * 1.093, 0.065, steel)
        f, t, e, a = map(pos, plan)
        mid = 0.67 if name == "F-4" else 0.41
        hinge = 0.155 * B if "swing" in layout else 0.61 * w
        rise = 0.36 if name == "F-4" else -0.16 if tunnel else 0
        if not cone and not facet:
            lead = pos(23 if tunnel or name.startswith("F-18") else 30 if name == "F-16" else inlet + 1)
            wing(
                "Shoulder",
                [
                    (0, w * 0.36, lead, a, 0.075, h * 0.45),
                    (0.53, B * 0.13, lead + 0.12 * L, a - 0.03 * L, 0.062, h * 0.27),
                    (
                        1,
                        B * (0.257 if not "swing" in layout else 0.303),
                        f + 0.5 * (t - f),
                        a - 0.04 * L,
                        0.04,
                        0.06,
                    ),
                ],
                skin,
                s,
            )
        group = "Sweep_" + ("R" if s > 0 else "L") if "swing" in layout else "Main_Wing"
        if group.startswith("Sweep"):
            pivots[group] = (s * hinge, f + 0.62, 0)
        wing(
            group,
            [
                (0, hinge, f, a, 0, 0.28),
                (mid, hinge + (B * 0.5 - hinge) * mid, f + (t - f) * mid, a + (e - a) * mid, 0.035, 0.165),
                (0.992, B * 0.498, t - 0.026, e, rise, 0.049),
                (1, B * 0.5, t, e - 0.01, rise, 0.01),
            ],
            skin,
            s,
            True,
        )
        if tail[-1]:
            f1, t1, e1, a1 = map(pos, tail[:4])
            drop = -0.79 if name == "F-4" else -0.23 if name in ["F-16", "F-15"] else -0.08
            wing(
                "Stabilizers",
                [
                    (0, max(0.28, offset * 0.76), f1, a1, 0.05, 0.139),
                    (
                        0.83,
                        tail[4] * B * 0.00865,
                        f1 + (t1 - f1) * 0.84,
                        a1 + (e1 - a1) * 0.81,
                        drop * 0.82,
                        0.081,
                    ),
                    (1, B * tail[4] * 0.01, t1, e1, drop, 0.025),
                ],
                skin,
                s,
            )
        if "canard" in layout:
            cf, ct, cend, cr, cspan, cz = {
                "歼-20": (19, 31, 36, 38, 0.284, 0.43),
                "歼-10": (20, 29, 33, 34, 0.281, 0.23),
                "歼-15": (24, 32, 36, 37, 0.215, 0.22),
                "Su-33": (25, 33, 36, 38, 0.212, 0.21),
                "Su-30": (25, 32, 35, 37, 0.189, 0.16),
            }[name]
            wing(
                "Canards",
                [
                    (0, w * 0.55, pos(cf), pos(cr), cz, 0.099),
                    (1, B * cspan, pos(ct), pos(cend), cz + 0.15, 0.022),
                ],
                skin,
                s,
            )
        if s == 1 or spec["fins"] == 2:
            fx = 0 if spec["fins"] == 1 else s * max(offset, B * 0.091)
            fin(fx, 0.015, *map(pos, vert[:4]), vert[-1] * L * 0.01, cant, s)
        if name in ["F-16", "歼-10", "歼-8", "F-14", "歼-20", "MiG-23"]:
            x = s * max(offset, 0.45 * w)
            sheet(
                "Ventral_fins",
                [
                    (x, pos(70), -0.39),
                    (x, pos(88), -0.45),
                    (x + s * 0.24, pos(90), -1.32),
                    (x + s * 0.24, pos(84), -1.28),
                ],
                skin,
            )
        if name in ["F-16", "F-5", "F-18", "F-18C"] or tunnel:
            cube("Tip_rails", s * B * 0.499, t + 0.27, rise, 0.11, 1.88, 0.115, trim)
        if not stealth:
            for j in range(6):
                cube("Vents", s * w * 0.987, pos(30) + j * 0.106, 0.19, 0.028, 0.04, 0.19, seal)
    if name.startswith("Su-") or name in ["歼-11", "歼-15", "歼-16"]:
        loft("Tail_boom", stations([(76, 0, 0.44, 0.52), (93, 0, 0.29, 0.3), (100, 0.01, 0.125, 0.11)]), skin)
    if name in ["歼-15", "Su-33", "F-14", "F-18", "F-18C", "F-4"]:
        rod("Hook", (0, pos(76), -0.54), (0, pos(98), -0.74), 0.053, steel)
        cube("Hook", 0, pos(98), -0.76, 0.17, 0.22, 0.11, black)


def historic():
    global skin, trim, belly, camouflage, nation
    w, h, nose, deck, raiseBy, skin, cowl, belly, tip, vs = vintage[name]
    nation = "jp" if index >= 35 else "us"
    camouflage = name in ("Ki-43", "P-40", "G4M")
    trim = shade(skin, 0.65)
    plan = spec["plan"]
    multi = spec["motors"] > 1
    engine = plan["motors"][0]
    first = -L * 0.5 if multi else engine[1] + 0.5
    profile = [
        (first, 0, nose, nose),
        (-L * 0.39, 0, 0.93, 0.94),
        (-L * 0.3, 0.01, 1, 0.99),
        (-L * 0.19, 0.015, 1, 1.04),
        (-L * 0.08, 0.04, 0.967, 1),
        (0.045 * L, 0.08, 0.889, 0.932),
        (0.146 * L, 0.13, 0.739, 0.79),
        (0.256 * L, deck * 0.74, 0.554, 0.64),
        (0.365 * L, deck, 0.36, 0.434),
        (0.459 * L, deck, 0.187, 0.256),
        (0.5 * L, deck, 0.026, 0.05),
    ]
    hull = [(y, z, a * w, b * h) for y, z, a, b in profile]
    loft("Fuselage", hull, lambda j, i: belly if 23 < i < 36 else skin, n=40)
    for y, z, a, b in hull[1:-1]:
        band("Formers", 0, y, z, a + 0.004, b + 0.004, 0.013, trim)
    a, b = plan["cabin"]
    cabin(
        a,
        b,
        h * 0.795,
        w * 0.78,
        raiseBy + 0.21,
        [1, 2, 3, 4, 5, 6] if "tandem" in layout or multi else [2, 4, 6],
    )
    sections = [(u, u * B / 2, f, t, plan["y"] + z, (t - f) * 0.097) for u, f, t, z in plan["wing"]]
    for s in [-1, 1]:
        wing("Main_Wing", sections, skin, s, True)
        span = plan["tail"]
        wing(
            "Tailplane",
            [
                (0, 0.045, L * 0.28, L * 0.47, deck, 0.118),
                (tip, span * tip, 0.34 * L, 0.472 * L, deck + 0.04, 0.07),
                (0.96, span * 0.96, L * 0.367, L * 0.456, deck + 0.05, 0.044),
                (1, span, L * 0.401, L * 0.432, deck + 0.051, 0.012),
            ],
            skin,
            s,
        )
        if name in ["SBD", "D3A"]:
            for j in range(23):
                u = 0.16 + 0.024 * j
                y = plan["wing"][1][2] * (1 - u) + plan["wing"][-1][2] * u - 0.34
                oval("Dive_brakes", s * B * 0.5 * u, y, plan["y"] + u * 0.57, 0.052, 0.068, 0.019, red, 8)
        if name == "P-40":
            for j in range(6):
                rod(
                    "Exhaust",
                    (s * w * 0.81, -3.89 + j * 0.158, 0.04),
                    (s * w * 1.065, -3.8 + j * 0.158, 0.064),
                    0.057,
                    titanium,
                )
        if name == "PBY":
            for z in [-2.24, 0.38]:
                rod("Struts", (s * 0.8, z, -0.25), (s * 5, z, 2.22), 0.101, steel)
            oval("Blisters", s * w * 0.87, 2.36, 0.38, 0.63, 1.18, 0.81, glass)
            cube("Outriggers", s * B * 0.441, -1.22, 1.42, 0.14, 1.1, 2.42, trim)
            oval("Outriggers", s * B * 0.441, -1.21, 0.295, 0.37, 1.96, 0.41, skin)
        if name == "E13A":
            for z in [-1.97, 0.34]:
                rod("Float_braces", (s * 0.27, z, 0), (s * 1.62, z, -1.64), 0.073, steel)
                rod("Float_braces", (s * 2.84, z - 0.24, -0.19), (s * 1.62, z, -1.64), 0.065, steel)
            loft(
                "Pontoons",
                [
                    (-4.48, -1.36, 0.03, 0.02),
                    (-3.1, -1.59, 0.36, 0.42),
                    (-1.74, -1.67, 0.4, 0.48),
                    (0.18, -1.63, 0.38, 0.46),
                    (0.22, -1.55, 0.38, 0.31),
                    (2.66, -1.41, 0.02, 0.016),
                ],
                skin,
                s * 1.62,
            )
        if name in ["B-17", "G4M"]:
            for i in range(7):
                oval("Ports", s * w * (0.929 - i * 0.049), -2.52 + i * 1.21, 0.23, 0.093, 0.31, 0.345, glass)
        if name == "D3A":
            rod("Fixed_gear", (s * 1.74, -1.31, -0.18), (s * 1.74, -1.46, -1.53), 0.119, trim)
            oval("Wheel_pants", s * 1.74, -1.49, -1.51, 0.226, 0.652, 0.409, skin)
            oval("Tires", s * 1.74, -1.49, -1.65, 0.158, 0.36, 0.368, black)
    fin(0, deck, L * vs / 100, L * 0.398, L * 0.459, L * 0.496, plan["fin"], 0, 1)
    if name == "D3A":
        rod("Tail_wheel", (0, L * 0.403, deck), (0, L * 0.409, -0.73), 0.063, steel)
        oval("Tail_wheel", 0, L * 0.409, -0.79, 0.093, 0.21, 0.21, black)
    if name == "PBY":
        loft(
            "Pylon", [(-3.16, 1.42, 0.14, 0.882), (-1.76, 1.51, 0.68, 0.885), (0.67, 1.54, 0.24, 0.83)], skin
        )
        loft(
            "Keel",
            [
                (-9.47, -0.28, 0.02, 0.07),
                (-5.74, -0.68, 0.96, 0.89),
                (0.99, -0.72, 0.92, 1),
                (1.02, -0.63, 0.89, 0.79),
                (7.24, -0.01, 0.14, 0.28),
            ],
            belly,
            k=0.69,
        )
    if name == "P-40":
        oval("Chin", 0, -3.7, -0.54, 0.51, 1.03, 0.47, cowl)
        oval("Radiator", 0, -4.52, -0.54, 0.432, 0.234, 0.321, black)
        for i in range(-4, 5):
            cube("Radiator", i * 0.079, -4.749, -0.55, 0.016, 0.022, 0.32, steel)
    if name in ["B-17", "G4M"]:
        glazing = [
            (-0.506, 0.049),
            (-0.5, 0.309),
            (-0.487, 0.535),
            (-0.465, 0.712),
            (-0.431, 0.822),
            (-0.403, 0.89),
        ]

        def nose_arc(t, r, angle):
            return (w * r * cos(angle), L * t, h * r * sin(angle))

        rings("Bombardier", [[nose_arc(t, r, i * pi / 20) for i in range(40)] for t, r in glazing], glass)
        for i in range(8):
            line("Nose_frames", [nose_arc(t, r + 0.012, i * pi / 4) for t, r in glazing], 0.031, skin)
        for t, r in glazing[2::2]:
            band("Nose_frames", 0, t * L, 0, w * r + 0.022, h * r + 0.022, 0.061, skin)

        for s in [-1, 1]:
            rod("Barrels", (s * 0.24, -L * 0.486, -0.19), (s * 0.24, -L * 0.535, -0.21), 0.036, steel)
            rod("Barrels", (s * 0.18, -L * 0.13, h * 1.19), (s * 0.18, -L * 0.229, h * 1.19), 0.045, black)
        oval("Turret", 0, -L * 0.12, h * 0.971, 0.759, 0.77, 0.606, glass)
        oval("Turret", 0, L * 0.067, -h * 0.955, 0.674, 0.715, 0.664, steel)
    for j, (x, y, r, blade) in enumerate(plan["motors"]):
        u = abs(x) * 2 / B
        i = next(i for i in range(1, len(sections)) if sections[i][0] >= u)
        a, b = sections[i - 1], sections[i]
        z = a[4] + (b[4] - a[4]) * (u - a[0]) / (b[0] - a[0]) if multi else 0
        engines.append([x, z, y + 0.28])
        g = "Nacelle_" + str(j)
        loft(
            g,
            [
                (y, z, 0.861 * r, 0.861 * r),
                (y + 0.084, z, r, r),
                (y + 0.61, z, r, r),
                (y + 1.15, z, r * 0.934, r * 0.949),
                (1.3 if multi else y + 1.68, z, r * 0.173, r * 0.27),
            ],
            cowl,
            x,
            40,
        )
        # Individual overlapping cooling flaps on radial engine cowls.
        if name != "P-40":
            for i in range(18):

                def flap(u, v):
                    a = (i + u) * pi / 9
                    return (
                        x + r * (1.01 + 0.046 * v) * cos(a),
                        y + 0.548 + 0.31 * v,
                        z + r * (1.01 + 0.046 * v) * sin(a),
                    )

                sheet(
                    g,
                    [flap(0, 0), flap(0.949, 0), flap(0.949, 1), flap(0, 1)],
                    shade(cowl, 0.88 if i % 2 else 0.97),
                )
        band(g, x, y + 0.114, z, r * 1.01, r * 1.01, 0.068, steel)
        rod(g, (x, y - 0.025, z), (x, y + 0.036, z), r * 0.835, black, 32)
        for i in range(14):
            ang = i * pi / 7
            rod(
                g,
                (x, y - 0.046, z),
                (x + 0.754 * r * cos(ang), y - 0.046, z + 0.754 * r * sin(ang)),
                0.064,
                steel,
                8,
            )
            px = x + r * cos(ang)
            pz = z + r * sin(ang)
            rod(g, (px, y + 0.48, pz), (px, y + 0.914, pz), 0.021, trim)
        rod(g, (x, y - 0.405, z), (x, y + 0.12, z), 0.108, steel, 18)
        g = "Rotor_" + str(j)
        pivots[g] = (x, y - 0.296, z)
        oval(g, x, y - 0.352, z, 0.213, 0.34, 0.213, red if nation == "jp" else white)
        for i in range(3):
            angle = 2 * pi * i / 3
            rows = []
            for d, ch, twist in [
                (0, 0.054, 0.42),
                (0.22, 0.093, 0.38),
                (0.58, 0.128, 0.21),
                (0.9, 0.094, 0.136),
                (0.98, 0.064, 0.084),
                (1, 0.013, 0.04),
            ]:
                ring = []
                for a in range(12):
                    t = ch * cos(a * pi / 6)
                    ring.append(
                        (
                            x + blade * d * sin(angle) + t * cos(angle),
                            y - 0.296 + twist * t + 0.019 * sin(a * pi / 6),
                            z + blade * d * cos(angle) - t * sin(angle),
                        )
                    )
                rows.append(ring)
            rings(g, rows, lambda j, i: gold if j >= 3 else black)


def assemble():
    for label, (verts, faces, colors, smooth) in parts.items():
        base = Vector(xyz(pivots.get(label, (0, 0, 0))))
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata([Vector(xyz(p)) - base for p in verts], [], faces)
        slots = list(dict.fromkeys(colors))
        for c in slots:
            mesh.materials.append(mat(c))
        for f, col, sm in zip(mesh.polygons, colors, smooth):
            f.material_index = slots.index(col)
            f.use_smooth = sm and len(f.vertices) <= 4
        mesh.validate()
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj = bpy.data.objects.new(label, mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = base
        obj.select_set(False)
    bpy.context.view_layer.objects.active = bpy.context.scene.objects[0]
    bpy.context.scene.unit_settings.system = "METRIC"
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.region_3d.view_distance = max(L, B) * 1.52
            space.region_3d.view_rotation = Vector((-1, -1, -0.58)).to_track_quat("-Z", "Y")
            space.shading.color_type = "MATERIAL"
            space.shading.show_cavity = True
            space.overlay.show_overlays = False


targets = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
manifest = {}
for index, spec in enumerate(fleet):
    name = spec["name"]
    if targets and name not in targets:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    parts = {}
    pivots = {}
    palette = {}
    engines = []
    mounts = []
    L = spec["length"]
    B = spec["span"]
    layout = spec["layout"]
    prop = "prop" in layout
    tag = name.replace("歼轰", "JH").replace("歼", "J").replace(" ", "-")
    print("BUILD", name, flush=True)
    if prop:
        historic()
    else:
        jet()
    assemble()
    scene = bpy.context.scene
    scene.name = tag
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / (tag + ".blend")), compress=True)
    # Preserve editable assemblies on disk. Batch only static meshes for runtime.
    for obj in scene.objects:
        obj.select_set(not obj.name.startswith(("Rotor_", "Sweep_")))
    bpy.context.view_layer.objects.active = scene.objects["Fuselage"]
    bpy.ops.object.join()
    for material in bpy.data.materials:
        material.use_backface_culling = material.name == "Finish." + canopy
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / (tag + ".glb")),
        export_format="GLB",
        export_yup=True,
        export_texcoords=False,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    manifest[name] = {"file": tag, "engines": engines, "mounts": mounts}
if not targets:
    (HERE.parents[1] / "app" / "flight" / "airframes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n"
    )
