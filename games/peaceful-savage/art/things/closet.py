"""The parents' wardrobe: a case of bent wood with doors that fold back, a rail of clothes on hangers, cloth folded on the shelf over it, and
hats, shoes and a basket under."""

import math

import bmesh
from mathutils import Vector

from larder import door, loft, mixed, outline, shell
from living import pushed
from solids import Thing, lathe, orb, plate, put, slab, wire

GOLD = "#dba63c"


def case():
    """1.6 by 2.1 by 0.6 metres, standing on y = 0, open to +z."""
    t = Thing()
    w, h, d = 1.6, 2.1, 0.6
    shell(t, "wood", "inside", w, h, d - 0.06, 0.16, 0.045, 0.03, "#ffffff", "#ffffff")
    line = [(x, y, 0.2) for x, y, _ in outline(w, h, 0.16, 0.055, 0, 8, 0, h / 2)]
    t.add("light", wire(line[7:25], 0.006, 6), "#ffffff")
    t.add("inside", slab(1.5, 0.022, 0.46, 0.006, 2), "#ffffff", put(0, 1.79, -0.035))
    # The rail, held at both ends, and a low shelf on the right for what is folded and the shoes.
    t.add("brass", wire([(-0.745, 1.7, -0.02), (0.745, 1.7, -0.02)], 0.0125, 12), GOLD)
    for s in (1, -1):
        t.add("brass", lathe([(0, 0), (0.03, 0), (0.03, 0.006), (0.017, 0.012), (0.017, 0.02), (0, 0.02)], 16), GOLD, put(s * 0.755, 1.7, -0.02, rz=s * math.pi / 2))
    t.add("inside", slab(0.7, 0.022, 0.46, 0.006, 2), "#ffffff", put(0.385, 0.62, -0.035))
    t.add("inside", slab(0.7, 0.022, 0.46, 0.006, 2), "#ffffff", put(0.385, 0.34, -0.035))
    t.add("inside", slab(0.022, 0.6, 0.46, 0.006, 2), "#ffffff", put(0.03, 0.34, -0.035))
    return t


def leaf():
    """One of its four narrow doors, hung at x = 0."""
    t = Thing()
    door(t, "wood", 0.388, 2.02, 0.09, 0.03, "#ffffff", 0.01)
    ring = lambda inset, z: outline(0.388, 2.02, 0.09, inset, z, 6, 0.194, 1.01)
    t.add("wood", loft([ring(0.012, 0.0), ring(0.05, -0.002)]), "#ffffff")
    # Two bands of brass let into it, a long bow and its answer.
    for side in (1, -1):
        bow = [(0.194 + side * (0.05 + 0.075 * math.sin(math.pi * k / 24)), 0.3 + 1.42 * k / 24, 0.0385 - 0.003 * abs(math.sin(math.pi * k / 24))) for k in range(25)]
        t.add("brass", wire(bow, 0.0035, 6), GOLD)
    return t


def knob():
    t = Thing()
    t.add("brass", lathe([(0, 0), (0.009, 0), (0.008, 0.014), (0.017, 0.022), (0.02, 0.03), (0.015, 0.038), (0, 0.041)], 18), GOLD, put(rx=math.pi / 2))
    return t


def hanger(t, place, wide):
    t.add("brass", wire([(0, 0.0, 0), (0, 0.028, 0), *[(0.017 * math.sin(a), 0.045 - 0.017 * math.cos(a), 0) for a in (0.6 + k * 0.52 for k in range(8))]], 0.0022, 6), GOLD, place @ put(ry=math.pi / 2))
    t.add("inside", wire([(0, -0.055, -wide), (0, -0.014, -wide * 0.4), (0, 0, 0), (0, -0.014, wide * 0.4), (0, -0.055, wide)], lambda k: 0.006 + 0.003 * math.sin(k * math.pi), 7), "#ffffff", place)


def garment(t, place, colour, *, wide=0.2, long=0.7, sleeve=0.0, flare=1.0, thick=0.028, seed=0, bands=(), stuff="cloth", neck=0.055, drop=0.055):
    """Something on a hanger: from its shoulders down in folds, open at the neck, with sleeves hanging at its sides."""
    n = 26
    # A row of threads at the edge of every band, so each is a clean line.
    levels = sorted({k / 8 for k in range(9)} | {round(v + e, 4) for low, high, _ in bands for v in (low, high) for e in (-0.002, 0.002) if 0 < v + e < 1})
    levels = [v for k, v in enumerate(levels) if k == 0 or v - levels[k - 1] > 0.0015]
    rings = []
    for v in levels:
        fall = v * v * (3 - 2 * v) if v < 0.1 else v
        y = -long * fall
        half = wide * (0.98 + (flare - 1) * v)
        fat = thick * (0.55 + 0.75 * min(1, v * 5) + (flare - 1) * 0.7 * v)
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            fold = (0.15 + 0.85 * v) * (0.011 * flare) * math.sin(a * 7 + seed + 0.6 * math.sin(v * 5 + seed)) * min(1, v * 6)
            x = math.sin(a) * (fat + fold)
            z = math.cos(a) * half * (1 + 0.03 * math.sin(a * 3 + seed * 2) * v)
            # The shoulders slope from the neck out to the ends of the hanger.
            top = -drop * (abs(z) / wide) ** 1.2 * (1 - v) ** 2
            hem = 0.012 * math.sin(a * 2 + seed) * v
            ring.append((x, y + top + hem - 0.004, z))
        rings.append(ring)
    rings[0] = [(x * 0.4, y + 0.004, z) for x, y, z in rings[0]]
    bm = loft(rings, (False, False))
    bm.faces.index_update()

    def tone(face):
        at = face.calc_center_median()
        v = -at.y / long
        for low, high, other in bands:
            if low <= v <= high:
                return other
        return mixed(colour, "#0c0812", 0.16 * v + (0.1 if v < 0.05 else 0))

    t.add(stuff, bm, tone, place)
    if sleeve:
        for s in (1, -1):
            line = [(0, -drop * 0.8, s * wide * 0.93), (0.004, -drop - 0.07, s * (wide + 0.022)), (0.01, -drop - sleeve * 0.55, s * (wide + 0.02)), (0.006, -drop - sleeve, s * (wide + 0.004))]
            arm = wire([Vector(line[int(k)]).lerp(Vector(line[min(3, int(k) + 1)]), k % 1) for k in (3 * q / 7 for q in range(8))], lambda k: 0.03 + 0.004 * math.sin(k * 17 + seed), 8)
            for p in arm.verts:
                p.co.x *= 0.62
            t.add(stuff, arm, lambda f: bands[-1][2] if bands and f.calc_center_median().y < -drop - sleeve + 0.045 else mixed(colour, "#0c0812", 0.06), place)


def folded(t, place, w, h, d, colour, edge=None, stuff="cloth"):
    """Something folded into a square, its fold to the front."""
    ring = lambda x: [(x, y, z) for z, y, _ in outline(d, h, h * 0.46, 0, 0, 5)]
    rings = [ring(-w / 2), ring(-w / 2 + 0.004), ring(0), ring(w / 2 - 0.004), ring(w / 2)]
    rings[0] = [(x, y * 0.7, z * 0.97) for x, y, z in rings[0]]
    rings[-1] = [(x, y * 0.7, z * 0.97) for x, y, z in rings[-1]]
    t.add(stuff, loft(rings), colour, place @ put(0, h / 2, 0))
    if edge:
        t.add(stuff, loft([[(p[0], p[1] * 1.03, p[2] * 1.008) for p in ring(x)] for x in (-w * 0.2, -w * 0.12)], (False, False)), edge, place @ put(0, h / 2, 0))


def hat(t, place, r=0.17, colour="#d9b98a", band="#7b2f5b"):
    t.add("cloth", lathe([(0, 0.105), (0.05, 0.103), (0.078, 0.092), (0.086, 0.06), (0.09, 0.008), (0.1, 0.003), (r, -0.006), (r + 0.003, -0.002), (r, 0.002), (0.1, 0.01)], 26), colour, place)
    t.add("cloth", lathe([(0.0885, 0.038), (0.091, 0.038), (0.0935, 0.01), (0.091, 0.01)], 36), band, place)
    for k in range(3):
        t.add("cloth", wire([(math.sin(a) * (0.108 + k * 0.012), 0.0085 - k * 0.0016, math.cos(a) * (0.1 + k * 0.012)) for a in (2 * math.pi * q / 22 for q in range(22))], 0.0014, 3, True), mixed(colour, "#7a5a30", 0.4), place)


def shoe(t, place, long=0.25, colour="#2f7fa6", sole="#f3eee2", high=0.09, stuff="leather"):
    """A shoe, its toe to +z."""
    rows = []
    for k in range(9):
        v = k / 8
        z = (v - 0.45) * long
        wide = long * (0.155 + 0.035 * math.sin(v * math.pi * 1.1)) * (1 if 0.04 < v < 0.95 else 0.55)
        top = high * (0.92 if v < 0.36 else max(0.3, 0.92 - (v - 0.36) * 1.25)) * (1 if v < 0.97 else 0.55)
        rows.append([(math.cos(a) * wide, 0.016 + max(0, math.sin(a)) * top + min(0, math.sin(a)) * 0.004, z) for a in (2 * math.pi * q / 10 for q in range(10))])
    bm = loft(rows)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    t.add(stuff, bm, lambda f: "#17131a" if f.calc_center_median().y > 0.016 + high * 0.86 and f.calc_center_median().z < -long * 0.06 else colour, place)
    line = [(0.4 * long * 0.42 * math.sin(a) * (1 + 0.1 * math.cos(a)), math.cos(a) * long * 0.51 + 0.05 * long) for a in (-2 * math.pi * q / 18 for q in range(18))]
    t.add(stuff, plate(line, 0.018, 0.005, 1), sole, place @ put(0, 0.009, 0, rx=math.pi / 2) @ put(rz=math.pi))
    for k in range(4):
        z, y = long * (0.0 + 0.07 * k), 0.017 + high * (0.86 - 0.105 * k)
        t.add("cloth", wire([(-0.022, y - 0.004, z), (0, y + 0.004, z), (0.022, y - 0.004, z)], 0.0026, 3), sole, place)


def basket(t, place, r=0.13, h=0.17):
    for k in range(7):
        y = 0.012 + h * k / 7
        t.add("rough", wire([(math.sin(a) * (r * (0.86 + 0.14 * k / 6) + 0.003 * math.cos(a * 6 + k * math.pi)), y, math.cos(a) * (r * (0.86 + 0.14 * k / 6) + 0.003 * math.cos(a * 6 + k * math.pi))) for a in (2 * math.pi * q / 24 for q in range(24))], 0.0135, 4, True), "#b98a4c" if k % 3 else "#8a5a2c", place)
    t.add("rough", lathe([(0, 0.006), (r * 0.86, 0.006), (r * 0.86, 0.0)], 24), "#8a5a2c", place)


def hung():
    """What hangs on the rail, the rail's middle at nothing."""
    t = Thing()
    rail = lambda x, turn=0.0: put(x, -0.045, 0, ry=turn)
    zig = lambda base, a, b: [(k, k + 0.028, c) for k, c in ((0.8, a), (0.83, base), (0.86, b), (0.89, base), (0.92, a), (0.95, b))]
    # Long things on the left, over nothing; short things on the right, over the shelves.
    long_things = [
        (-0.66, 0.5, "#c22a5e", dict(wide=0.19, long=1.3, flare=1.35, seed=1, bands=zig("#c22a5e", GOLD, "#f2d9a0"))),
        (-0.55, 0.62, "#e6a92e", dict(wide=0.19, long=1.22, flare=1.3, seed=2, bands=zig("#e6a92e", "#a8234f", "#5b2a78"))),
        (-0.44, 0.5, "#4a2a86", dict(wide=0.19, long=1.32, flare=1.45, seed=3, bands=zig("#4a2a86", GOLD, "#2fb9bd"))),
        (-0.33, 0.66, "#f2e8d6", dict(wide=0.2, long=1.15, flare=1.2, sleeve=0.42, seed=4, bands=[(0.0, 0.07, GOLD), (0.9, 0.93, GOLD), (0.95, 1, "#2a6f8a")])),
        (-0.22, 0.52, "#0c6a5c", dict(wide=0.19, long=1.28, flare=1.4, seed=5, bands=zig("#0c6a5c", GOLD, "#d9508a"))),
        (-0.1, 0.6, "#262b4a", dict(wide=0.225, long=0.98, sleeve=0.55, thick=0.034, seed=6, bands=[(0, 0.05, "#10132a")])),
    ]
    short_things = [
        (0.05, 0.56, "#d9622a", dict(wide=0.215, long=0.74, sleeve=0.5, seed=7, bands=[(0.5, 0.56, "#f3d9a4"), (0.6, 0.62, "#7a2c4a"), (0.94, 1, "#f3d9a4")])),
        (0.15, 0.66, "#f4efe4", dict(wide=0.215, long=0.76, sleeve=0.52, seed=8)),
        (0.25, 0.5, "#2f7fa6", dict(wide=0.215, long=0.74, sleeve=0.5, seed=9, bands=[(k / 10, k / 10 + 0.028, "#e8f1f2") for k in range(2, 10)])),
        (0.35, 0.62, "#7a3b22", dict(wide=0.22, long=0.78, sleeve=0.54, thick=0.036, seed=10, stuff="leather", bands=[(0.93, 1, "#4a2212")])),
        (0.46, 0.52, "#3f7a4a", dict(wide=0.215, long=0.75, sleeve=0.5, seed=11, bands=[(0.93, 1, "#dfe7c8")])),
        (0.56, 0.64, "#8d7bd0", dict(wide=0.2, long=0.7, sleeve=0.46, seed=12, bands=[(0.4, 0.44, GOLD), (0.46, 0.5, "#4a2a86"), (0.92, 1, "#4a2a86")])),
        (0.67, 0.54, "#1d1f2b", dict(wide=0.22, long=0.8, sleeve=0.54, thick=0.034, seed=13, bands=[(0, 0.05, "#7b2f5b")])),
    ]
    for x, turn, colour, more in (*long_things, *short_things):
        hanger(t, rail(x, turn), more["wide"] * 0.96)
        garment(t, rail(x, turn), colour, **more)
    return t


def kept():
    """What lies on its shelves and stands on its floor."""
    t = Thing()
    # On the shelf over the rail: blankets, a hat, a round box.
    y = 1.803
    for k, (colour, edge) in enumerate((("#e8dcc4", "#a8234f"), ("#24346f", "#e6b94a"), ("#c98f35", None))):
        folded(t, put(-0.52, y + 0.055 * k, -0.02), 0.36, 0.055, 0.34, colour, edge)
    hat(t, put(-0.1, y + 0.008, 0.0, ry=0.4))
    hat(t, put(-0.1, y + 0.05, 0.0, ry=1.2, rz=0.04), 0.155, "#5b3a2a", GOLD)
    t.add("lacquer", lathe([(0, 0), (0.13, 0), (0.132, 0.004), (0.132, 0.11)], 34), "#d9508a", put(0.25, y, 0.0))
    t.add("lacquer", lathe([(0.13, 0.105), (0.138, 0.105), (0.139, 0.145), (0.13, 0.152), (0, 0.154)], 34), "#f4d9e3", put(0.25, y, 0.0))
    t.add("brass", lathe([(0.1325, 0.05), (0.1335, 0.05), (0.1335, 0.06), (0.1325, 0.06)], 34), GOLD, put(0.25, y, 0.0))
    for k, colour in enumerate(("#7f62b4", "#2fa39a")):
        folded(t, put(0.56, y + 0.07 * k, -0.02), 0.28, 0.07, 0.32, colour, None, "wool")
    # On the low shelves: knitted things, folded; and shoes, in pairs.
    for k, colour in enumerate(("#a8234f", "#e8dcc4", "#2a6f8a")):
        folded(t, put(0.21, 0.351 + 0.062 * k, -0.02), 0.28, 0.062, 0.33, colour, None, "wool")
    for k, colour in enumerate(("#c98f35", "#4f6b3a", "#e7b9c6")):
        folded(t, put(0.55, 0.351 + 0.058 * k, -0.02), 0.29, 0.058, 0.33, colour, "#f4efe4" if k == 1 else None)
    for x, colour, long, sole, high in ((0.13, "#7a3b22", 0.27, "#3a2216", 0.085), (0.38, "#e6a92e", 0.23, "#f7f2e6", 0.07), (0.61, "#2f7fa6", 0.21, "#f7f2e6", 0.075)):
        for s in (-1, 1):
            shoe(t, put(x + s * 0.052, 0.633, 0.03, ry=s * 0.06), long, colour, sole, high)
    for x, colour, long, sole, high in ((0.17, "#1d1f2b", 0.28, "#0d0d12", 0.1), (0.42, "#a8234f", 0.235, "#5b1a30", 0.06)):
        for s in (-1, 1):
            shoe(t, put(x + s * 0.056, 0.052, 0.03, ry=s * 0.05), long, colour, sole, high)
    # Under the long things: a basket with rolled scarves in it, and sandals.
    basket(t, put(-0.55, 0.05, -0.02))
    for k, colour in enumerate(("#e6a92e", "#2fb9bd", "#c22a5e", "#f4efe4", "#7f62b4")):
        a = k * 1.26
        t.add("cloth", pushed(wire([(math.sin(a) * 0.055, 0.08, math.cos(a) * 0.055), (math.sin(a) * 0.06, 0.22, math.cos(a) * 0.06)], lambda k: 0.031 - 0.004 * k, 12), 0.004, 40, k), colour, put(-0.55, 0.05, -0.02))
    for s in (-1, 1):
        shoe(t, put(-0.2 + s * 0.054, 0.052, 0.03, ry=s * 0.07), 0.24, "#c98f35", "#7a4a22", 0.05)

    return t


CLOSET = {"wardrobe": case, "wardrobe-hung": hung, "wardrobe-kept": kept, "wardrobe-knob": knob, "wardrobe-leaf": leaf}
