"""The harp in the parents' room that the threads of maridium are strung on. Its frame is one ribbon with no end: it leaves the foot, turns
once about itself as it climbs, bends over at the crest like a swan's neck, runs down and up again along the top of the strings, and comes home
as a deep hollow body. A bow of gold springs from its foot, stands off from the column with a sail of film between, and curls up over the crest.
Its front is +z."""

import math

import bmesh
import numpy as np
from mathutils import Vector

from solids import Thing, lathe, orb, put, wire

GOLD, SILVER = "#e2ae4c", "#cfd3e6"
# The ribbon, from the foot round to the foot: where it is, how thick (within the plane of the strings, and across it), and how far it has turned.
RIBBON = [
    (-0.47, 0.075, 0.0, 0.05, 0.1, 0.0),
    (-0.65, 0.34, -0.05, 0.03, 0.062, 0.25),
    (-0.79, 0.8, -0.1, 0.021, 0.056, 1.0),
    (-0.8, 1.28, -0.09, 0.021, 0.056, 2.05),
    (-0.69, 1.73, -0.03, 0.026, 0.056, 2.95),
    (-0.46, 2.0, 0.04, 0.04, 0.05, math.pi),
    (-0.2, 1.98, 0.09, 0.05, 0.04, math.pi),
    (0.05, 1.79, 0.1, 0.045, 0.034, math.pi),
    (0.3, 1.62, 0.07, 0.042, 0.034, math.pi),
    (0.56, 1.6, 0.01, 0.045, 0.042, math.pi),
    (0.77, 1.64, -0.04, 0.055, 0.06, math.pi),
    (0.9, 1.52, -0.08, 0.064, 0.08, math.pi),
    (0.89, 1.28, -0.09, 0.07, 0.1, math.pi),
    (0.76, 0.98, -0.08, 0.076, 0.124, math.pi),
    (0.54, 0.67, -0.045, 0.084, 0.148, math.pi),
    (0.26, 0.39, -0.005, 0.088, 0.16, math.pi),
    (-0.06, 0.17, 0.02, 0.08, 0.15, math.pi),
    (-0.3, 0.085, 0.02, 0.062, 0.125, math.pi),
    (-0.47, 0.075, 0.0, 0.05, 0.1, math.pi),
]
STEPS, SIDES = 156, 24
COURSES, EACH = 6, 4


def through(rows, count, closed=False):
    """A smooth line through some rows of numbers, its points evenly far apart (by the first three)."""
    p = np.array(rows, float)
    n = len(p)
    at = lambda i: p[(i % (n - 1)) if closed else min(n - 1, max(0, i))]
    fine = []
    for i in range(n - 1):
        a, b, c, d = at(i - 1) if not (closed and i == 0) else p[n - 2], p[i], p[i + 1], at(i + 2) if not (closed and i == n - 2) else p[1]
        if closed:
            # What has turned goes on turning, round the join.
            a, d = a.copy(), d.copy()
            if p.shape[1] > 5:
                a[5], d[5] = (b[5] if i == 0 else a[5]), (c[5] if i == n - 2 else d[5])
        for k in range(40):
            t = k / 40
            fine.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    fine.append(p[-1])
    fine = np.array(fine)
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine[:, :3], axis=0), axis=1))])
    want = np.linspace(0, far[-1], count)
    return np.stack([np.interp(want, far, fine[:, k]) for k in range(fine.shape[1])], 1)


LINE = through(RIBBON, STEPS + 1, closed=True)


def frame(k):
    """At a step of the ribbon: the middle of it, the way in toward the strings, and the way to the front."""
    a, b = LINE[max(0, k - 1), :3], LINE[min(STEPS, k + 1), :3]
    if k in (0, STEPS):
        a, b = LINE[STEPS - 1, :3], LINE[1, :3]
    way = Vector(b - a).normalized()
    inward = way.cross(Vector((0, 0, 1))).normalized()
    return Vector(LINE[k, :3]), inward, inward.cross(way).normalized()


def on(k, angle, off=0.0):
    """A place on its skin: `angle` round it, from the way in, by way of the front."""
    mid, inward, front = frame(k)
    _, _, _, a, b, turned = LINE[k]
    c, s = math.cos(angle), math.sin(angle)
    # A little squarer than an oval, so it has a face and an edge.
    u, v = math.copysign(abs(c) ** 0.86, c) * (a + off), math.copysign(abs(s) ** 0.86, s) * (b + off)
    return mid + inward * (u * math.cos(turned) - v * math.sin(turned)) + front * (u * math.sin(turned) + v * math.cos(turned))


# Where along the ribbon the hollow body begins and ends, and how wide its board of mahogany is (round it, from the way in; it has turned half
# way by then).
first = min(range(STEPS + 1), key=lambda k: np.linalg.norm(LINE[k, :2] - [0.905, 1.4]))
last = min(range(first, STEPS + 1), key=lambda k: np.linalg.norm(LINE[k, :2] - [-0.24, 0.09]))
BOARD = 0.95


def ribbon(t):
    skin = {"shell": bmesh.new(), "board": bmesh.new()}
    verts = {name: {} for name in skin}

    def corner(name, k, s):
        key = (k, s % SIDES)
        if key not in verts[name]:
            verts[name][key] = skin[name].verts.new(on(k, 2 * math.pi * (s % SIDES) / SIDES))
        return verts[name][key]

    for k in range(STEPS):
        for s in range(SIDES):
            middle = 2 * math.pi * (s + 0.5) / SIDES
            name = "board" if first <= k < last and abs(middle - math.pi) < BOARD else "shell"
            skin[name].faces.new([corner(name, k, s), corner(name, k, s + 1), corner(name, k + 1, s + 1), corner(name, k + 1, s)])
    for name, bm in skin.items():
        bm.normal_update()
        # Its outside out.
        out = 0
        for f in bm.faces:
            at = f.calc_center_median()
            near = LINE[np.argmin(np.linalg.norm(LINE[:, :3] - np.array(at), axis=1)), :3]
            out += (at - Vector(near)).dot(f.normal)
        if out < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        t.add(name, bm, "#ffffff")
    # Gold let in where the board meets the shell.
    edge = round((math.pi - BOARD) / (2 * math.pi) * SIDES) / SIDES * 2 * math.pi
    for side in (edge, 2 * math.pi - edge):
        t.add("brass", wire([on(k, side, 0.0004) for k in range(first, last + 1, 2)], 0.0042, 8), GOLD)
    # A line of light runs the whole way round, on either edge of the ribbon.
    for side in (math.pi / 2, 3 * math.pi / 2):
        path = [on(k, side, 0.0012) for k in range(5, STEPS - 6, 2)]
        t.add("light", wire(path, 0.0046, 5), uv=along(path))


def along(path, first=0.0, u=0.5):
    p = np.array([list(q) for q in path])
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    far /= far[-1]
    return lambda at, n: (u, float(first + far[np.argmin(np.linalg.norm(p - np.array(at), axis=1))]))


def bow(t):
    """The gold bow: out from the foot, round outside the column, and over the crest into a spiral. The sail is stretched from the column to it."""
    outer = [(-0.52, 0.05, 0.0), (-0.77, 0.36, -0.02), (-0.915, 0.82, 0.03), (-0.925, 1.32, 0.05), (-0.84, 1.82, 0.05), (-0.64, 2.19, 0.06), (-0.36, 2.385, 0.09), (-0.06, 2.4, 0.12)]
    # It winds in on itself three quarters of the way round again, and again.
    mid, r, a0 = Vector((-0.03, 2.262, 0.125)), 0.138, math.pi / 2
    for k in range(1, 26):
        a = a0 - k * 0.42
        far = r * math.exp(-0.095 * k)
        outer.append((mid.x + math.cos(a) * far, mid.y + math.sin(a) * far, mid.z + 0.0012 * k))
    line = through(outer, 130)
    t.add("brass", wire([tuple(q[:3]) for q in line], lambda s: 0.0155 * (1 - s) ** 0.55 + 0.0052, 10), GOLD)
    t.add("heart", orb(0.024, 20, 14), "#ffffff", put(mid.x, mid.y, mid.z + 0.032))
    # The sail.
    crest = min(range(STEPS), key=lambda k: np.linalg.norm(LINE[k, :2] - [-0.46, 2.0]))
    low, high = 6, crest
    until = int(np.argmin(np.linalg.norm(line[:, :2] - [-0.42, 2.355], axis=1)))
    bm = bmesh.new()
    rows, wide = 40, 5
    grid = []

    def sail(j, across):
        s = j / rows
        inner, outer = (Vector(row[:3]) for row in (LINE[round(low + (high - low) * s)], line[round(6 + (until - 6) * s)]))
        # It comes to a point on the bow, like a fin.
        inner = inner.lerp(outer, max(0, (s - 0.62) / 0.38) ** 2)
        return inner.lerp(outer, across) + Vector((0, 0, 0.028 * math.sin(math.pi * s) * math.sin(math.pi * across)))

    for j in range(rows + 1):
        grid.append([bm.verts.new(sail(j, i / wide)) for i in range(wide + 1)])
    where = {}
    for j in range(rows + 1):
        for i in range(wide + 1):
            where[tuple(np.round(np.array(grid[j][i].co), 5))] = (i / wide, j / rows)
    for j in range(rows):
        for i in range(wide):
            bm.faces.new([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]])
    t.add("sail", bm, uv=lambda at, n: where[tuple(np.round(np.array(at), 5))])
    # Ribs across it, as fine as a wing's.
    for j in range(5, rows - 2, 6):
        t.add("brass", wire([sail(j, i / 6) for i in range(7)], 0.0026, 6), GOLD)


def strung(t):
    """Four and twenty strings, in six courses of four, each course for one thread: fine silver, always there, and round it the light it carries once
    its thread is found. Where each string is told off by its number within the course (across) and how far down it (along)."""
    near = lambda x, y: min(range(STEPS), key=lambda k: np.linalg.norm(LINE[k, :2] - [x, y]))

    def under(x, steps):
        """Where on the under side of the ribbon a string at `x` meets it, and at which step."""
        for k in steps:
            a, b = on(k, math.pi), on(k + 1, math.pi)
            if min(a.x, b.x) <= x <= max(a.x, b.x) and abs(a.x - b.x) > 1e-6:
                return a.lerp(b, (x - a.x) / (b.x - a.x)), k
        raise ValueError(x)

    neck, body = range(near(-0.52, 1.97), near(0.76, 1.64)), range(near(0.86, 1.2), STEPS - 1)
    count = COURSES * EACH
    for n in range(count):
        course, own = divmod(n, EACH)
        s = (n + 0.55 * course) / (count - 1 + 0.55 * (COURSES - 1))
        a, k = under(-0.47 + 1.12 * s, neck)
        b, _ = under(-0.225 + 0.975 * s, body)
        thick = 0.0019 - 0.0008 * s
        path = [a.lerp(b, q / 10) for q in range(11)]
        t.add(f"wire{course}", wire(path, thick, 4), SILVER, uv=along(path, u=own + 0.5))
        t.add(f"course{course}", wire(path, 0.0062 - 0.0026 * s, 5), uv=along(path, u=own + 0.5))
        # A gold shoe where it stands on the board, and a pin on the front of the neck to tune it by.
        way = (a - b).normalized()
        turn = Vector((0, 1, 0)).rotation_difference(way).to_matrix().to_4x4()
        shoe = put(b.x, b.y, b.z) @ turn
        t.add("brass", lathe([(0, 0.011), (0.0035, 0.0105), (0.0055, 0.006), (0.0075, -0.002), (0, -0.002)][::-1], 9), GOLD, shoe)
        q = on(k, -math.pi / 2, 0.0)
        t.add("brass", lathe([(0, 0.026), (0.0048, 0.025), (0.0062, 0.021), (0.0062, 0.015), (0.0034, 0.012), (0.0034, -0.004), (0, -0.004)][::-1], 9), GOLD, put(q.x, q.y, q.z, rx=math.pi / 2))
        if own == 1:
            # The bead for this course, afloat over the neck in a ring of gold.
            up = on(k, 0, 0.0) + Vector((0.02, 0.07, 0.0))
            t.add(f"bead{course}", orb(0.0235, 18, 12), "#ffffff", put(up.x, up.y, up.z))
            ring = [(up.x + math.cos(2 * math.pi * q / 28) * 0.036, up.y + math.sin(2 * math.pi * q / 28) * 0.036, up.z) for q in range(28)]
            t.add(f"ring{course}", wire(ring, 0.0024, 6, True), GOLD)


def foot(t):
    from mathutils import Matrix

    wide = Matrix.Diagonal((1.95, 1, 1, 1))
    r = 0.3
    t.add("shell", lathe([(0, 0.05), (r * 0.62, 0.048), (r * 0.84, 0.04), (r * 0.96, 0.026), (r, 0.012), (r * 0.985, 0.0), (0, 0.0)][::-1], 64), "#ffffff", put(-0.24, 0, 0) @ wide)
    t.add("brass", lathe([(r * 0.8, 0.0405), (r * 0.8, 0.0455), (r * 0.83, 0.0445), (r * 0.83, 0.0385)][::-1], 64), GOLD, put(-0.24, 0, 0) @ wide)
    ring = [(-0.24 + math.sin(2 * math.pi * k / 56) * r * 0.9 * 1.95, 0.0365, math.cos(2 * math.pi * k / 56) * r * 0.9) for k in range(57)]
    t.add("light", wire(ring, 0.0046, 5), uv=along(ring))


def harp():
    t = Thing()
    ribbon(t)
    bow(t)
    strung(t)
    foot(t)
    return t


HARP = {"harp": harp}
