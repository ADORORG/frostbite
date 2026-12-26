"""A length of the great snake's body: a thick trunk of scales with smoke-like cords of muscle running along it, and nine people asleep in it,
grown into it, one against another. It is made straight (the body along +z, its back up), and bent in the game to whatever way the snake
lies. Two different lengths are made, and take turns down its body; where they meet, the trunk and its cords are the same."""

import math

import numpy as np
from scipy.spatial import cKDTree

from folk import Folk, normals

LONG = 3.3
WIDE = 0.7
CORDS = 11

# Who lies where: the person, how they lie, what they wear, how far along (metres), how far round from the back (degrees), which way their
# head is (degrees, 0 toward the snake's head), how deep they have sunk in, and how big.
LENGTHS = {
    "one": [
        ("elder", "curled", (), 0.35, -52, 12, 0.17, 1.24), ("mother", "folded", ("sleeves", "head"), 0.55, 22, 168, 0.22, 1.2),
        ("grandmother", "curled", ("sleeves", "head"), 1.32, -8, 196, 0.17, 1.26), ("brother", "curled", (), 1.38, 78, 14, 0.16, 1.2),
        ("mother", "bowed", ("sleeves",), 1.5, -88, 176, 0.14, 1.24), ("elder", "folded", ("sleeves",), 2.2, -46, 30, 0.24, 1.2),
        ("brother", "prone", (), 2.32, 36, 4, 0.16, 1.06), ("mother", "curled", ("head",), 2.9, -4, 172, 0.18, 1.2),
    ],
    "two": [
        ("brother", "folded", (), 0.3, -26, 190, 0.22, 1.14), ("elder", "bowed", ("sleeves",), 0.62, 64, 16, 0.14, 1.22),
        ("grandmother", "prone", ("sleeves", "head"), 1.16, -74, 174, 0.15, 1.1), ("mother", "curled", ("head",), 1.18, 14, 8, 0.18, 1.26),
        ("elder", "curled", ("sleeves", "head"), 2.04, -34, 190, 0.18, 1.22), ("brother", "curled", (), 1.96, 58, 170, 0.17, 1.2),
        ("grandmother", "folded", ("sleeves", "head"), 2.72, 14, 22, 0.22, 1.24), ("mother", "bowed", ("sleeves",), 2.86, -86, 4, 0.14, 1.2),
    ],
}


def rounded(x, up, z, round_, along, way):
    """A place in a flat patch (across, up, along) laid on the trunk."""
    c, s = math.cos(math.radians(way)), math.sin(math.radians(way))
    across, length = x * c - z * s, x * s + z * c
    a = math.radians(round_) + across / (WIDE + 0.12)
    r = WIDE + up
    return np.stack([np.sin(a) * r, np.cos(a) * r, along + length], 1)


def cord(k, name):
    """The line one of the cords takes along the trunk: the same at both ends, whichever length it is in."""
    n = 40
    t = np.arange(n + 1) / n
    much = {"one": 1, "two": -1}[name]
    a = math.radians(-125 + 250 * k / (CORDS - 1)) + 0.16 * np.sin(2 * math.pi * t + k * 1.9) * 1 + 0.2 * much * np.sin(math.pi * t) ** 2 * np.sin(2 * math.pi * t * 1.5 + k * 2.6)
    thick = 0.062 + 0.022 * np.sin(2 * math.pi * t + k) + 0.012 * math.sin(k * 5.1)
    return a, t * LONG, thick


def trunk(name):
    """The trunk itself and its cords, as quads."""
    at, quads = [], []
    rows, sides = 22, 40
    for i in range(rows + 1):
        for j in range(sides + 1):
            a = -math.pi + 2 * math.pi * j / sides
            at.append((math.sin(a) * WIDE, math.cos(a) * WIDE, i / rows * LONG))
    for i in range(rows):
        for j in range(sides):
            k = i * (sides + 1) + j
            quads.append((k, k + 1, k + sides + 2, k + sides + 1))
    kind = [0.0] * len(at)
    for k in range(CORDS):
        a, z, thick = cord(k, name)
        first = len(at)
        for i in range(len(a)):
            for j in range(7):
                b = math.pi * j / 6
                r = WIDE - 0.02 + math.sin(b) * thick[i] * 0.95
                across = a[i] + math.cos(b) * thick[i] * 1.25 / WIDE
                at.append((math.sin(across) * r, math.cos(across) * r, z[i]))
                kind.append(0.12)
        for i in range(len(a) - 1):
            for j in range(6):
                q = first + i * 7 + j
                quads.append((q, q + 7, q + 8, q + 1))
    at, quads = np.array(at), np.array(quads)
    # Every face of it outward.
    a, b, c, d = (at[quads[:, k]] for k in range(4))
    inward = (np.cross(c - a, d - b) * ((a + b + c + d) * [1, 1, 0])).sum(1) < 0
    quads[inward] = quads[inward][:, ::-1]
    return at, quads, np.array(kind)


def thinned(at, quads, weight, target):
    """The shape in so many triangles, more of them where `weight` is high."""
    import bpy

    used = np.unique(quads)
    back = np.full(len(at), -1)
    back[used] = np.arange(len(used))
    at, quads, weight = at[used], back[quads], weight[used] * 0.7
    mesh = bpy.data.meshes.new("thin")
    mesh.from_pydata(at.tolist(), [], [tuple(dict.fromkeys(int(i) for i in q)) for q in quads])
    mesh.validate()
    thing = bpy.data.objects.new("thin", mesh)
    bpy.context.scene.collection.objects.link(thing)
    group = thing.vertex_groups.new(name="keep")
    for level in range(21):
        on = np.nonzero(np.round(weight * 20) == level)[0]
        if len(on):
            group.add(on.tolist(), level / 20, "REPLACE")
    three = thing.modifiers.new("three", "TRIANGULATE")
    three.quad_method = "SHORTEST_DIAGONAL"
    many = sum(len(p.vertices) - 2 for p in mesh.polygons)
    less = thing.modifiers.new("less", "DECIMATE")
    less.ratio = min(1, target / many)
    less.vertex_group, less.invert_vertex_group, less.vertex_group_factor = "keep", True, 1
    done = thing.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    points = np.array([v.co[:] for v in done.vertices])
    faces = np.array([p.vertices[:3] for p in done.polygons])
    bpy.data.objects.remove(thing)
    return points, faces


def length(name, fine):
    """One length of the body: where each corner is, its way, how lit it is, whose it is, and the triangles. `fine` is how much of the detail."""
    at, quads, kind = trunk(name)
    if fine < 0.5:
        keep = np.arange(len(quads))[: 22 * 40]
        quads, used = quads[keep], 23 * 41
        at, kind = at[:used], kind[:used]
    to = normals(at, quads)
    faces = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])
    parts = [(at, to, faces, np.stack([kind, np.zeros(len(at))], 1))]
    for n, (who, lying, wrap, along, round_, way, deep, big) in enumerate(LENGTHS[name]):
        folk = Folk(who, lying, wrap)
        own = (n + 1) / 10
        for points, shape, keep, target, worn in (
            (folk.at, folk.quads, np.clip(folk.head * 0.55 + folk.hands * 0.3 + near_face(folk) * 0.6, 0, 1), 1250, None),
            (folk.robe, folk.robe_quads, np.zeros(len(folk.robe)), 900, 1.0),
        ):
            laid = rounded(points[:, 0] * big, points[:, 1] * big - deep, points[:, 2] * big, round_, along, way)
            out = normals(laid, shape)
            small, three = thinned(laid, shape, keep, target * fine)
            used = np.unique(shape)
            _, index = cKDTree(laid[used]).query(small, 4)
            index = used[index]
            # The way it faces as it was before it was thinned, leaving out any corner close by that faces the other way.
            flat = np.cross(small[three[:, 1]] - small[three[:, 0]], small[three[:, 2]] - small[three[:, 0]])
            rough = np.zeros_like(small)
            for k in range(3):
                np.add.at(rough, three[:, k], flat)
            rough /= np.maximum(np.linalg.norm(rough, axis=1), 1e-12)[:, None]
            agree = np.einsum("ijk,ik->ij", out[index], rough) > 0.25
            turned = (out[index] * agree[..., None]).sum(1) + rough * 0.35
            turned /= np.maximum(np.linalg.norm(turned, axis=1), 1e-9)[:, None]
            radial = small * [1, 1, 0]
            far = np.linalg.norm(radial, axis=1)
            radial /= far[:, None]
            # Where a body goes into the trunk it takes the trunk's own way, so there is no hard line between them.
            sunk = np.clip(1 - (far - WIDE) / 0.05, 0, 1)[:, None]
            turned = turned * (1 - sunk * 0.8) + radial * sunk * 0.8
            turned /= np.maximum(np.linalg.norm(turned, axis=1), 1e-9)[:, None]
            seen = (far[three] > WIDE - 0.03).any(1)
            colour = np.full(len(small), worn) if worn is not None else 0.3 + 0.45 * folk.kind[index[:, 0]]
            parts.append((small, turned, three[seen], np.stack([colour * (1 - sunk[:, 0] * 0.6), np.full(len(small), own)], 1)))
    count, points, ways, threes, marks = 0, [], [], [], []
    for a, b, c, d in parts:
        points.append(a)
        ways.append(b)
        threes.append(c + count)
        marks.append(d)
        count += len(a)
    return lit(np.concatenate(points), np.concatenate(ways), np.concatenate(threes), np.concatenate(marks))


def near_face(folk):
    """How near each corner is to the front of the face."""
    front = folk.skull[:, 2] - folk.skull[folk.head > 0.8, 2].min()
    return np.clip(front / max(1e-6, front[folk.head > 0.8].max()) * 2 - 1, 0, 1) * (folk.head > 0.8)


def lit(at, to, faces, marks, rays=44, least=0.035):
    """How open to the light each corner is; what nothing can see (less than `least`) is left out."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    tree = BVHTree.FromPolygons([Vector(p) for p in at], [tuple(f) for f in faces.tolist()])
    k = np.arange(rays) + 0.5
    high = np.sqrt(1 - k / rays)
    turn = k * 2.399963
    ways = np.stack([np.cos(turn) * np.sqrt(1 - high**2), np.sin(turn) * np.sqrt(1 - high**2), high], 1)
    open_ = np.zeros(len(at))
    for i, (p, n) in enumerate(zip(at, to)):
        side = np.cross(n, [0, 0, 1] if abs(n[2]) < 0.9 else [1, 0, 0])
        side /= np.linalg.norm(side)
        frame = np.stack([side, np.cross(n, side), n])
        from_ = Vector(p + n * 0.012)
        free = 0.0
        for way in ways @ frame:
            hit = tree.ray_cast(from_, Vector(way), 0.9)
            free += 1 if hit[0] is None else min(1, hit[3] / 0.9) ** 0.7 * 0.8
        open_[i] = free / rays
    keep = open_[faces].max(1) > least
    used = np.unique(faces[keep])
    back = np.full(len(at), -1)
    back[used] = np.arange(len(used))
    return at[used], to[used], open_[used], marks[used], back[faces[keep]]
