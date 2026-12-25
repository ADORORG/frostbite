"""Builds the small things that are looked at closely: python3 build.py, writing src/view/world/data/things.json (see README, "How the things
were made"). Needs bpy, bmesh's own module, and nothing else."""

import json
import math
import os

import bpy  # noqa: F401  (bmesh and mathutils come with it)

from cards import CARDS
from closet import CLOSET
from coats import COATS
from harp import HARP
from larder import LARDER
from living import LIVING
from relics import RELICS, stand
from solids import Thing, lathe, put, slab, wire
from toys import TOYS
from vanity import VANITY

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../src/view/world/data/things.json")


def book():
    """A bound book standing upright, its spine to +z: boards that stand proud of the pages, a spine rounded over five raised bands, and the
    pages' own edges. A picture is laid over the spine (2 to 3 across), the front board (0 to 1) and the back (4 to 5)."""
    H, W, D = 0.26, 0.046, 0.185
    t = Thing()
    import bmesh

    bm = bmesh.new()
    bands = [0.16, 0.33, 0.5, 0.67, 0.84]
    rows = sorted({0, 0.012, 0.988, 1, *[b + o for b in bands for o in (-0.017, -0.009, 0.009, 0.017)]})
    grid = []
    for v in rows:
        proud = 0.0022 if any(abs(v - b) < 0.0095 for b in bands) else 0
        cap = 0.0012 if v in (0, 1) else 0
        line = []
        for k in range(9):
            a = -math.pi / 2 + math.pi * k / 8
            line.append(bm.verts.new((math.sin(a) * (W / 2 + proud * 0.4 - cap), v * H - H / 2, D / 2 - 0.012 + math.cos(a) * (0.0145 + proud - cap))))
        grid.append(line)
    for low, high in zip(grid[:-1], grid[1:]):
        for k in range(8):
            bm.faces.new([low[k], low[k + 1], high[k + 1], high[k]])
    t.add("cover", bm, uv=lambda at, n: (2.5 + max(-0.499, min(0.499, at.x / W)), max(0, min(1, at.y / H + 0.5))))
    for s in (1, -1):
        side = lambda at, n, s=s: ((0 if s > 0 else 4) + max(0.001, min(0.999, 0.5 + at.z / D)), max(0, min(1, at.y / H + 0.5)))
        t.add("cover", slab(0.0036, H, D - 0.012, 0.0013, 2), place=put(s * (W / 2 - 0.0018), 0, -0.006), uv=side)
    # The pages: their edges a little hollow in front, as a book's are.
    bm = bmesh.new()
    line = [(-W / 2 + 0.0036, D / 2 - 0.012)] + [(-W / 2 + 0.0036 + (W - 0.0072) * k / 6, -D / 2 + 0.008 + 0.006 * math.sin(math.pi * k / 6)) for k in range(7)] + [(W / 2 - 0.0036, D / 2 - 0.012)]
    low = [bm.verts.new((x, -H / 2 + 0.004, z)) for x, z in line]
    high = [bm.verts.new((x, H / 2 - 0.004, z)) for x, z in line]
    for k in range(len(line) - 1):
        bm.faces.new([low[k], high[k], high[k + 1], low[k + 1]])
    bm.faces.new(low)
    bm.faces.new(high[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    t.add("pages", bm, "#efe2c4", uv=lambda at, n: (at.x / W + 0.5, at.y / H + 0.5))
    return t


def scroll():
    """A clue: parchment rolled on two rods, tied with a cord and sealed."""
    t = Thing()
    spiral = []
    for k in range(120):
        a = k * 0.16
        spiral.append((math.cos(a) * (0.016 + k * 0.000145), math.sin(a) * (0.016 + k * 0.000145)))
    import bmesh

    bm = bmesh.new()
    ends = [[bm.verts.new((x, y, z)) for y, z in spiral] for x in (-0.13, -0.05, 0.05, 0.13)]
    for a, b in zip(ends[:-1], ends[1:]):
        for k in range(len(spiral) - 1):
            bm.faces.new([a[k], a[k + 1], b[k + 1], b[k]])
    t.add("paper", bm, "#ecd6a6", uv=lambda at, n: (at.x * 8, math.atan2(at.z, at.y)))
    for s in (1, -1):
        t.add("wood", lathe([(0, -0.01), (0.008, -0.01), (0.008, 0.02), (0.017, 0.026), (0.02, 0.036), (0.012, 0.046), (0.006, 0.05), (0.011, 0.058), (0, 0.068)], 18), "#7a4522", put(s * 0.13, 0, 0, rz=-s * math.pi / 2))
        t.add("brass", lathe([(0.0085, 0.018), (0.0185, 0.022), (0.0185, 0.026), (0.0085, 0.028)], 18), "#d9a441", put(s * 0.13, 0, 0, rz=-s * math.pi / 2))
    for x in (-0.006, 0.006):
        t.add("cord", wire([(x, math.cos(a) * 0.0355, math.sin(a) * 0.0355) for a in (2 * math.pi * k / 28 for k in range(28))], 0.0024, 7, True), "#a03a4a")
    t.add("wax", lathe([(0, 0.006), (0.009, 0.006), (0.011, 0.0085), (0.015, 0.0075), (0.0175, 0.003), (0.0165, 0), (0, 0)], 22), "#b5242c", put(0, 0, 0.0345, rx=math.pi / 2))
    for k in range(5):
        t.add("wax", slab(0.0016, 0.0085, 0.0014, 0.0005, 1), "#d8474a", put(0, 0, 0.041, rz=k * math.pi / 5))
    return t


def tier(k):
    """One piece of Kai's tower: a cut stone, each smaller and turned from the last, with a collar of gold wire to sit the next one in."""
    t = Thing()
    r, H, sides = 0.088 - k * 0.011, 0.17, (8, 6, 8, 6, 5)[k]
    turn = math.pi / sides
    import bmesh

    bm = bmesh.new()
    rings = [(0.62, -0.5, 0), (1.0, -0.3, turn), (0.86, 0.0, 0), (1.0, 0.3, turn), (0.55, 0.5, 0)]
    rows = [[bm.verts.new((math.sin(a) * r * f, y * H, math.cos(a) * r * f)) for a in (off + 2 * math.pi * s / sides for s in range(sides))] for f, y, off in rings]
    for (low, high), (a, b) in zip(zip(rows[:-1], rows[1:]), zip(rings[:-1], rings[1:])):
        for s in range(sides):
            ahead = a[2] < b[2]
            n = (s + 1) % sides
            if ahead:
                bm.faces.new([low[s], low[n], high[s]])
                bm.faces.new([low[n], high[n], high[s]])
            else:
                bm.faces.new([low[s], high[n], high[s]])
                bm.faces.new([low[s], low[n], high[n]])
    bm.faces.new(rows[0][::-1])
    bm.faces.new(rows[-1])
    if k == 4:
        tip = bm.verts.new((0, 0.86 * H, 0))
        top = rows[-1]
        for face in [f for f in bm.faces if all(v in top for v in f.verts)]:
            bm.faces.remove(face)
        for s in range(sides):
            bm.faces.new([top[s], top[(s + 1) % sides], tip])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    t.add("crystal", bm, ("#7fe6ff", "#9fb4ff", "#7ff0e0", "#c9a8ff", "#fff0b8")[k])
    for y in (-0.5, 0.5) if k < 4 else (-0.5,):
        far = r * (0.62 if y < 0 else 0.55) + 0.002
        t.add("brass", wire([(math.sin(a) * far, y * H, math.cos(a) * far) for a in (2 * math.pi * s / 30 for s in range(30))], 0.0034, 8, True), "#e0ac48")
    for s in range(sides):
        a = 2 * math.pi * s / sides + turn
        t.add("brass", wire([(math.sin(a) * r * 0.6, -0.5 * H, math.cos(a) * r * 0.6), (math.sin(a) * r * 1.02, -0.3 * H, math.cos(a) * r * 1.02), (math.sin(a) * r * 1.03, 0.0, math.cos(a) * r * 1.03), (math.sin(a) * r * 1.02, 0.3 * H, math.cos(a) * r * 1.02)], 0.0016, 5), "#e0ac48")
    return t


def main():
    made = {"book": book(), "scroll": scroll()}
    for k in range(5):
        made[f"tier{k}"] = tier(k)
    for name, build in RELICS.items():
        made[f"relic-{name}"] = build()
    for name, build in {**LIVING, **TOYS, **LARDER, **CLOSET, **COATS, **CARDS, **HARP, **VANITY}.items():
        made[name] = build()
    made["stand"] = Thing()
    stand(made["stand"])
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump({name: thing.packed() for name, thing in made.items()}, open(OUT, "w"))
    for name, thing in made.items():
        print(name, thing.count(), "triangles")
    print(os.path.getsize(OUT) // 1024, "KB")


main()
