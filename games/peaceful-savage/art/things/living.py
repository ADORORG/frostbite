"""What makes the place answer: the fire bowls at the foot of the porch steps, the children's blocks and balls, and the broken earth the great
snake throws up."""

import math
import random

import bmesh
from mathutils import Vector, noise

from solids import Thing, lathe, plate, put, slab, wire


def pushed(bm, much, fine, seed=0.0, where=None):
    """Hand-made: every point moved a little along its own way out, by a noise in space."""
    bm.normal_update()
    moves = [(v, v.normal * noise.noise(v.co * fine + Vector((seed, seed * 2.1, 0))) * much * (where(v.co) if where else 1)) for v in bm.verts]
    for v, by in moves:
        v.co += by
    return bm


def cut_stone(r, seed, planes=13, flat=0.82, fine=3):
    """A ball cut by a dozen flat faces, so it has edges like split rock."""
    roll = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=fine, radius=r)
    ways = []
    for k in range(planes):
        y = 1 - ((k + 0.5) / planes) * 2
        a, out = k * 2.399 + roll.random() * 1.2, math.sqrt(1 - y * y)
        ways.append((Vector((math.cos(a) * out, y, math.sin(a) * out)), r * (0.62 + 0.26 * roll.random())))
    for v in bm.verts:
        for way, deep in ways:
            v.co -= way * max(0, v.co.dot(way) - deep)
        v.co.y *= flat
    return pushed(bm, r * 0.05, 9 / r * 0.2, seed)


def firebowl():
    """A wide bowl of beaten bronze, its lip rolled over and studded, held in three horned feet on a turned stone foot, full of charred wood
    and stones."""
    t = Thing()
    dent = lambda at: 1 if 0.4 < at.y < 0.66 else 0.2
    outer = [(0.0, 0.33), (0.1, 0.332), (0.22, 0.36), (0.33, 0.42), (0.405, 0.5), (0.44, 0.585), (0.45, 0.64)]
    lip = [(0.462, 0.655), (0.478, 0.668), (0.482, 0.684), (0.47, 0.697), (0.45, 0.695), (0.436, 0.682), (0.43, 0.66)]
    inner = [(0.418, 0.6), (0.38, 0.52), (0.3, 0.45), (0.18, 0.41), (0, 0.4)]
    t.add("bronze", pushed(lathe(outer + lip + inner, 56), 0.012, 17, 3, dent), "#b87a45")
    for k in range(24):
        a = 2 * math.pi * k / 24
        stud = lathe([(0, 0.0095), (0.0075, 0.007), (0.011, 0)], 8)
        t.add("brass", stud, "#e3b04f", put(math.sin(a) * 0.446, 0.628, math.cos(a) * 0.446, ry=a) @ put(rx=math.pi / 2))
    t.add("brass", wire([(math.sin(a) * 0.449, 0.605, math.cos(a) * 0.449) for a in (2 * math.pi * s / 72 for s in range(48))], 0.0065, 6, True), "#e3b04f")
    # Two rings to carry it by, hung from lugs.
    for s in (1, -1):
        t.add("bronze", slab(0.05, 0.06, 0.03, 0.008), "#8c5a32", put(s * 0.462, 0.56, 0))
        t.add("brass", wire([(s * 0.488, 0.485 + math.cos(a) * 0.066, math.sin(a) * 0.066) for a in (2 * math.pi * k / 30 for k in range(30))], 0.0085, 9, True), "#d9a441")
    for k in range(3):
        a = 2 * math.pi * (k + 0.5) / 3
        out = lambda r, y: (math.sin(a) * r, y, math.cos(a) * r)
        leg = [out(0.2, 0.05), out(0.27, 0.09), out(0.315, 0.18), out(0.33, 0.28), out(0.36, 0.38), out(0.43, 0.46), out(0.505, 0.5), out(0.545, 0.485)]
        t.add("bronze", wire(leg, lambda u: 0.031 * (1 - 0.62 * u) + 0.004, 12), "#9a6438")
    foot = [(0, 0.0), (0.3, 0), (0.318, 0.012), (0.318, 0.045), (0.3, 0.06), (0.262, 0.07), (0.2, 0.1), (0.15, 0.16), (0.13, 0.235), (0.15, 0.3), (0.2, 0.335), (0, 0.345)]
    t.add("stone", pushed(lathe(foot, 40), 0.007, 14, 9), "#8d8074")
    # What burns: split logs laid across one another, charred through, and river stones round them.
    roll = random.Random(5)
    for k in range(7):
        a = k * 2 * math.pi / 7 + roll.random() * 0.3
        log = pushed(lathe([(0, -0.2), (0.034, -0.198), (0.043, -0.15), (0.04, 0), (0.036, 0.14), (0.024, 0.2), (0, 0.206)], 9), 0.016, 22, k)
        t.add("char", log, "#2a1c16", put(math.sin(a) * 0.11, 0.55 + 0.016 * (k % 3), math.cos(a) * 0.11, ry=a) @ put(0, 0, 0, rx=-0.98))
    for k in range(17):
        a, far = k * 2.399, 0.16 + 0.17 * ((k * 0.618) % 1)
        t.add("ember", cut_stone(0.05 + 0.022 * roll.random(), k, fine=2), "#5b4036", put(math.sin(a) * far, 0.47 + far * 0.28, math.cos(a) * far, ry=a))
    return t


def block(colour, sign):
    """A child's wooden block with rolled edges, a painted face let into each side and a sign cut in it: a star, a moon, a heart."""
    t = Thing()
    s = 0.17
    t.add("wood", slab(s, s, s, 0.014, 2), "#e9cf9d")
    turns = [put(), put(ry=math.pi / 2), put(ry=math.pi), put(ry=-math.pi / 2), put(rx=math.pi / 2), put(rx=-math.pi / 2)]
    if sign == "star":
        shape = [(math.sin(k * math.pi / 5) * (0.05 if k % 2 == 0 else 0.0215), math.cos(k * math.pi / 5) * (0.05 if k % 2 == 0 else 0.0215)) for k in range(10)]
    elif sign == "moon":
        shape = [(0.047 * math.cos(a), 0.047 * math.sin(a)) for a in (0.7 + k * (2 * math.pi - 1.4) / 18 for k in range(19))]
        shape += [(0.022 + 0.035 * math.cos(a), 0.035 * math.sin(a)) for a in (-1.15 - k * (2 * math.pi - 2.3) / 14 for k in range(1, 14))]
    else:
        shape = [(0.0032 * 16 * math.sin(a) ** 3 * 0.92, 0.0029 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))) for a in (2 * math.pi * k / 26 for k in range(26))]
    for turn in turns:
        t.add("lacquer", slab(s * 0.78, s * 0.78, 0.004, 0.0015, 1), colour, turn @ put(0, 0, s / 2))
        t.add("paint", plate(shape, 0.005, 0.001, 1), "#fff3d6", turn @ put(0, 0, s / 2 + 0.0015))
    return t


def toy_ball():
    """A ball of eight leather panels in two colours, sewn together, with a button at each end."""
    t = Thing()
    r = 0.155
    for k in range(8):
        bm = bmesh.new()
        rows = []
        for i in range(13):
            up = math.pi * i / 12
            row = []
            for j in range(5):
                a = 2 * math.pi * (k + j / 4) / 8
                puff = 1 + 0.035 * math.sin(math.pi * j / 4) * math.sin(up)
                row.append(bm.verts.new((math.sin(up) * math.sin(a) * r * puff, math.cos(up) * r, math.sin(up) * math.cos(a) * r * puff)))
            rows.append(row)
        for low, high in zip(rows[:-1], rows[1:]):
            for j in range(4):
                bm.faces.new([low[j], high[j], high[j + 1], low[j + 1]])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        t.add("leather", bm, ("#d8472f", "#f4c25b")[k % 2])
    for s in (1, -1):
        t.add("leather", lathe([(0, 0.007), (0.015, 0.006), (0.021, 0.002), (0.022, -0.004)], 18), "#2f6f7a", put(0, s * (r - 0.001), 0, rx=0 if s > 0 else math.pi))
    return t


def clod(seed):
    """A lump of turned earth with a skin of turf still on it."""
    t = Thing()
    t.add("soil", cut_stone(0.5, seed, 15, 0.86), "#6b4a32")
    return t


LIVING = {
    "ball": toy_ball,
    "block-heart": lambda: block("#e2466b", "heart"),
    "block-moon": lambda: block("#3a6fd8", "moon"),
    "block-star": lambda: block("#2fa58c", "star"),
    "clod": lambda: clod(4),
    "firebowl": firebowl,
}
