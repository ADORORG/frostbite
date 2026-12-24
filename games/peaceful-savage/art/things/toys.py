"""What is in the children's toy chest, each about a foot tall and made round its own middle, so it can tumble: a bear, a wind-up robot, a
humming top, a duck on wheels, a wooden engine and a long-necked beast sewn of felt."""

import math

import bmesh
from mathutils import Matrix, Vector

from living import pushed
from solids import Thing, lathe, orb, plate, put, slab, wire


def lump(rx, ry, rz, much=0.0, seed=0.0, u=16, v=10):
    """A stuffed shape: a ball pulled long, a little uneven."""
    bm = orb(1, u, v)
    bmesh.ops.scale(bm, vec=(rx, ry, rz), verts=bm.verts)
    return pushed(bm, much, 60, seed) if much else bm


def limb(points, r, much=0.0018, seed=0.0, sides=10):
    return pushed(wire(points, r, sides), much, 60, seed)


def cap(r, colour, thing, stuff, place):
    thing.add(stuff, lathe([(0, r * 0.45), (r * 0.6, r * 0.36), (r, 0), (r * 0.8, -r * 0.1), (0, -r * 0.1)], 14), colour, place)


def eyes(t, x, y, z, r, up=0.0):
    for s in (1, -1):
        look = put(s * x, y, z, ry=s * 0.32) @ put(rx=math.pi / 2 - up)
        cap(r, "#120d10", t, "lacquer", look)
        cap(r * 0.3, "#ffffff", t, "lacquer", look @ put(r * 0.3, r * 0.42, -r * 0.3))


def bear():
    t = Thing()
    fur, pale = "#a8703c", "#e6c493"
    t.add("felt", lump(0.074, 0.088, 0.066, 0.004, 1), fur, put(0, -0.045, 0))
    t.add("felt", lump(0.05, 0.06, 0.03, 0.003, 2), pale, put(0, -0.045, 0.045))
    t.add("felt", lump(0.072, 0.066, 0.064, 0.004, 3), fur, put(0, 0.088, 0.004))
    t.add("felt", lump(0.034, 0.027, 0.03, 0.002, 4), pale, put(0, 0.073, 0.06))
    for s in (1, -1):
        t.add("felt", lump(0.027, 0.027, 0.014, 0.002, 5), fur, put(s * 0.056, 0.142, 0, rz=-s * 0.5))
        t.add("felt", lump(0.017, 0.017, 0.009, 0.001, 5), pale, put(s * 0.056, 0.142, 0.009, rz=-s * 0.5))
        t.add("felt", limb([(s * 0.06, 0.018, 0.0), (s * 0.095, 0.0, 0.028), (s * 0.108, -0.03, 0.052), (s * 0.104, -0.05, 0.066)], lambda k: 0.017 + 0.011 * math.sin(min(1, k * 1.5) * 2.2), seed=s), fur)
        t.add("felt", limb([(s * 0.04, -0.105, 0.012), (s * 0.06, -0.112, 0.06), (s * 0.068, -0.107, 0.1), (s * 0.07, -0.1, 0.112)], lambda k: 0.027 + 0.008 * math.sin(min(1, k * 1.4) * 2.4), seed=2 + s), fur)
        t.add("felt", lump(0.027, 0.029, 0.007, 0.001, 6), pale, put(s * 0.07, -0.101, 0.124))
        # A bow of ribbon at the neck.
        t.add("cloth", lump(0.029, 0.019, 0.01, 0.002, 8), "#2f8fa6", put(s * 0.029, 0.03, 0.066, rz=s * 0.24))
    t.add("cloth", lump(0.011, 0.012, 0.011), "#247688", put(0, 0.03, 0.07))
    cap(0.0105, "#3a1d14", t, "lacquer", put(0, 0.084, 0.088, rx=math.pi / 2))
    t.add("lacquer", wire([(0.016 * math.sin(a), 0.062 - 0.008 * math.cos(a) + 0.006, 0.0885 - 0.006 * abs(math.sin(a))) for a in (-1.2 + 0.24 * k for k in range(11))], 0.0014, 5), "#3a1d14")
    eyes(t, 0.027, 0.1, 0.061, 0.0085)
    # Its seam, up the front, and a patch where it was mended.
    for k in range(9):
        t.add("cloth", slab(0.008, 0.0014, 0.0016, 0), "#6b4322", put(0, -0.085 + k * 0.011, 0.0765 - 0.0022 * abs(k - 4), rx=0.05 * (k - 4)))
    t.add("cloth", slab(0.026, 0.024, 0.002, 0.0008, 1), "#d9508a", put(-0.052, -0.045, 0.05, ry=-0.86, rz=0.2))
    return t


def robot():
    t = Thing()
    shell, edge, light = "#3f7fd0", "#e2a43c", "#ffd76a"
    t.add("tin", slab(0.13, 0.12, 0.09, 0.012, 3), shell, put(0, -0.01, 0))
    t.add("tin", slab(0.1, 0.075, 0.078, 0.011, 3), "#5a98e4", put(0, 0.1, 0))
    t.add("brass", lathe([(0.03, 0), (0.03, 0.02), (0.024, 0.026), (0, 0.026)], 20), edge, put(0, 0.044, 0))
    t.add("brass", slab(0.092, 0.05, 0.004, 0.0015), edge, put(0, 0.106, 0.0385))
    for s in (1, -1):
        t.add("brass", lathe([(0.0155, 0), (0.0155, 0.007), (0.0125, 0.009), (0.0125, 0.004), (0, 0.004)], 22), "#f0d08a", put(s * 0.024, 0.112, 0.0405, rx=math.pi / 2))
        t.add("glow", lathe([(0, 0.0085), (0.0075, 0.007), (0.012, 0.003), (0.012, 0)], 18), light, put(s * 0.024, 0.112, 0.0415, rx=math.pi / 2))
        # Its ears are bolts, its arms coils of wire with grips, its feet great boots.
        t.add("brass", lathe([(0.013, 0), (0.013, 0.01), (0.007, 0.012), (0.007, 0.02), (0, 0.022)], 6), edge, put(s * 0.05, 0.1, 0, rz=-s * math.pi / 2))
        t.add("brass", lathe([(0.021, 0), (0.021, 0.008), (0.015, 0.014), (0, 0.014)], 20), edge, put(s * 0.064, 0.02, 0, rz=-s * math.pi / 2))
        t.add("steel", wire([(s * (0.082 + 0.012 * k / 60) + math.cos(k * 0.72) * 0.0105 * s, 0.016 - k * 0.00125, 0.012 + math.sin(k * 0.72) * 0.0105 + k * 0.0004) for k in range(61)], 0.0028, 4), "#c9ced6")
        for g in (1, -1):
            t.add("tin", wire([(s * 0.094, -0.062, 0.036), (s * 0.094, -0.076, 0.036 + g * 0.016), (s * 0.094, -0.092, 0.036 + g * 0.012)], lambda k: 0.0062 - 0.002 * k, 8), "#d8472f")
        t.add("steel", lathe([(0.013, 0), (0.013, 0.05), (0.016, 0.05), (0.016, 0.028), (0.0175, 0.024), (0.016, 0.02)], 16), "#c9ced6", put(s * 0.034, -0.105, 0))
        t.add("tin", slab(0.05, 0.034, 0.082, 0.01, 3), "#d8472f", put(s * 0.034, -0.12, 0.012))
    # A dial, a row of lamps and a mouth like a grille.
    t.add("brass", lathe([(0.026, 0), (0.026, 0.004), (0.022, 0.006), (0.022, 0.003), (0, 0.003)], 26), "#f3e2bf", put(-0.028, 0.004, 0.045, rx=math.pi / 2))
    t.add("lacquer", slab(0.0022, 0.019, 0.0012, 0), "#b5242c", put(-0.0245, 0.0105, 0.0492, rz=-0.6))
    for k, colour in enumerate(("#ff6a5a", "#ffd05a", "#6ae08a")):
        t.add("glow", orb(0.0065, 12, 8), colour, put(0.018 + k * 0.0165, 0.018, 0.046))
        t.add("tin", slab(0.0125, 0.007, 0.004, 0.0012, 1), "#f3e2bf", put(0.018 + k * 0.0165, -0.008, 0.0465))
        t.add("tin", slab(0.0125, 0.007, 0.004, 0.0012, 1), "#f3e2bf", put(0.018 + k * 0.0165, -0.022, 0.0465))
    for k in range(6):
        t.add("lacquer", slab(0.004, 0.0085, 0.002, 0), "#1c2a44", put(-0.02 + k * 0.008, 0.078, 0.0395))
    t.add("steel", wire([(0, 0.137, 0), (0, 0.166, 0)], 0.0026, 8), "#c9ced6")
    t.add("glow", orb(0.0085, 14, 10), "#ff6a5a", put(0, 0.172, 0))
    # The key in its back.
    t.add("brass", wire([(0, 0, -0.045), (0, 0, -0.07)], 0.004, 8), edge)
    for s in (1, -1):
        t.add("brass", wire([(s * (0.0145 + math.cos(a) * 0.0125), math.sin(a) * 0.0125, -0.07) for a in (2 * math.pi * k / 20 for k in range(20))], 0.0032, 7, True), edge)
    return t


def top():
    t = Thing()
    bands = [("#7b3fd0", [(0.0, -0.112), (0.004, -0.108), (0.008, -0.092), (0.03, -0.07), (0.066, -0.044)]), ("#ffc23a", [(0.066, -0.044), (0.086, -0.026), (0.098, -0.008)]), ("#e84a8a", [(0.098, -0.008), (0.101, 0.004), (0.097, 0.016)]), ("#3ac0d8", [(0.097, 0.016), (0.082, 0.032), (0.06, 0.044)]), ("#7b3fd0", [(0.06, 0.044), (0.034, 0.053), (0.014, 0.058), (0.0, 0.058)])]
    for colour, line in bands:
        t.add("tin", lathe(line, 36), colour)
    for y, r in ((-0.044, 0.0665), (-0.008, 0.0985), (0.016, 0.0975), (0.044, 0.0605)):
        t.add("brass", wire([(math.sin(a) * r, y, math.cos(a) * r) for a in (2 * math.pi * k / 30 for k in range(30))], 0.0016, 4, True), "#e2b04a")
    star = [(math.sin(math.pi * k / 5) * (0.0125 if k % 2 == 0 else 0.0055), math.cos(math.pi * k / 5) * (0.0125 if k % 2 == 0 else 0.0055)) for k in range(10)]
    for k in range(10):
        a = 2 * math.pi * k / 10
        t.add("brass", plate(star, 0.0018, 0), "#fff1c0", put(math.sin(a) * 0.0725, 0.0385, math.cos(a) * 0.0725, ry=a) @ put(rx=-1.02))
    t.add("steel", wire([(math.cos(k * 0.4) * 0.0042, 0.058 + k * 0.0013, math.sin(k * 0.4) * 0.0042) for k in range(44)], 0.0024, 4), "#c9ced6")
    t.add("wood", lathe([(0, 0.108), (0.01, 0.109), (0.013, 0.116), (0.011, 0.123), (0.018, 0.131), (0.018, 0.141), (0.009, 0.149), (0, 0.15)], 20), "#c8452f")
    return t


def wheels(t, x, z, y, r, tyre, hub):
    for s in (1, -1):
        out = put(s * x, y, z, rz=-s * math.pi / 2)
        t.add("wood", lathe([(0, 0.006), (r * 0.5, 0.006), (r * 0.62, 0.009), (r * 0.94, 0.009), (r, 0.005), (r, -0.005), (r * 0.94, -0.009), (0, -0.009)], 20), tyre, out)
        t.add("brass", lathe([(0, 0.014), (0.005, 0.0125), (0.008, 0.006)], 12), hub, out)
    t.add("steel", wire([(-x, y, z), (x, y, z)], 0.003, 8), "#c9ced6")


def duck():
    t = Thing()
    down, bill = "#ffc93a", "#f07a2a"
    t.add("wood", slab(0.1, 0.014, 0.17, 0.006, 2), "#3aa07a", put(0, -0.07, 0))
    body = lump(0.056, 0.05, 0.085)
    for v in body.verts:
        # The tail turns up.
        if v.co.z < -0.03:
            v.co.y += (-(v.co.z + 0.03)) * 0.9
    t.add("lacquer", body, down, put(0, -0.018, 0))
    t.add("lacquer", lathe([(0.03, 0), (0.026, 0.02), (0.03, 0.044)], 22), down, put(0, 0.006, 0.05, rx=0.16))
    t.add("lacquer", lump(0.041, 0.04, 0.043), down, put(0, 0.074, 0.062))
    for lift, flat in ((0.003, 0.006), (-0.006, 0.0045)):
        t.add("lacquer", lump(0.021, flat, 0.026), bill, put(0, 0.064 + lift, 0.108, rx=-0.1 if lift > 0 else 0.12))
    for s in (1, -1):
        wing = lump(0.011, 0.028, 0.048)
        for v in wing.verts:
            v.co.y += max(0, -v.co.z) * 0.35
        t.add("lacquer", wing, "#f2a92a", put(s * 0.054, -0.012, -0.006, ry=s * 0.12))
    eyes(t, 0.024, 0.086, 0.0955, 0.0068)
    for z in (0.055, -0.055):
        wheels(t, 0.056, z, -0.082, 0.029, "#d8472f", "#ffe08a")
    t.add("cord", wire([(0, -0.07, 0.084), (0.012, -0.078, 0.112), (0.034, -0.1, 0.13), (0.05, -0.108, 0.112), (0.046, -0.109, 0.096)], 0.0022, 6), "#7b3fd0")
    t.add("wood", orb(0.0095, 14, 10), "#7b3fd0", put(0.045, -0.101, 0.09))
    return t


def engine():
    t = Thing()
    red, gold, dark = "#d8402f", "#ffc23a", "#274b8f"
    t.add("wood", slab(0.094, 0.018, 0.22, 0.005, 2), dark, put(0, -0.052, 0))
    t.add("wood", lathe([(0, 0.0), (0.039, 0.0), (0.041, 0.004), (0.041, 0.118), (0.038, 0.124), (0, 0.126)], 30), red, put(0, 0.002, -0.028) @ put(rx=math.pi / 2))
    for z in (0.012, 0.05, 0.088):
        t.add("brass", wire([(math.sin(a) * 0.0418, 0.002 + math.cos(a) * 0.0418, z) for a in (2 * math.pi * k / 36 for k in range(36))], 0.0026, 6, True), "#e2b04a")
    t.add("brass", lathe([(0, 0.006), (0.02, 0.005), (0.026, 0), (0, 0)], 24), "#ffe6a0", put(0, 0.002, 0.098) @ put(rx=math.pi / 2))
    t.add("wood", lathe([(0.012, 0), (0.012, 0.034), (0.022, 0.05), (0.023, 0.056), (0.016, 0.056), (0.012, 0.045), (0, 0.045)], 24), gold, put(0, 0.036, 0.068))
    t.add("brass", lathe([(0.013, 0), (0.0135, 0.014), (0.009, 0.022), (0, 0.025)], 20), "#e2b04a", put(0, 0.038, 0.016))
    # The cab, with a window each side, and its roof.
    for s in (1, -1):
        t.add("wood", slab(0.01, 0.045, 0.074, 0.003, 1), gold, put(s * 0.041, -0.02, -0.066))
        for z in (-0.099, -0.033):
            t.add("wood", slab(0.01, 0.062, 0.01, 0.002, 1), gold, put(s * 0.041, 0.03, z))
    t.add("wood", slab(0.074, 0.106, 0.009, 0.003, 1), gold, put(0, 0.008, -0.03))
    t.add("wood", slab(0.108, 0.013, 0.1, 0.006, 3), red, put(0, 0.066, -0.066))
    for z, r in ((0.068, 0.027), (0.006, 0.027), (-0.068, 0.038)):
        wheels(t, 0.053, z, -0.092 + r, r, "#ffd98a", "#d8402f")
    for s in (1, -1):
        t.add("brass", slab(0.004, 0.0085, 0.088, 0.0018, 1), "#e2b04a", put(s * 0.0655, -0.066, 0.036))
    cow = [(-0.044, 0), (0.044, 0), (0.026, 0.026), (-0.026, 0.026)]
    t.add("wood", plate(cow, 0.024, 0.003, 1), dark, put(0, -0.078, 0.116, rx=-0.5))
    return t


def longneck():
    t = Thing()
    skin, belly, spot = "#3fae8a", "#d9f0b0", "#f2a03a"
    t.add("felt", lump(0.058, 0.055, 0.085, 0.003, 11), skin, put(0, -0.03, -0.01))
    t.add("felt", lump(0.043, 0.04, 0.066, 0.002, 12), belly, put(0, -0.05, -0.004))
    t.add("felt", limb([(0, -0.02, 0.045), (0, 0.012, 0.085), (0, 0.055, 0.1), (0, 0.1, 0.098), (0, 0.128, 0.102)], lambda k: 0.039 - 0.021 * min(1, k * 1.5), seed=13), skin)
    t.add("felt", lump(0.03, 0.027, 0.04, 0.002, 14), skin, put(0, 0.136, 0.116))
    t.add("felt", limb([(0, -0.03, -0.07), (0, -0.045, -0.11), (0.014, -0.05, -0.145), (0.04, -0.04, -0.168), (0.058, -0.026, -0.17)], lambda k: 0.034 * (1 - k) ** 0.8 + 0.006, seed=15), skin)
    for s in (1, -1):
        for z in (0.04, -0.052):
            t.add("felt", limb([(s * 0.036, -0.05, z), (s * 0.043, -0.085, z), (s * 0.044, -0.112, z + 0.003), (s * 0.044, -0.12, z + 0.004)], lambda k: 0.021 + 0.004 * k, seed=16 + s), skin)
            for n in (-1, 0, 1):
                t.add("cloth", orb(0.0052, 8, 6), belly, put(s * 0.044 + n * 0.0105, -0.115, z + 0.026 - abs(n) * 0.0035))
    # A row of felt plates down its back, and spots.
    path = [(0.12, 0.071, 0.75), (0.083, 0.069, 0.95), (0.046, 0.06, 0.9), (0.024, 0.018, 0.4), (0.029, -0.02, 0.0), (0.016, -0.055, -0.3), (-0.008, -0.092, -0.5)]
    for k, (y, z, lean) in enumerate(path):
        size = 0.017 + 0.007 * math.sin(math.pi * (k + 0.6) / len(path))
        leaf = [(math.sin(a) * size * 0.8, max(0, math.cos(a)) * size * 1.25 - size * 0.3) for a in (-1.57 + 0.314 * q for q in range(11))]
        t.add("felt", plate(leaf, 0.006, 0.002, 1), spot, put(0, y, z, rx=-lean) @ put(ry=math.pi / 2))
    for x, y, z in ((0.05, -0.012, 0.02), (0.053, -0.02, -0.03), (-0.05, -0.01, 0.008), (-0.052, -0.024, -0.044), (0.04, 0.012, -0.012), (-0.038, 0.012, -0.03)):
        way = Vector((x, y + 0.03, z + 0.01)).normalized()
        t.add("felt", lump(0.013, 0.013, 0.0045, 0.001, 20), spot, Matrix.Translation((x * 1.06, y, z)) @ way.to_track_quat("Z", "Y").to_matrix().to_4x4())
    eyes(t, 0.0215, 0.144, 0.137, 0.006)
    t.add("lacquer", wire([(0.0135 * math.sin(a), 0.126 - 0.004 * math.cos(a), 0.152 - 0.01 * abs(math.sin(a))) for a in (-1.2 + 0.3 * k for k in range(9))], 0.0012, 5), "#1f5a48")
    return t


TOYS = {"toy-bear": bear, "toy-duck": duck, "toy-engine": engine, "toy-longneck": longneck, "toy-robot": robot, "toy-top": top}
