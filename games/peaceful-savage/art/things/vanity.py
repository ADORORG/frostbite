"""Mama's vanity, and the frames of the looking glasses about the house, cut from the same cloth. The vanity is one ribbon of mother of pearl: it lies along
the floor, turns up and over into the top, and winds in on itself at the end like a nautilus, round a drawer. A second ribbon springs from the
top and holds a round glass in its crook, as an old moon holds the new. Its front is +z, and its back is to the wall."""

import math

import bmesh
import numpy as np
from mathutils import Vector

from harp import along, through
from solids import Thing, lathe, orb, put, wire

GOLD, PEARL = "#e2ae4c", "#fff4ea"
FRONT = Vector((0, 0, 1))
# Where the round glass is, and how big; the game hangs the glass itself (src/view/world/vanity.ts has the same).
MOON, ROUND, PROUD = (-0.03, 1.27), 0.33, -0.15


class Ribbon:
    """A band laid along a line in the plane of the wall: each row says where it is, half how thick, and half how deep."""

    def __init__(self, rows, steps, sides=20, closed=False):
        self.line = through(rows, steps + 1, closed=closed)
        self.steps, self.sides, self.closed = steps, sides, closed

    def on(self, k, angle, off=0.0):
        """On its skin: `angle` from its left side as it goes, by way of the front."""
        n = self.steps
        a, b = (self.line[n - 1], self.line[1]) if self.closed and k in (0, n) else (self.line[max(0, k - 1)], self.line[min(n, k + 1)])
        way = Vector(b[:3] - a[:3]).normalized()
        left = FRONT.cross(way).normalized()
        x, y, z, thick, deep = self.line[k][:5]
        c, s = math.cos(angle), math.sin(angle)
        # Its face is nearly flat and its edges are full.
        u, v = math.copysign(abs(c) ** 0.72, c) * (thick + off), math.copysign(abs(s) ** 0.86, s) * (deep + off)
        return Vector((x, y, z)) + left * u + left.cross(way) * -v

    def skin(self, t, inlaid=None):
        """`inlaid(k, angle)` says which part of it is wood."""
        bms, verts = {}, {}

        def corner(name, k, s):
            at = (name, k % self.steps if self.closed else k, s % self.sides)
            if at not in verts:
                verts[at] = bms[name].verts.new(self.on(k, 2 * math.pi * (s % self.sides) / self.sides))
            return verts[at]

        for k in range(self.steps):
            for s in range(self.sides):
                name = "board" if inlaid and inlaid(k, 2 * math.pi * (s + 0.5) / self.sides) else "shell"
                bms.setdefault(name, bmesh.new())
                bms[name].faces.new([corner(name, k, s), corner(name, k, s + 1), corner(name, k + 1, s + 1), corner(name, k + 1, s)])
        if not self.closed:
            bms["shell"].faces.new([corner("shell", 0, s) for s in range(self.sides)])
            bms["shell"].faces.new([corner("shell", self.steps, s) for s in range(self.sides)][::-1])
        for name, bm in bms.items():
            bm.normal_update()
            out = 0
            for f in bm.faces:
                at = f.calc_center_median()
                near = self.line[np.argmin(np.linalg.norm(self.line[:, :2] - np.array(at)[:2], axis=1)), :3]
                out += (at - Vector(near)).dot(f.normal)
            if out < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
            t.add(name, bm)


BODY = [
    (0.352, 0.013, 0.0, 0.003, 0.02),
    (0.346, 0.014, 0.0, 0.006, 0.062),
    (0.325, 0.016, 0.0, 0.01, 0.104),
    (0.285, 0.019, 0.0, 0.015, 0.138),
    (0.215, 0.022, 0.0, 0.019, 0.163),
    (0.06, 0.023, 0.0, 0.021, 0.178),
    (-0.17, 0.028, 0.0, 0.022, 0.178),
    (-0.33, 0.082, 0.0, 0.025, 0.166),
    (-0.408, 0.225, 0.0, 0.028, 0.152),
    (-0.415, 0.42, 0.0, 0.028, 0.15),
    (-0.368, 0.6, 0.0, 0.028, 0.165),
    (-0.26, 0.722, 0.0, 0.027, 0.188),
    (-0.1, 0.76, 0.0, 0.025, 0.205),
    (0.1, 0.76, 0.0, 0.024, 0.205),
    (0.27, 0.745, 0.0, 0.024, 0.2),
    (0.38, 0.68, 0.0, 0.024, 0.196),
    (0.414, 0.58, 0.0, 0.023, 0.194),
    (0.378, 0.484, 0.0, 0.022, 0.192),
    (0.29, 0.448, 0.0, 0.021, 0.19),
    (0.202, 0.486, 0.0, 0.019, 0.188),
    (0.18, 0.565, 0.0, 0.016, 0.186),
    (0.208, 0.623, 0.0, 0.012, 0.18),
    (0.25, 0.645, 0.0, 0.008, 0.166),
    (0.284, 0.647, 0.0, 0.003, 0.12),
]


def moonlit(t):
    """The ribbon the glass lies in: up from the top, round it by the left, and away to nothing on the right."""
    x, y = MOON
    ring = lambda deg, far: (x + math.cos(math.radians(deg)) * (ROUND + far), y + math.sin(math.radians(deg)) * (ROUND + far))
    rows = [(-0.2, 0.772, PROUD + 0.03, 0.016, 0.026), (-0.293, 0.86, PROUD + 0.015, 0.02, 0.026), (-0.356, 0.99, PROUD, 0.027, 0.027)]
    for deg, thick, deep in ((196, 0.036, 0.03), (172, 0.041, 0.032), (146, 0.041, 0.032), (120, 0.037, 0.031), (94, 0.031, 0.028), (68, 0.025, 0.025), (42, 0.019, 0.022), (16, 0.0135, 0.018), (-8, 0.009, 0.014), (-30, 0.003, 0.008)):
        rows.append((*ring(deg, 0.006 + thick * 0.86), PROUD, thick, deep))
    band = Ribbon(rows, 74, 18)
    band.skin(t)
    line = [band.on(k, math.pi / 2, 0.0012) for k in range(4, 72, 2)]
    t.add("light", wire(line, 0.0034, 5), uv=along(line))
    # Pearls that light, let into the ribbon, smaller and smaller.
    for n in range(11):
        k = 24 + round(n * 4.2)
        t.add("pearl", orb(0.0135 - 0.0007 * n, 14, 10), PEARL, put(*band.on(k, 1.02, 0.001)))
    turn = [2 * math.pi * k / 64 for k in range(64)]
    t.add("brass", wire([(x + math.cos(a) * (ROUND + 0.002), y + math.sin(a) * (ROUND + 0.002), PROUD + 0.004) for a in turn], 0.0074, 10, True), GOLD)
    # Behind it a ring of light that falls on the wall.
    halo = [(x + math.cos(a) * (ROUND + 0.012), y + math.sin(a) * (ROUND + 0.012), PROUD - 0.032) for a in (*turn, 2 * math.pi)]
    t.add("light", wire(halo, 0.0065, 6), uv=along(halo))
    # Its back: a leaf with one side only, the side to the room, for a glass shows what is behind it to whoever looks out of it.
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((math.cos(a) * ROUND, math.sin(a) * ROUND, 0)) for a in turn])
    bm.normal_update()
    t.add("brass", bm, "#b98838", put(x, y, PROUD - 0.03))


def small_glass(t):
    """A little glass to look closely in, on a gold stalk."""
    stalk = [tuple(q) for q in through([(0.2, 0.772, -0.12), (0.262, 0.83, -0.105), (0.345, 0.9, -0.085), (0.362, 0.985, -0.07)], 22)]
    t.add("brass", wire(stalk, lambda s: 0.0075 - 0.0035 * s, 10), GOLD)
    face = put(0.362, 1.052, -0.062, ry=-0.5, rx=0.0) @ put(rx=math.pi / 2)
    t.add("brass", lathe([(0, -0.009), (0.058, -0.009), (0.068, -0.003), (0.068, 0.005), (0.062, 0.009), (0.058, 0.004), (0, 0.004)], 36), GOLD, face)
    t.add("silver", lathe([(0, 0.0048), (0.0578, 0.0048), (0.0578, 0.003)][::-1], 36), "#dfe6f4", face)


def nautilus(t):
    """The drawer the ribbon winds round: its front a rose of wood in rings of gold, with a pearl to pull it by."""
    here = put(0.292, 0.556, 0.0) @ put(rx=math.pi / 2)
    t.add("drawer", lathe([(0, -0.17), (0.07, -0.17), (0.07, 0.178), (0.064, 0.186), (0.04, 0.19), (0, 0.19)], 36), "#7c2f1a", here)
    for far, high in ((0.0665, 0.183), (0.045, 0.1885), (0.026, 0.19)):
        t.add("drawergold", lathe([(far - 0.0022, high - 0.002), (far + 0.0022, high - 0.002), (far + 0.0016, high + 0.0026), (far - 0.0016, high + 0.0026), (far - 0.0022, high - 0.002)], 36), GOLD, here)
    t.add("drawergold", lathe([(0, 0.186), (0.0075, 0.186), (0.005, 0.2), (0.0095, 0.204), (0, 0.206)], 16), GOLD, here)
    t.add("drawerpearl", orb(0.0115, 16, 12), PEARL, put(0.292, 0.556, 0.213))


def pouffe(t):
    """A seat to draw up, tucked in where the ribbon turns: velvet gathered in channels over a ring of gold."""
    x, z, foot = -0.1, 0.012, 0.0445
    outline = [(0.0, 0.05), (0.118, 0.05), (0.142, 0.07), (0.158, 0.12), (0.162, 0.18), (0.158, 0.24), (0.144, 0.289), (0.112, 0.317), (0.06, 0.326), (0.014, 0.32), (0, 0.317)]
    bm = bmesh.new()
    sides = 96
    rings = []
    for r, y in outline:
        if r < 1e-6:
            rings.append([bm.verts.new((0, y, 0))])
            continue
        gather = 0.05 * min(1, r / 0.12)
        rings.append([bm.verts.new((math.sin(a) * r * (1 - gather + gather * abs(math.cos(a * 8)) ** 0.6), y, math.cos(a) * r * (1 - gather + gather * abs(math.cos(a * 8)) ** 0.6))) for a in (2 * math.pi * k / sides for k in range(sides))])
    for low, high in zip(rings[:-1], rings[1:]):
        for k in range(sides):
            n = (k + 1) % sides
            corners = list(dict.fromkeys([low[k % len(low)], low[n % len(low)], high[n % len(high)], high[k % len(high)]]))
            if len(corners) > 2:
                bm.faces.new(corners)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    t.add("velvet", bm, "#ffffff", put(x, foot, z))
    t.add("brass", lathe([(0, 0), (0.118, 0), (0.128, 0.006), (0.124, 0.02), (0.112, 0.028), (0.112, 0.042), (0.127, 0.05), (0.127, 0.058), (0, 0.058)], 48), GOLD, put(x, foot - 0.003, z))
    t.add("brass", orb(0.0125, 14, 10), GOLD, put(x, foot + 0.319, z))


def on_top(t):
    """What is always out: a dish of pearls and a ring, and a pick for her hair in its cup."""
    y = 0.782
    dish = put(0.1, y, 0.095)
    t.add("brass", lathe([(0, 0.003), (0.03, 0.003), (0.047, 0.012), (0.053, 0.021), (0.0555, 0.0205), (0.05, 0.01), (0.034, 0), (0, 0)][::-1], 32), GOLD, dish)
    for k in range(17):
        a = 2 * math.pi * k / 17
        t.add("beads", orb(0.0056, 10, 8), PEARL, put(0.1 + math.cos(a) * 0.031, y + 0.0115, 0.095 + math.sin(a) * 0.031))
    ring = [(0.1 + math.cos(a) * 0.0105, y + 0.0062, 0.093 + math.sin(a) * 0.0105) for a in (2 * math.pi * k / 20 for k in range(20))]
    t.add("brass", wire(ring, 0.0018, 6, True), GOLD)
    cup = (0.17, y - 0.004, -0.035)
    t.add("shell", lathe([(0, 0.006), (0.024, 0.006), (0.03, 0.03), (0.027, 0.07), (0.0295, 0.0715), (0.0335, 0.03), (0.027, 0.0), (0, 0)][::-1], 28), "#ffffff", put(*cup))
    lean = put(cup[0], cup[1] + 0.012, cup[2], rz=-0.14, ry=0.35)
    for k in range(8):
        x = (k - 3.5) * 0.0056
        t.add("brass", wire([(x * 0.72, 0.0, 0), (x, 0.06, 0), (x * 1.12, 0.098, 0)], lambda s: 0.0009 + 0.0009 * s, 5), GOLD, lean)
    grip = [tuple(q) for q in through([(-0.025, 0.1, 0), (-0.018, 0.125, 0), (-0.024, 0.158, 0), (0, 0.18, 0), (0.024, 0.158, 0), (0.018, 0.125, 0), (0.025, 0.1, 0), (0, 0.094, 0), (-0.025, 0.1, 0)], 44)][:-1]
    t.add("brass", wire(grip, 0.0036, 8, True), GOLD, lean)


def vanity():
    t = Thing()
    body = Ribbon(BODY, 132, 24)
    top = [k for k in range(133) if body.line[k, 1] > 0.74 and -0.2 < body.line[k, 0] < 0.28]
    # The way it goes along the top, its left side is up: there it is laid with wood.
    body.skin(t, lambda k, a: top[0] <= k < top[-1] and (a < 0.9 or a > 2 * math.pi - 0.9))
    edge = round(0.9 / (2 * math.pi) * 24) / 24 * 2 * math.pi
    around = [body.on(k, edge, 0.0003) for k in range(top[0], top[-1] + 1, 2)] + [body.on(k, -edge, 0.0003) for k in range(top[-1], top[0] - 1, -2)]
    t.add("brass", wire(around, 0.0032, 6, True), GOLD)
    for side in (math.pi / 2, -math.pi / 2):
        line = [body.on(k, side, 0.0012) for k in range(6, 124, 2)]
        t.add("light", wire(line, 0.0034, 5), uv=along(line))
    moonlit(t)
    small_glass(t)
    nautilus(t)
    pouffe(t)
    on_top(t)
    return t


def scent(outline, colour, neck, stopper):
    """A bottle of scent: thick glass, what is in it, and a stopper of gold."""
    t = Thing()
    t.add("glass", lathe(outline[::-1], 28), colour)
    inner = [(0, 0.006)] + [(r * 0.8, max(0.006, y)) for r, y in outline[1:-1] if y < neck * 0.72] + [(0, neck * 0.7)]
    t.add("scent", lathe(inner[::-1], 20), colour)
    t.add("brass", lathe([(0, neck - 0.002), (0.0085, neck - 0.002), (0.0085, neck + 0.01), (0.005, neck + 0.012), (0, neck + 0.012)][::-1], 18), GOLD)
    t.add("brass", lathe([(r, y + neck + 0.01) for r, y in stopper][::-1], 18), GOLD)
    return t


def scent0():
    tear = [(0, 0), (0.02, 0), (0.029, 0.012), (0.031, 0.026), (0.026, 0.046), (0.016, 0.07), (0.009, 0.09), (0, 0.092)]
    return scent(tear, "#ffb46a", 0.09, [(0, 0), (0.004, 0), (0.0095, 0.012), (0.008, 0.022), (0.002, 0.04), (0, 0.042)])


def scent1():
    moon = [(0, 0), (0.014, 0), (0.027, 0.008), (0.036, 0.026), (0.033, 0.045), (0.02, 0.058), (0.0095, 0.062), (0, 0.064)]
    return scent(moon, "#c79bff", 0.062, [(0, 0), (0.005, 0), (0.0145, 0.01), (0.0145, 0.018), (0.005, 0.028), (0, 0.028)])


def scent2():
    gourd = [(0, 0), (0.017, 0), (0.0245, 0.01), (0.022, 0.025), (0.0145, 0.037), (0.0175, 0.05), (0.0155, 0.062), (0.0085, 0.072), (0, 0.074)]
    return scent(gourd, "#7fe0d2", 0.072, [(0, 0), (0.004, 0), (0.011, 0.009), (0.004, 0.019), (0, 0.019)])


def mirrorframe():
    """The frame of a tall looking glass a metre across and 1.6 high: the ribbon round it, full on one side and fine on the other, and a gold
    bow that lifts off over the top and curls."""
    t = Thing()
    rows = []
    for k in range(25):
        a = 2 * math.pi * k / 24
        thick = 0.0215 + 0.0085 * math.cos(a - math.radians(200))
        far = thick * 0.55
        rows.append((math.cos(a) * (0.5 + far), math.sin(a) * (0.8 + far), 0.004, thick, 0.03))
    band = Ribbon(rows, 96, 16, closed=True)
    band.skin(t)
    line = [band.on(k % 96, math.pi / 2, 0.0012) for k in range(97)]
    t.add("light", wire(line, 0.0045, 6), uv=along(line))
    # The bow lies on the ribbon at the left and leaves it as it climbs.
    path = []
    for deg, lift, z in ((214, 0.034, 0.03), (190, 0.035, 0.034), (166, 0.035, 0.034), (142, 0.041, 0.03), (120, 0.062, 0.024), (100, 0.092, 0.02), (82, 0.108, 0.02)):
        a = math.radians(deg)
        path.append((math.cos(a) * (0.5 + min(lift, 0.034 + 0.4 * max(0, lift - 0.034))), math.sin(a) * (0.8 + lift), z))
    mid, r = (path[-1][0] + 0.004, path[-1][1] - 0.052), 0.052
    for k in range(1, 23):
        a = math.pi / 2 - k * 0.42
        path.append((mid[0] + math.cos(a) * r * math.exp(-0.085 * k), mid[1] + math.sin(a) * r * math.exp(-0.085 * k), 0.02))
    bow = [tuple(q) for q in through(path, 90)]
    t.add("brass", wire(bow, lambda s: 0.0035 + 0.0075 * math.sin(math.pi * min(1, s * 1.15 + 0.08)) ** 0.7 if s < 0.8 else 0.0042, 9), GOLD)
    t.add("pearl", orb(0.0125, 16, 12), PEARL, put(mid[0], mid[1], 0.03))
    return t


VANITY = {"mirrorframe": mirrorframe, "scent0": scent0, "scent1": scent1, "scent2": scent2, "vanity": vanity}
