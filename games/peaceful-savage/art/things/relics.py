"""The six relics, as the real things were: Banneker's wooden clock, McCoy's oil cup, Jones's cooler, Woods's telegraph key, Walker's tin of
hair grower and Morgan's traffic signal, each on a turned stand under a bell of glass."""

import math

from mathutils import Matrix

from solids import Thing, gear, lathe, orb, plate, put, round_about, slab, wire

BRASS, OLD, WOOD, DARK = "#d9a441", "#9c6b2a", "#8a5530", "#4a2b18"
HIGH = 0.6


def stand(thing):
    thing.add("wood", lathe([(0, 0), (0.2, 0), (0.205, 0.012), (0.2, 0.03), (0.17, 0.04), (0.14, 0.06), (0.06, 0.1), (0.045, 0.16), (0.05, 0.24), (0.075, 0.29), (0.05, 0.34), (0.045, 0.42), (0.07, 0.5), (0.15, 0.545), (0.19, 0.56), (0.196, 0.575), (0.19, 0.592), (0.172, 0.6), (0, 0.6)], 36), "#6b3f22")
    thing.add("brass", lathe([(0.192, 0.566), (0.2, 0.57), (0.2, 0.58), (0.192, 0.584)], 36), BRASS)
    thing.add("brass", lathe([(0.052, 0.236), (0.062, 0.24), (0.062, 0.25), (0.052, 0.254)], 28), BRASS)
    # The bell of glass, and its knob.
    r, top = 0.158, HIGH + 0.4
    dome = [(r, HIGH + 0.004), (r, HIGH + 0.25)] + [(r * math.cos(a), HIGH + 0.25 + (top - HIGH - 0.25) * math.sin(a)) for a in (0.25, 0.5, 0.75, 1.0, 1.25, 1.45)] + [(0.0, top)]
    thing.add("glass", lathe(dome, 36))
    thing.add("brass", lathe([(0, top - 0.004), (0.014, top), (0.008, top + 0.012), (0.017, top + 0.026), (0.01, top + 0.04), (0, top + 0.043)], 20), BRASS)


def banneker():
    t = Thing()
    y = HIGH + 0.15
    # A case of carved wood round a dial, on its foot; behind the dial, the wheels he cut by hand; below it, the pendulum.
    t.add("wood", slab(0.2, 0.025, 0.1, 0.006), DARK, put(0, HIGH + 0.013))
    for s in (1, -1):
        t.add("wood", wire([(s * 0.075, HIGH + 0.02, 0), (s * 0.082, HIGH + 0.08, 0), (s * 0.07, HIGH + 0.15, 0), (s * 0.082, HIGH + 0.23, 0), (s * 0.05, HIGH + 0.29, 0), (0, HIGH + 0.315, 0)], 0.011, 10), WOOD)
    t.add("wood", lathe([(0.075, -0.012), (0.088, -0.008), (0.09, 0.004), (0.082, 0.012), (0.07, 0.013), (0.068, 0.004)], 40), WOOD, put(0, y + 0.03, 0.03, rx=math.pi / 2))
    t.add("paper", lathe([(0, 0.003), (0.072, 0.003)], 40), "#f1e4c4", put(0, y + 0.03, 0.03, rx=math.pi / 2))
    for k in range(60):
        a = 2 * math.pi * k / 60
        long = 0.012 if k % 5 == 0 else 0.005
        far = 0.064 - long / 2
        t.add("ink", slab(0.0026 if k % 5 == 0 else 0.0012, long, 0.001, 0), "#2a1a10", put(math.sin(a) * far, y + 0.03 + math.cos(a) * far, 0.034, rz=-a))
    for a, long, wide in ((-0.9, 0.034, 0.007), (0.75, 0.052, 0.005)):
        t.add("ink", plate([(-wide / 2, -0.008), (wide / 2, -0.008), (wide * 0.7, long * 0.7), (0, long), (-wide * 0.7, long * 0.7)], 0.0016, 0), "#1c1410", put(0, y + 0.03, 0.038, rz=a))
    t.add("brass", orb(0.005, 12, 8), BRASS, put(0, y + 0.03, 0.041))
    for teeth, r, x, dy, z in ((26, 0.045, -0.025, 0.02, -0.002), (18, 0.03, 0.036, 0.055, -0.01), (14, 0.022, 0.03, -0.012, -0.002)):
        t.add("wood", plate(gear(teeth, r, 0.006), 0.007, 0.001, 1), "#b57f45", put(x, y + dy, z))
    t.add("brass", wire([(0, y - 0.02, 0.012), (0.012, y - 0.085, 0.012)], 0.0018, 6), BRASS)
    t.add("brass", lathe([(0, 0.004), (0.016, 0.0035), (0.019, 0), (0.016, -0.0035), (0, -0.004)], 24), BRASS, put(0.013, y - 0.095, 0.012, rx=math.pi / 2))
    return t


def mccoy():
    t = Thing()
    y = HIGH
    t.add("iron", lathe([(0, 0), (0.09, 0), (0.092, 0.006), (0.085, 0.014), (0.05, 0.018), (0, 0.018)], 32), "#3a3d44", put(0, y))
    # Threaded stem, valve and cock; the glass that shows the oil; the cap with its thumb screw.
    t.add("brass", lathe([(0.016, 0.016)] + [(0.016 + 0.003 * (k % 2), 0.018 + k * 0.004) for k in range(12)] + [(0.028, 0.068), (0.036, 0.078), (0.036, 0.094), (0.026, 0.102), (0.02, 0.118), (0.058, 0.13), (0.064, 0.138), (0.064, 0.15), (0.054, 0.152)], 32), BRASS, put(0, y))
    t.add("brass", wire([(0.034, y + 0.086, 0), (0.075, y + 0.086, 0)], 0.006, 10), OLD)
    t.add("brass", wire([(0.075, y + 0.062, 0), (0.079, y + 0.086, 0), (0.075, y + 0.11, 0)], lambda u: 0.004 + 0.005 * abs(2 * u - 1), 10), BRASS)
    t.add("glass", lathe([(0.055, 0.15), (0.056, 0.235)], 32), "#ffffff", put(0, y))
    t.add("oil", lathe([(0, 0.153), (0.051, 0.153), (0.052, 0.198), (0, 0.199)], 28), "#c9831f", put(0, y))
    t.add("brass", lathe([(0.054, 0.232), (0.064, 0.234), (0.065, 0.246), (0.058, 0.254), (0.03, 0.264), (0.014, 0.272), (0.012, 0.292), (0, 0.293)], 32), BRASS, put(0, y))
    for k, a, x, _, z in round_about(4, 0.058):
        t.add("brass", wire([(x, y + 0.148, z), (x, y + 0.238, z)], 0.0032, 8), OLD)
        t.add("brass", orb(0.0062, 10, 6), BRASS, put(x, y + 0.254, z))
    t.add("brass", wire([(-0.026, y + 0.302, 0), (-0.012, y + 0.294, 0), (0, y + 0.292, 0), (0.012, y + 0.294, 0), (0.026, y + 0.302, 0)], lambda u: 0.004 + 0.004 * abs(2 * u - 1), 10), BRASS)
    return t


def jones():
    t = Thing()
    y = HIGH + 0.012
    t.add("paint", slab(0.23, 0.17, 0.13, 0.012, 3), "#e8e4d8", put(0, y + 0.09))
    t.add("iron", slab(0.24, 0.014, 0.14, 0.004), "#3f454f", put(0, y + 0.003))
    t.add("paint", slab(0.234, 0.03, 0.134, 0.006), "#2f7f9e", put(0, y + 0.15))
    # Its fan behind a guard, its louvres, the frosted pipe that goes round and round, and the latch.
    t.add("iron", lathe([(0.046, 0), (0.052, 0.004), (0.052, 0.01), (0.044, 0.01)], 32), "#8d949e", put(-0.05, y + 0.075, 0.063, rx=math.pi / 2))
    t.add("ink", lathe([(0, 0.001), (0.046, 0.001)], 32), "#101418", put(-0.05, y + 0.075, 0.064, rx=math.pi / 2))
    for k in range(4):
        t.add("iron", plate([(0.004, 0.002), (0.024, -0.011), (0.041, -0.006), (0.041, 0.008), (0.02, 0.01)], 0.0018, 0), "#b9c0c8", put(-0.05, y + 0.075, 0.067, rz=k * math.pi / 2))
    for r in (0.014, 0.026, 0.038):
        t.add("iron", wire([(-0.05 + math.cos(a) * r, y + 0.075 + math.sin(a) * r, 0.0735) for a in (2 * math.pi * k / 24 for k in range(24))], 0.0011, 5, True), "#d5dade")
    for k in range(6):
        t.add("iron", slab(0.062, 0.004, 0.008, 0.001, 1), "#59616c", put(0.058, y + 0.045 + k * 0.012, 0.066, rx=0.5))
    t.add("frost", wire([(0.1 * math.sin(k * 0.55), y + 0.178 + 0.012 * math.cos(k * 1.1), -0.05 + k * 0.0021) for k in range(50)], 0.0042, 8), "#d8f1ff")
    t.add("brass", slab(0.02, 0.045, 0.01, 0.003), BRASS, put(0.1, y + 0.105, 0.068))
    for x, z in ((-0.1, 0.05), (0.1, 0.05), (-0.1, -0.05), (0.1, -0.05)):
        t.add("iron", lathe([(0, -0.014), (0.012, -0.014), (0.012, 0), (0, 0)], 14), "#22262c", put(x, y, z))
    return t


def woods():
    t = Thing()
    y = HIGH
    t.add("wood", slab(0.23, 0.024, 0.13, 0.006), "#6e3b1f", put(0, y + 0.013))
    t.add("brass", slab(0.1, 0.006, 0.04, 0.0015), BRASS, put(-0.045, y + 0.028, 0.025))
    # The key: a lever on its pivot, its button worn by a thumb; two coils of copper wire that made the click; posts for the line.
    t.add("brass", wire([(-0.1, y + 0.06, 0.025), (-0.06, y + 0.062, 0.025), (-0.03, y + 0.054, 0.025), (0.0, y + 0.05, 0.025)], lambda u: 0.0055 - 0.002 * u, 10), BRASS)
    t.add("ink", lathe([(0, 0), (0.006, 0), (0.006, 0.008), (0.017, 0.012), (0.018, 0.017), (0.013, 0.021), (0, 0.022)], 24), "#17120f", put(-0.1, y + 0.06, 0.025))
    for s in (1, -1):
        t.add("brass", lathe([(0, 0), (0.007, 0), (0.007, 0.03), (0.0095, 0.034), (0.006, 0.042), (0, 0.043)], 16), OLD, put(-0.045, y + 0.03, 0.025 + s * 0.013))
    t.add("iron", wire([(-0.045, y + 0.061, 0.005), (-0.045, y + 0.061, 0.045)], 0.003, 8), "#c7ccd2")
    for x in (0.045, 0.085):
        t.add("copper", lathe([(0.0165 + 0.0011 * (k % 2), k * 0.0017) for k in range(32)], 24), "#c4682f", put(x, y + 0.034, -0.018))
        for dy in (0.03, 0.088):
            t.add("ink", lathe([(0, 0), (0.021, 0), (0.022, 0.002), (0.021, 0.005), (0, 0.005)], 24), "#1d1713", put(x, y + dy, -0.018))
        t.add("iron", lathe([(0, 0), (0.007, 0), (0.006, 0.01), (0, 0.011)], 14), "#c7ccd2", put(x, y + 0.092, -0.018))
    t.add("iron", slab(0.07, 0.006, 0.014, 0.0015), "#c7ccd2", put(0.065, y + 0.109, -0.018, rz=0.05))
    for x, z in ((0.09, 0.045), (0.06, 0.045), (-0.09, -0.045)):
        t.add("brass", lathe([(0, 0), (0.008, 0), (0.008, 0.007), (0.004, 0.009), (0.004, 0.014), (0.009, 0.016), (0.009, 0.024), (0, 0.026)], 16), BRASS, put(x, y + 0.025, z))
    t.add("copper", wire([(0.09, y + 0.036, 0.045), (0.1, y + 0.05, 0.03), (0.098, y + 0.045, 0.0), (0.088, y + 0.036, -0.012)], 0.0016, 6), "#c4682f")
    t.add("copper", wire([(-0.09, y + 0.036, -0.045), (-0.04, y + 0.046, -0.05), (0.01, y + 0.034, -0.035), (0.045, y + 0.036, -0.03)], 0.0016, 6), "#c4682f")
    return t


def walker():
    t = Thing()
    y = HIGH
    # A round tin, its lid leant against it: a border of leaves, a rose of petals in the middle; and a comb.
    t.add("tin", lathe([(0, 0), (0.07, 0), (0.0725, 0.003), (0.0725, 0.05), (0.0705, 0.053), (0.0705, 0.046), (0, 0.046)], 44), "#c98b2e", put(-0.03, y, 0.0))
    t.add("paper", lathe([(0, 0.047), (0.069, 0.047), (0.05, 0.05), (0.02, 0.046), (0, 0.05)], 36), "#f6ead2", put(-0.03, y, 0.0))
    for k in range(40):
        a = 2 * math.pi * k / 40
        t.add("tin", slab(0.0026, 0.03, 0.002, 0.0006, 1), "#7b2a2a", put(-0.03 + math.sin(a) * 0.0725, y + 0.025, math.cos(a) * 0.0725, ry=a))
    lid = put(0.055, y + 0.068, 0.012, rz=-0.15) @ put(rx=1.15) @ put(ry=0.4)
    t.add("tin", lathe([(0, 0.005), (0.05, 0.007), (0.058, 0.01), (0.064, 0.007), (0.072, 0.004), (0.075, 0), (0.075, -0.012), (0.073, -0.012), (0.073, -0.002), (0, 0.001)], 44), "#b4382f", lid)
    for k, a, x, _, z in round_about(8, 0.017):
        t.add("tin", orb(1, 12, 8), "#f0c25a", lid @ put(x, 0.0075, z, ry=a) @ Matrix.Diagonal((0.006, 0.0025, 0.013, 1)))
    t.add("tin", orb(0.0075, 14, 8), "#fff0cf", lid @ put(0, 0.008, 0))
    for k, a, x, _, z in round_about(20, 0.05):
        t.add("tin", orb(1, 10, 6), "#e8b64a", lid @ put(x, 0.0085, z, ry=a + 0.6) @ Matrix.Diagonal((0.0028, 0.0016, 0.0075, 1)))
    comb = put(-0.02, y + 0.006, 0.105, ry=0.25)
    t.add("shell", slab(0.12, 0.006, 0.018, 0.0025), "#5a2c14", comb @ put(0, 0, -0.012))
    for k in range(19):
        t.add("shell", slab(0.0028, 0.0045, 0.03, 0.0008, 1), "#6d3718", comb @ put(-0.054 + k * 0.006, 0, 0.01))
    return t


def morgan():
    t = Thing()
    y = HIGH
    t.add("iron", lathe([(0, 0), (0.075, 0), (0.077, 0.006), (0.07, 0.014), (0.035, 0.022), (0.016, 0.04), (0.012, 0.06), (0.0105, 0.2), (0.014, 0.206), (0.014, 0.216), (0.0105, 0.222), (0.0105, 0.3), (0, 0.302)], 28), "#2c3a33", put(0, y))
    # The arms, lettered on their faces, held half way: neither stop nor go, but take care.
    for turn, colour in ((0.0, "#c33a2c"), (math.pi / 2, "#2f8a4d")):
        for s in (1, -1):
            arm = put(0, y + 0.235, 0, ry=turn) @ put(s * 0.062, 0, 0)
            t.add("paint", slab(0.094, 0.042, 0.009, 0.003), colour, arm)
            t.add("paper", slab(0.072, 0.022, 0.0105, 0.001, 1), "#f6eeda", arm)
            for k in range(4):
                t.add("ink", slab(0.009, 0.013, 0.0112, 0.0004, 1), "#1b1512", arm @ put(-0.024 + k * 0.016, 0, 0))
    t.add("brass", lathe([(0, 0), (0.016, 0.002), (0.02, 0.012), (0.012, 0.022), (0.006, 0.026), (0.009, 0.034), (0, 0.042)], 20), BRASS, put(0, y + 0.3))
    # The lamp between them, and the crank at the foot that turned it all.
    for k, a, x, _, z in round_about(4, 0.0185):
        t.add("lamp", orb(0.008, 12, 8), ("#ff5a44", "#ffc04a", "#5ae08a", "#ffc04a")[k], put(x, y + 0.268, z))
    t.add("iron", lathe([(0.012, 0.256), (0.022, 0.258), (0.022, 0.28), (0.012, 0.282)], 20), "#22302a", put(0, y))
    t.add("brass", wire([(0.012, y + 0.075, 0), (0.035, y + 0.075, 0), (0.037, y + 0.075, 0.026), (0.052, y + 0.075, 0.027)], 0.0035, 8), BRASS)
    t.add("wood", lathe([(0, -0.01), (0.007, -0.009), (0.008, 0), (0.006, 0.01), (0, 0.011)], 14), WOOD, put(0.058, y + 0.075, 0.027, rz=math.pi / 2))
    return t


RELICS = {"banneker": banneker, "jones": jones, "mccoy": mccoy, "morgan": morgan, "walker": walker, "woods": woods}
