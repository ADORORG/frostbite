"""What is in the fridge and the wardrobe, and what the family eats and drinks: a round-cornered fridge with two doors and lit shelves full of
food, a wardrobe of bent wood with its rail of clothes, and the things a hand takes to a mouth, each with the bites gone out of it."""

import math
import random

import bmesh
from mathutils import Matrix, Vector

from living import pushed
from solids import Thing, lathe, orb, plate, put, slab, wire


def loft(rings, capped=(True, True)):
    """A skin over rings of as many points each."""
    bm = bmesh.new()
    rows = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rows[0])
    for low, high in zip(rows[:-1], rows[1:]):
        for k in range(n):
            bm.faces.new([low[k], low[(k + 1) % n], high[(k + 1) % n], high[k]])
    if capped[0]:
        bm.faces.new(rows[0][::-1])
    if capped[1]:
        bm.faces.new(rows[-1])
    return bm


def outline(w, h, r, inset=0.0, z=0.0, steps=7, x=0.0, y=0.0):
    """A rectangle with round corners, seen from the front, its middle at (x, y)."""
    a, b, r = w / 2 - inset, h / 2 - inset, max(0.004, r - inset)
    out = []
    for cx, cy, start in ((a - r, -b + r, -90), (a - r, b - r, 0), (-a + r, b - r, 90), (-a + r, -b + r, 180)):
        for k in range(steps):
            t = math.radians(start + 90 * k / (steps - 1))
            out.append((x + cx + math.cos(t) * r, y + cy + math.sin(t) * r, z))
    return out


def shell(t, stuff, lining, w, h, d, r, thick, back, colour, inner):
    """An open box with round corners, facing +z: its skin, its lip, and the lining inside."""
    mid = h / 2
    f = d / 2
    ring = lambda inset, z: outline(w, h, r, inset, z, 8, 0, mid)
    t.add(stuff, loft([ring(0.05, -f), ring(0.014, -f + 0.004), ring(0, -f + 0.02), ring(0, f - 0.014), ring(0.004, f - 0.004), ring(0.014, f), ring(thick - 0.008, f), ring(thick, f - 0.008)], (True, False)), colour)
    t.add(lining, loft([ring(thick, f - 0.008), ring(thick, -f + back + 0.03), ring(thick + 0.012, -f + back + 0.008), ring(thick + 0.03, -f + back)], (False, True)), inner)


def door(t, stuff, w, h, r, thick, colour, deep=0.012):
    """A door hung at x = 0 and shut at z = 0, its face a little pillowed."""
    mid = h / 2
    ring = lambda inset, z: outline(w, h, r, inset, z, 8, w / 2, mid)
    t.add(stuff, loft([ring(0.012, 0), ring(0.003, 0.003), ring(0, 0.01), ring(0, thick - 0.018), ring(0.004, thick - 0.007), ring(0.012, thick - 0.001), *[ring(0.012 + (min(w, h) / 2 - 0.02) * k / 6, thick - 0.001 + deep * math.sin(math.pi / 2 * k / 6)) for k in range(1, 7)]]), colour)


def bitten(bm, bites, flesh, skin):
    """Takes bites out of a solid: whatever is inside a bite is pushed back to its edge. Answers the colour of each face."""
    marked = set()
    for at, r, way in bites:
        at, way = Vector(at), Vector(way).normalized()
        for v in bm.verts:
            off = v.co - at
            if off.length < r:
                # Out along the way of the bite to the far side of the ball.
                b = off.dot(way)
                v.co += way * (-b + math.sqrt(max(0, b * b - off.length_squared + r * r)))
                marked.add(v)
    faces = {f.index for f in bm.faces if sum(v in marked for v in f.verts) >= 2}
    return lambda face: flesh if face.index in faces else (skin(face) if callable(skin) else skin)


# ---- Food ----

def apple_shape(r, u=20, v=14):
    bm = orb(r, u, v)
    for p in bm.verts:
        y = p.co.y / r
        out = math.hypot(p.co.x, p.co.z) / r
        p.co.y = r * (y * 0.92 - 0.24 * math.exp(-((out / 0.3) ** 2)) * (1 if y > 0 else -0.6))
        a = math.atan2(p.co.x, p.co.z)
        k = 1 + 0.05 * y + (0.02 * math.cos(a * 5) if y < -0.3 else 0)
        p.co.x *= k
        p.co.z *= k
    return bm


def mixed(a, b, t):
    t = max(0, min(1, t))
    pa, pb = ([int(c[k : k + 2], 16) for k in (1, 3, 5)] for c in (a, b))
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(pa, pb))


def apple(t, place, r=0.037, colour="#b8202a", other="#e0b03a", stuff="fruit", seed=0.0, u=16, v=12):
    bm = apple_shape(r, u, v)
    bm.faces.ensure_lookup_table()
    t.add(stuff, bm, lambda f: mixed(colour, other, 0.75 * max(0, math.sin(f.calc_center_median().x / r * 2 + seed)) * (0.4 + 0.6 * abs(f.calc_center_median().y / r))), place)
    t.add("rough", wire([(0, r * 0.6, 0), (0.002, r * 0.9, 0.001), (0.005, r * 1.22, 0.003)], 0.0017, 5), "#5b3a1e", place)


def orange(t, place, r=0.036, colour="#ef8a1c", stuff="rough"):
    t.add(stuff, pushed(orb(r, 14, 10), r * 0.02, 260), colour, place)
    t.add("rough", lathe([(0, 0.0015), (0.004, 0.001), (0.005, 0)], 5), "#4f6b2a", place @ put(0, r * 0.985, 0))


def berry(t, place, r=0.012, colour="#c81f33", crown=True):
    bm = orb(r, 8, 6)
    for p in bm.verts:
        y = p.co.y / r
        p.co.y *= 1.25
        k = 0.72 + 0.34 * (y + 1) / 2
        p.co.x *= k
        p.co.z *= k
    t.add("fruit", bm, colour, place)
    for k in range(5 if crown else 0):
        a = k * 2 * math.pi / 5
        t.add("rough", plate([(0, -0.0022), (r * 0.9, 0), (0, 0.0022)], 0.0007, 0), "#4b8a35", place @ put(0, r * 1.18, 0, ry=a) @ put(rx=math.pi / 2) @ put(ry=0.3))


def carrot_shape(long=0.17, r=0.0155, sides=12, rows=22):
    line = [(0, -long / 2)]
    for k in range(1, rows):
        y = k / rows
        line.append((r * (0.18 + 0.82 * math.sin(min(1, y * 1.06) * math.pi / 2) ** 0.8) * (1 + 0.035 * math.sin(y * 71) * math.sin(y * 13)) * (1 if y < 0.96 else 0.86), -long / 2 + y * long))
    line += [(r * 0.5, long / 2), (0, long / 2 - 0.001)]
    return lathe(line, sides)


def tops(t, place, seed=0, high=0.09, count=4):
    roll = random.Random(seed)
    for _ in range(count):
        a, out = roll.random() * 6.28, 0.25 + roll.random() * 0.35
        line = [(math.sin(a) * out * high * k * k / 16, high * k / 4 * (0.8 + 0.2 * roll.random()), math.cos(a) * out * high * k * k / 16) for k in range(5)]
        t.add("leaf", wire(line, lambda k: 0.0017 * (1 - 0.4 * k), 3), "#5f9a3c", place)
        for q in (2, 4):
            for s in (1, -1):
                t.add("leaf", plate([(0, 0), (0.009, 0.004), (0.022, 0.002), (0.011, 0.012), (0.004, 0.009)], 0.0006, 0), roll.choice(["#4d8a34", "#6aa845", "#3f7a2c"]), place @ put(*line[q], ry=a + s * 1.2, rz=0.7))


def carrots(t, place, count=5):
    for k in range(count):
        x = (k - (count - 1) / 2) * 0.031
        lie = place @ put(x, 0.017 + 0.012 * (k % 2), 0.006 * (k % 3), rx=-math.pi / 2, rz=0) @ put(rz=0.05 * (k - 2))
        t.add("rough", carrot_shape(0.17, 0.0165, 8, 7), "#ee7a1a", lie)
        tops(t, lie @ put(0, 0.083, 0), k, 0.075, 3)


def leafy_head(t, place, r=0.07, inner="#a9cf6a", outer="#2f6e35", leaves=16, seed=1, curl=0.5):
    """A cabbage, or a bunch of collards: leaves lapped round a heart."""
    roll = random.Random(seed)
    t.add("leaf", pushed(orb(r * 0.72, 12, 9), r * 0.05, 60), inner, place @ put(0, r * 0.85, 0))
    for k in range(leaves):
        a, up = k * 2.399, k / leaves
        size = r * (0.95 + 0.4 * up)
        bm = bmesh.new()
        n, m = 6, 5
        grid = []
        for i in range(m):
            v = i / (m - 1)
            wide = size * 0.95 * math.sin(math.pi * (0.12 + 0.8 * v)) ** 0.8
            line = []
            for j in range(n):
                s = (j / (n - 1) - 0.5) * 2
                bend = (0.35 + 0.9 * up) * v * v * size
                wave = 0.09 * size * math.sin(s * 9 + k) * v * abs(s) * (1 + curl)
                line.append(bm.verts.new((s * wide, v * size * 1.5 * (1 - 0.35 * up), r * 0.62 + bend - abs(s) ** 2 * size * 0.42 + wave)))
            grid.append(line)
        for low, high in zip(grid[:-1], grid[1:]):
            for j in range(n - 1):
                bm.faces.new([low[j], low[j + 1], high[j + 1], high[j]])
        bm.faces.index_update()
        rib = "#c9dd9a"
        t.add("leaf", bm, lambda f, a=mixed(inner, outer, 0.35 + 0.65 * up): mixed(rib, a, abs(f.calc_center_median().x) / size * 5), place @ put(0, 0.004 * roll.random(), 0, ry=a))


def celery(t, place, seed=3):
    roll = random.Random(seed)
    for k in range(7):
        a = k * 2.4
        out = 0.008 + 0.012 * (k % 3)
        x, z = math.sin(a) * out, math.cos(a) * out
        high = 0.17 + 0.05 * roll.random()
        t.add("rough", wire([(x * 0.6, 0, z * 0.6), (x, high * 0.4, z), (x * 1.5, high * 0.8, z * 1.5), (x * 2.2, high, z * 2.2)], lambda q: 0.0115 - 0.006 * q, 7), mixed("#cfe39a", "#8dbb52", roll.random()), place)
        for s in range(3):
            t.add("leaf", plate([(0, 0), (0.014, 0.006), (0.03, 0.002), (0.018, 0.02), (0.02, 0.034), (0.004, 0.02)], 0.0006, 0), "#5f9d3c", place @ put(x * 2.2, high, z * 2.2, ry=a + s * 1.4, rz=0.5))


def grapes(t, place, seed=4, colour="#5a2a72"):
    roll = random.Random(seed)
    for layer in range(5):
        n = 7 - layer
        for k in range(n):
            a = 6.28 * k / n + layer
            out = 0.028 * (n - 1) / 6
            t.add("fruit", orb(0.0098, 7, 5), mixed(colour, "#8a4aa6", roll.random()), place @ put(math.sin(a) * out + layer * 0.012, 0.01 + layer * 0.004, math.cos(a) * out + layer * 0.006))
    t.add("rough", wire([(0, 0.016, 0), (-0.02, 0.03, 0.004), (-0.036, 0.034, 0.01)], 0.0018, 5), "#6a5a2a", place)


def melon(t, place, r=0.105):
    """Half a watermelon, its face to the front."""
    sides = 24
    bm = lathe([(0, -r), *[(math.sin(math.pi * k / 12) * r, -math.cos(math.pi * k / 12) * r) for k in range(1, 6)], (r, 0)], sides)
    t.add("fruit", bm, lambda f: "#2f6b35" if math.sin(math.atan2(f.calc_center_median().x, f.calc_center_median().z) * 9 + 6 * f.calc_center_median().y / r) > 0 else "#7fb35a", place @ put(rx=math.pi / 2))
    for a, b, colour in ((0, 0.8, "#d9303f"), (0.8, 0.88, "#ee8a86"), (0.88, 0.95, "#eef3cf"), (0.95, 1, "#3b7a3c")):
        ring = [(a * r, 0.0005), (b * r, 0.0005)] if a else [(0, 0.0005), (b * r, 0.0005)]
        t.add("fruit", lathe(ring, sides), colour, place @ put(rx=math.pi / 2))
    roll = random.Random(5)
    for k in range(16):
        a, out = k * 2.399, r * (0.3 + 0.45 * roll.random())
        t.add("fruit", orb(0.0034, 4, 3), "#22130f", place @ put(math.sin(a) * out, math.cos(a) * out, 0.0016))


def egg(t, place, colour="#d9a578"):
    bm = orb(0.0205, 10, 7)
    for p in bm.verts:
        p.co.y *= 1.28 if p.co.y > 0 else 1.05
    t.add("rough", bm, colour, place)


def jar(t, place, r, h, fill, lid="brass", level=0.82):
    t.add("glass", lathe([(0, 0.002), (r * 0.9, 0.002), (r, 0.01), (r, h * 0.8), (r * 0.82, h * 0.9), (r * 0.82, h * 0.97)], 18), "#ffffff", place)
    t.add("fruit", lathe([(0, 0.004), (r * 0.86, 0.005), (r * 0.93, 0.013), (r * 0.93, h * level * 0.9), (0, h * level * 0.9)], 16), fill, place)
    t.add(lid if lid == "brass" else "cloth", lathe([(r * 0.86, h * 0.9), (r * 0.88, h * 0.9), (r * 0.9, h), (r * 0.8, h * 1.03), (0, h * 1.03)], 18), "#d9a441" if lid == "brass" else lid, place)


def bottle(t, place, r, h, fill, level=0.75):
    line = [(r * 0.9, 0.002), (r, 0.01), (r, h * 0.58), (r * 0.8, h * 0.7), (r * 0.36, h * 0.82), (r * 0.34, h * 0.95)]
    t.add("glass", lathe([(0, 0.002), *line], 18), "#ffffff", place)
    top = h * 0.58 * level / 0.75
    t.add("fruit", lathe([(0, 0.004), (r * 0.84, 0.005), (r * 0.94, 0.013), (r * 0.94, top), (0, top)], 16), fill, place)
    t.add("wood", lathe([(r * 0.3, h * 0.92), (r * 0.42, h * 0.94), (r * 0.44, h * 1.02), (r * 0.3, h * 1.05), (0, h * 1.05)], 14), "#a8743f", place)


def pitcher(t, place, r, h, fill, level=0.7):
    t.add("glass", lathe([(0, 0.003), (r * 0.8, 0.003), (r * 0.95, 0.016), (r, h * 0.3), (r * 0.86, h * 0.7), (r * 0.8, h * 0.85), (r * 0.92, h)], 22), "#ffffff", place)
    t.add("glass", wire([(-r * 0.8, h * 0.88, 0), (-r * 1.45, h * 0.82, 0), (-r * 1.6, h * 0.5, 0), (-r * 1.3, h * 0.24, 0), (-r * 0.95, h * 0.26, 0)], 0.0065, 8), "#ffffff", place)
    y = h * level
    t.add("fruit", lathe([(0, 0.006), (r * 0.76, 0.007), (r * 0.9, 0.018), (r * 0.95, h * 0.3), (r * (0.95 - 0.14 * max(0, (level - 0.3)) / 0.4), y), (0, y)], 20), fill, place)
    for k in range(3):
        t.add("fruit", lathe([(0, 0), (0.021, 0), (0.021, 0.004), (0, 0.004)], 14), "#f6c64a", place @ put(0.012 * math.cos(k * 2), y - 0.002, 0.014 * math.sin(k * 2), rx=0.3 * math.sin(k), rz=0.25 * math.cos(k * 3)))


def bowl(t, place, r, h, colour="#0e6a68", stuff="glaze", band="#d9a441"):
    t.add(stuff, lathe([(0, 0.004), (r * 0.36, 0.003), (r * 0.4, 0), (r * 0.44, 0.004), (r * 0.8, h * 0.45), (r, h), (r * 0.97, h + 0.003), (r * 0.93, h * 0.98), (r * 0.72, h * 0.45), (r * 0.3, 0.014), (0, 0.013)], 26), colour, place)
    t.add("brass", lathe([(r * 0.905, h * 0.7), (r * 0.93, h * 0.7), (r * 0.965, h * 0.82), (r * 0.94, h * 0.82)], 26), band, place)


def cake(t, place, r=0.1, h=0.075):
    """A cake with a slice gone, two layers and berries on it."""
    arc = 2 * math.pi * 0.84
    t.add("glaze", lathe([(0, 0), (0.05, 0), (0.02, 0.012), (0.018, 0.04), (0.11, 0.055), (0.12, 0.062), (0.118, 0.066), (0, 0.064)], 26), "#f4ead8", place)
    up = place @ put(0, 0.066, 0, ry=0.5)
    for a, b, colour in ((0, 0.42, "#7a4324"), (0.42, 0.52, "#f6e3d3"), (0.52, 0.9, "#7a4324")):
        bm = lathe([(0, h * a), (r * 0.97, h * a), (r * 0.97, h * b), (0, h * b)], 30, arc)
        for start in (0, arc):
            bm.faces.new([bm.verts.new(p) for p in ((0, h * a, 0), (math.sin(start) * r * 0.97, h * a, math.cos(start) * r * 0.97), (math.sin(start) * r * 0.97, h * b, math.cos(start) * r * 0.97), (0, h * b, 0))])
        t.add("rough", bm, colour, up)
    t.add("glaze", lathe([(r * 0.965, 0.002), (r * 0.99, 0.002), (r, h * 0.5), (r * 0.99, h * 0.96), (r * 0.94, h * 1.03), (0, h * 1.03), (0, h * 0.9), (r * 0.965, h * 0.9)], 30, arc), "#f8d9cf", up)
    for k in range(9):
        a = 0.2 + k * arc / 9
        berry(t, up @ put(math.sin(a) * r * 0.76, h * 1.05, math.cos(a) * r * 0.76, rz=0.2 * math.sin(k * 5), rx=math.pi), 0.0125, crown=False)


def box(t, place, w, h, d, colour, lumps, seed=0, lid="#e9b44c"):
    """A glass box of what was left of dinner."""
    roll = random.Random(seed)
    ring = lambda inset, y, r=0.018: [(x, y, z) for x, z, _ in outline(w, d, r, inset, 0, 4)][::-1]
    t.add("glass", loft([ring(0.01, 0.001), ring(0, 0.008), ring(-0.003, h * 0.86)], (True, False)), "#ffffff", place)
    t.add("rough", loft([ring(0.009, 0.004), ring(0.005, 0.01), ring(0.004, h * 0.56), ring(0.02, h * 0.64)]), colour, place)
    for _ in range(22):
        t.add("rough", orb(0.007 + 0.004 * roll.random(), 5, 4), roll.choice(lumps), place @ put((roll.random() - 0.5) * (w - 0.04), h * 0.62, (roll.random() - 0.5) * (d - 0.04)))
    t.add("lacquer", loft([ring(-0.005, h * 0.86), ring(-0.007, h * 0.9), ring(-0.004, h * 0.98), ring(0.012, h)]), lid, place)


def fridge():
    """The case, 0.9 by 2 by 0.7 metres, standing on y = 0, open to +z."""
    t = Thing()
    w, h, d = 0.9, 2.0, 0.7
    shell(t, "shell", "lining", w, h, d - 0.06, 0.13, 0.05, 0.05, "#ffffff", "#ffffff")
    # A line of light down each side and over the top.
    line = [(x, y, 0.2) for x, y, _ in outline(w, h, 0.13, 0.058, 0, 8, 0, h / 2)]
    t.add("light", wire(line[7:25], 0.005, 6), "#ffffff")
    for y in (0.5, 0.86, 1.2, 1.53):
        t.add("glass", slab(0.79, 0.008, 0.46, 0.003, 1), "#ffffff", put(0, y, -0.04))
        t.add("steel", slab(0.79, 0.012, 0.008, 0.003, 1), "#e6eef2", put(0, y, 0.192))
    for s in (1, -1):
        ring = lambda inset, y: [(x + s * 0.198, y, z - 0.035) for x, z, _ in outline(0.375, 0.44, 0.03, inset, 0, 4)][::-1]
        t.add("glass", loft([ring(0.02, 0.085), ring(0.004, 0.1), ring(0, 0.42)], (True, False)), "#ffffff")
        t.add("steel", slab(0.375, 0.02, 0.014, 0.006, 2), "#e6eef2", put(s * 0.198, 0.425, 0.186))
    # Two feet, and a plinth in shadow.
    t.add("dark", slab(0.78, 0.05, 0.5, 0.01, 1), "#17181c", put(0, 0.012, -0.03))
    return t


def fridge_door():
    t = Thing()
    door(t, "shell", 0.448, 1.94, 0.075, 0.048, "#ffffff")
    # Its lining, and four bins to it.
    ring = lambda inset, z: outline(0.448, 1.94, 0.075, inset, z, 6, 0.224, 0.97)
    t.add("lining", loft([ring(0.02, -0.0005), ring(0.024, -0.008), ring(0.04, -0.011)]), "#ffffff")
    t.add("steel", loft([ring(0.006, -0.002), ring(0.022, -0.003)], (False, False)), "#aebac0")
    for y in (0.22, 0.62, 1.02, 1.42):
        bin_ = lambda inset, up: [(x + 0.224, up, z - 0.065) for x, z, _ in outline(0.36, 0.11, 0.03, inset, 0, 4)][::-1]
        t.add("glass", loft([bin_(0.012, y), bin_(0.002, y + 0.008), bin_(0, y + 0.085)], (True, False)), "#ffffff")
        t.add("steel", wire([(p[0], y + 0.085, p[2]) for p in bin_(0, 0)], 0.0035, 5, True), "#e6eef2")
    # A long bowed handle by the middle.
    t.add("brass", wire([(0.4, 0.62, 0.05), (0.4, 0.66, 0.085), (0.4, 0.8, 0.098), (0.4, 1.14, 0.098), (0.4, 1.28, 0.085), (0.4, 1.32, 0.05)], 0.0105, 10), "#d9a45a")
    return t


def bins(left):
    """What stands in the doors: on the left juice and jars, on the right milk, water and sauces."""
    t = Thing()
    z = -0.066
    if left:
        for x, r, h, fill in ((0.1, 0.034, 0.25, "#f08a1d"), (0.19, 0.034, 0.26, "#c3203f"), (0.28, 0.034, 0.24, "#7fb12f")):
            bottle(t, put(x, 0.228, z), r, h, fill)
        for x, r, h, fill, lid in ((0.09, 0.036, 0.085, "#7b1e3e", "#c9453f"), (0.18, 0.036, 0.1, "#e09a22", "brass"), (0.275, 0.038, 0.09, "#3b2a6a", "#7f6bd0")):
            jar(t, put(x, 0.628, z), r, h, fill, lid)
        for k in range(3):
            orange(t, put(0.1 + k * 0.085, 1.028 + 0.036, z), 0.036, "#f3cf3a")
        for k in range(4):
            jar(t, put(0.085 + k * 0.075, 1.428, z), 0.026, 0.07, ("#5b7a2c", "#b5541d", "#e8d9a8", "#8a2a1c")[k], ("brass", "#2f8fa6")[k % 2])
    else:
        for x, r, h, fill in ((0.12, 0.042, 0.28, "#fbf7ec"), (0.24, 0.042, 0.28, "#fbf7ec")):
            bottle(t, put(x, 0.228, z), r, h, fill, 0.82)
        bottle(t, put(0.335, 0.228, z), 0.028, 0.24, "#6b3f26")
        for x, fill in ((0.1, "#cfe9f2"), (0.2, "#cfe9f2"), (0.3, "#f6c9d0")):
            bottle(t, put(x, 0.628, z), 0.034, 0.25, fill)
        for k in range(3):
            jar(t, put(0.1 + k * 0.09, 1.028, z), 0.036, 0.1, ("#f3e6c8", "#d9b13a", "#5a2a72")[k], "brass")
        apple(t, put(0.1, 1.428 + 0.035, z), 0.037, "#7fa63a", "#c9d35a")
        apple(t, put(0.19, 1.428 + 0.035, z), 0.036, "#b8202a", "#e0b03a", seed=1)
        apple(t, put(0.28, 1.428 + 0.035, z), 0.037, "#7fa63a", "#c9d35a", seed=2)
    return t


def food():
    """What is on the shelves and in the two drawers."""
    t = Thing()
    # In the drawers: carrots and celery; collards and a cabbage.
    carrots(t, put(-0.27, 0.105, 0.02), 5)
    carrots(t, put(-0.265, 0.15, 0.03, ry=0.12), 4)
    for k in range(3):
        celery(t, put(-0.1 + 0.012 * k, 0.125 + 0.026 * k, 0.1, rx=-1.45, ry=0.05 * k), 3 + k)
    leafy_head(t, put(0.1, 0.105, 0.05), 0.075, "#bcd97e", "#4f8f3f", 15, 1)
    leafy_head(t, put(0.285, 0.105, 0.04), 0.08, "#7fb35a", "#1f5a30", 17, 2, 1.4)
    leafy_head(t, put(0.19, 0.12, -0.12), 0.075, "#b58ab8", "#5b2a63", 14, 3)
    # A bowl of fruit, and half a melon.
    bowl(t, put(-0.18, 0.506, 0.02), 0.15, 0.08)
    for k, (x, z, y) in enumerate(((-0.07, 0.04, 0.075), (0.0, 0.075, 0.08), (0.07, 0.035, 0.075), (0.04, -0.05, 0.075), (-0.05, -0.05, 0.075), (0.0, 0.01, 0.125))):
        spot = put(-0.18 + x, 0.506 + y, 0.02 + z, rx=0.3 * math.sin(k * 3), rz=0.3 * math.cos(k * 2), ry=k)
        (orange if k in (1, 4) else apple)(t, spot, 0.037)
    grapes(t, put(-0.235, 0.506 + 0.118, 0.055, ry=1.0))
    melon(t, put(0.2, 0.506 + 0.101, 0.02, ry=-0.12), 0.104)
    # Boxes of what was left of dinner, and a pot.
    box(t, put(-0.25, 0.866, 0.03), 0.2, 0.075, 0.26, "#f3ead6", ["#fff6e2", "#f0e2c4"], 1)
    box(t, put(-0.25, 0.943, 0.03), 0.2, 0.075, 0.26, "#3c6a2c", ["#4f8a38", "#2f5a24", "#6aa047"], 2, "#2f8fa6")
    t.add("glaze", lathe([(0, 0.002), (0.1, 0.002), (0.122, 0.02), (0.128, 0.1), (0.13, 0.112), (0.124, 0.116), (0.06, 0.14), (0.02, 0.146), (0.012, 0.152), (0.022, 0.164), (0.016, 0.176), (0, 0.178)], 28), "#c9502f", put(0.08, 0.866, 0.01))
    for s in (1, -1):
        t.add("brass", wire([(s * 0.122, 0.07, -0.03), (s * 0.155, 0.075, -0.022), (s * 0.16, 0.077, 0), (s * 0.155, 0.075, 0.022), (s * 0.122, 0.07, 0.03)], 0.006, 7), "#d9a441", put(0.08, 0.866, 0.01, ry=0.5))
    jar(t, put(0.305, 0.866, 0.07), 0.045, 0.13, "#d98a2a")
    jar(t, put(0.31, 0.866, -0.06), 0.045, 0.16, "#7b1e3e", "#e9dcc0")
    # The cake, the eggs in their rack, and berries.
    cake(t, put(-0.2, 1.206, 0.01))
    t.add("wood", slab(0.27, 0.022, 0.13, 0.008, 2), "#a8743f", put(0.2, 1.218, 0.09))
    for k in range(10):
        egg(t, put(0.2 + (k % 5 - 2) * 0.05, 1.246, 0.062 + (k // 5) * 0.054), ("#e6c3a0", "#d9a578", "#f3e6d2")[k % 3])
    bowl(t, put(0.21, 1.206, -0.09), 0.09, 0.06, "#7f6bd0")
    roll = random.Random(9)
    for k in range(16):
        a, out = k * 2.399, 0.017 * math.sqrt(k)
        berry(t, put(0.21 + math.sin(a) * out, 1.206 + 0.062 + 0.012 * (1 - k / 16), -0.09 + math.cos(a) * out, rx=roll.random() * 2, rz=roll.random() * 2, ry=roll.random() * 6), 0.0125, crown=k > 9)
    # Two pitchers, mangoes and a coconut.
    pitcher(t, put(-0.27, 1.536, 0.05), 0.062, 0.23, "#f39a22")
    pitcher(t, put(-0.08, 1.536, 0.04), 0.062, 0.23, "#b81e4a", 0.62)
    for k, (x, y, z) in enumerate(((0.12, 0, 0.08), (0.21, 0, 0.09), (0.16, 0, -0.01), (0.165, 0.055, 0.05))):
        bm = orb(0.04, 14, 10)
        for p in bm.verts:
            p.co.x *= 1.3
            p.co.y *= 0.86
        bm.faces.index_update()
        t.add("fruit", bm, lambda f, k=k: mixed("#f2a52a", "#c8402c", 0.5 + 9 * f.calc_center_median().y + 0.4 * math.sin(k)), put(x, 1.536 + 0.034 + y, z, ry=0.5 + k, rz=0.1))
    t.add("fur", pushed(orb(0.056, 14, 11), 0.004, 90), "#6b4527", put(0.315, 1.536 + 0.054, 0.02))
    return t


# ---- Things taken to the mouth: as they come, and after one, two and three bites ----

def bite_apple(n):
    t = Thing()
    r = 0.037
    bm = apple_shape(r, 30, 22)
    bm.faces.index_update()
    bites = [((0, 0.006, r * 1.05), 0.0225, (0, 0, -1)), ((0.02, 0.002, r * 0.86), 0.021, (-0.5, 0, -1)), ((-0.021, 0.004, r * 0.8), 0.021, (0.5, 0, -1))][:n]
    skin = lambda f: mixed("#b8202a", "#e0b03a", 0.7 * max(0, math.sin(f.calc_center_median().x / r * 2)))
    t.add("fruit", bm, bitten(bm, bites, "#f6ebc6", skin))
    t.add("rough", wire([(0, r * 0.6, 0), (0.002, r * 0.9, 0.001), (0.005, r * 1.22, 0.003)], 0.0017, 5), "#5b3a1e")
    return t


def bite_carrot(n):
    """Held by its thick end, the thin end up; each bite takes an inch."""
    t = Thing()
    long = 0.17
    bm = carrot_shape(long, 0.0155, 14, 30)
    cut = long / 2 - n * 0.026
    for v in bm.verts:
        v.co.y = -v.co.y
    bm.faces.index_update()
    if n:
        roll = random.Random(n)
        for v in bm.verts:
            if v.co.y > cut:
                k = (v.co.y - cut) / (long / 2 - cut)
                v.co.y = cut + 0.002 * roll.random() - 0.004 * math.exp(-((math.hypot(v.co.x, v.co.z) / 0.006) ** 2))
                wide = max(0.3, 1 - k * 0.8)
                v.co.x, v.co.z = v.co.x * wide, v.co.z * wide
    t.add("rough", bm, lambda f: "#f7a552" if n and f.calc_center_median().y > cut - 0.0005 else "#ee7a1a")
    tops(t, put(0, -long / 2 + 0.002, 0, rz=math.pi), 2, 0.05, 5)
    return t


def bite_flat(n, w, h, thick, r, crust, crumb, inside, stuff="rough", top=None):
    """Toast, or a pancake folded over: something flat with round bites out of its upper edge."""
    t = Thing()
    holes = []
    for k in range(n):
        holes.append(((k - 1) * w * 0.29 if n > 1 else 0, h / 2 + 0.002 - 0.01 * (k == 1), w * 0.21))
    line = []
    for x, y, _ in outline(w, h, r, 0, 0, 10):
        line.append((x, y))
    dense = []
    for (ax, ay), (bx, by) in zip(line, line[1:] + line[:1]):
        steps = max(1, round(math.hypot(bx - ax, by - ay) / 0.0045))
        dense += [(ax + (bx - ax) * k / steps, ay + (by - ay) * k / steps) for k in range(steps)]
    cut = set()
    out = []
    for k, (x, y) in enumerate(dense):
        for hx, hy, hr in holes:
            if (x - hx) ** 2 + (y - hy) ** 2 < hr * hr:
                y = hy - math.sqrt(hr * hr - (x - hx) ** 2) + 0.0008 * math.sin(k * 2.1)
                cut.add(k)
        out.append((x, y))
    rows = []
    for inset, z in ((0.0045, -thick / 2), (0.0008, -thick * 0.36), (0, 0), (0.0008, thick * 0.36), (0.0045, thick / 2)):
        rows.append([(x * (1 - inset * 2 / w), y - inset * (1 if y > 0 else -1), z) for x, y in out])
    bm = loft(rows, (False, False))
    bm.faces.index_update()
    count = len(out)
    colours = [inside if (i % count) in cut and holes else crust for i in range(len(bm.faces))]
    t.add(stuff, bm, lambda f: colours[f.index])
    for z, way in ((thick / 2, 1), (-thick / 2, -1)):
        bm = bmesh.new()
        row = [bm.verts.new((x * (1 - 0.009 / w), y - 0.0045 * (1 if y > 0 else -1), z)) for x, y in out]
        bm.faces.new(row if way > 0 else row[::-1])
        t.add(stuff, bm, crumb)
    if top is not None:
        top(t, n, thick)
    return t


def jam(t, n, thick):
    low = -0.036
    high = 0.034 if n == 0 else 0.012
    bm = plate([(-0.03, low + 0.006), (0, low), (0.03, low + 0.005), (0.034, 0), (0.028, high), (0.006, high - 0.006 * (n > 0)), (-0.026, high + 0.002), (-0.034, -0.004)], 0.003, 0.001, 1)
    t.add("fruit", bm, "#8a1636", put(0, 0, thick / 2 + 0.0008))


def syrup(t, n, thick):
    if n < 2:
        berry(t, put(0.012, 0.004, thick / 2 + 0.008, rx=math.pi / 2), 0.009)
    bm = plate([(-0.03, -0.02), (0.0, -0.03), (0.03, -0.016), (0.02, 0.004), (-0.02, 0.006)], 0.002, 0.0008, 1)
    t.add("fruit", bm, "#a8571a", put(0, 0, thick / 2 + 0.0004))


def cup():
    """A glass, its foot at y = 0, for a hand to close round."""
    t = Thing()
    t.add("glass", lathe([(0, 0.004), (0.026, 0.004), (0.029, 0.0), (0.031, 0.004), (0.0335, 0.06), (0.036, 0.114), (0.0352, 0.115), (0.0325, 0.06), (0.0295, 0.01), (0, 0.009)], 24), "#ffffff")
    return t


def drink():
    """What is in it when it is full; the game lowers it as it is drunk."""
    t = Thing()
    t.add("juice", lathe([(0, 0), (0.029, 0), (0.032, 0.05), (0.034, 0.09), (0.033, 0.0915), (0, 0.0915)], 24), "#ffffff")
    return t


SNACKS = {}
for n in range(4):
    SNACKS[f"apple-{n}"] = lambda n=n: bite_apple(n)
    SNACKS[f"carrot-{n}"] = lambda n=n: bite_carrot(n)
    SNACKS[f"toast-{n}"] = lambda n=n: bite_flat(n, 0.088, 0.092, 0.014, 0.018, "#9a5a26", "#e8bf80", "#f6e2b8", top=jam)
    SNACKS[f"pancake-{n}"] = lambda n=n: bite_flat(n, 0.1, 0.07, 0.02, 0.034, "#e9bd72", "#c07a34", "#f7e0ae", top=syrup)

LARDER = {
    "cup": cup,
    "drink": drink,
    "fridge": fridge,
    "fridge-bins-left": lambda: bins(True),
    "fridge-bins-right": lambda: bins(False),
    "fridge-door": fridge_door,
    "fridge-food": food,
    **SNACKS,
}
