"""Carves the ancestor tree out of one piece of mahogany: python3 build.py limbs.json, writing src/view/world/data/tree.json (see README, "How
the ancestor tree was made"). Needs Blender as a module (bpy), numpy, scipy and scikit-image."""

import base64
import json
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../src/view/world/data/tree.json")
STEP = 0.02
TRIANGLES = 30000


def smoothed(points):
    """The line of a limb as a curve through its points, ten places to each step."""
    p = np.array(points)
    ends = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    out = []
    for k in range(len(p) - 1):
        a, b, c, d = ends[k : k + 4]
        for t in np.linspace(0, 1, 10, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.array(out + [p[-1]])


class Limb:
    def __init__(self, own, k):
        self.at = smoothed(own["points"])
        step = np.linalg.norm(np.diff(self.at, axis=0), axis=1)
        self.far = np.concatenate([[0], np.cumsum(step)])
        self.round = np.maximum(0.042, own["thick"] * (1 - own["thins"] * self.far / self.far[-1]))
        self.k = k
        # A frame carried along it, so its grain runs true.
        way = np.gradient(self.at, axis=0)
        self.way = way / np.linalg.norm(way, axis=1)[:, None]
        side = np.cross(self.way[0], [0.3, 0.2, 1.0])
        sides = []
        for w in self.way:
            side = side - w * (side @ w)
            side = side / np.linalg.norm(side)
            sides.append(side)
        self.side = np.array(sides)
        self.over = np.cross(self.way, self.side)
        self.tree = cKDTree(self.at)

    def around(self, p):
        """The nearest place on it: how far off, which way round, how far along, and how thick it is there."""
        off, i = self.tree.query(p)
        out = p - self.at[i]
        x, y = (out * self.side[i]).sum(1), (out * self.over[i]).sum(1)
        far = self.far[i] + (out * self.way[i]).sum(1)
        return off, np.arctan2(y, x), far, self.round[i]

    def field(self, p):
        """How far outside its skin: fluted lengthwise, as an old trunk is, the flutes turning slowly round it."""
        off, a, far, r = self.around(p)
        flute = 0.085 * np.sin(3 * a + 1.9 * far + self.k) + 0.05 * np.sin(7 * a - 2.6 * far + 2 * self.k) + 0.022 * np.sin(13 * a + 4 * far)
        return off - r * (1 + flute)


def wood(limbs):
    low = np.min([l.at.min(0) for l in limbs], 0) - 0.45
    high = np.max([l.at.max(0) for l in limbs], 0) + 0.45
    low[1] = -0.16
    size = np.ceil((high - low) / STEP).astype(int)
    field = np.full(size, 0.5, np.float32)
    for limb in limbs:
        # Block by block along it, only near it.
        a = np.maximum(0, ((limb.at.min(0) - 0.5 - low) / STEP).astype(int))
        b = np.minimum(size, ((limb.at.max(0) + 0.5 - low) / STEP).astype(int) + 1)
        axes = [np.arange(a[k], b[k]) for k in range(3)]
        grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1).reshape(-1, 3)
        p = low + grid * STEP
        near = limb.tree.query(p, distance_upper_bound=0.5)[0] < 0.5
        own = np.full(len(p), 0.5, np.float32)
        own[near] = limb.field(p[near])
        block = field[a[0] : b[0], a[1] : b[1], a[2] : b[2]]
        own = own.reshape(block.shape)
        # Grown together: where two limbs meet, the wood fills the fork.
        k = 0.1
        h = np.maximum(k - np.abs(block - own), 0) / k
        block[...] = np.minimum(block, own) - h * h * k * 0.25
    # A little of the hand in it: gentle swellings, and burrs.
    random = np.random.default_rng(7)
    for soft, much in ((9, 0.008), (4, 0.004)):
        lumps = gaussian_filter(random.standard_normal(size).astype(np.float32), soft)
        field += lumps / lumps.std() * much
    field = gaussian_filter(field, 0.7)
    at, faces, _, _ = marching_cubes(field, 0, spacing=(STEP,) * 3, gradient_direction="ascent")
    return at + low, faces[:, ::-1]


def whole(at, faces):
    """Its largest piece only."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    e = np.concatenate([faces[:, :2], faces[:, 1:]])
    n, own = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(at),) * 2))
    keep = own == np.bincount(own).argmax()
    back = np.cumsum(keep) - 1
    return at[keep], back[faces[keep[faces].all(1)]]


def normals(at, faces):
    flat = np.cross(at[faces[:, 1]] - at[faces[:, 0]], at[faces[:, 2]] - at[faces[:, 0]])
    to = np.zeros_like(at)
    for k in range(3):
        np.add.at(to, faces[:, k], flat)
    return to / np.maximum(np.linalg.norm(to, axis=1), 1e-12)[:, None]


def thinned(at, faces, count):
    mesh = bpy.data.meshes.new("tree")
    mesh.from_pydata(at.tolist(), [], faces.tolist())
    one = bpy.data.objects.new("tree", mesh)
    bpy.context.scene.collection.objects.link(one)
    bpy.context.view_layer.objects.active = one
    own = one.modifiers.new("d", "DECIMATE")
    own.ratio = count / len(faces)
    own.use_collapse_triangulate = True
    done = one.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    out = np.array([v.co[:] for v in done.vertices]), np.array([p.vertices[:] for p in done.polygons])
    return out


def openness(at, to, faces):
    """How open each corner is to the light (1 out in the open): rays out from it."""
    tree = BVHTree.FromPolygons(at.tolist(), faces.tolist())
    random = np.random.default_rng(3)
    ways = random.standard_normal((36, 3))
    ways /= np.linalg.norm(ways, axis=1)[:, None]
    out = np.zeros(len(at))
    for i in range(len(at)):
        n = to[i]
        total = 0
        for w in ways:
            w = w if w @ n > 0 else -w
            hit = tree.ray_cast(Vector(at[i] + n * 0.012), Vector(w), 0.7)
            total += w @ n * (1 if hit[0] is None else min(1, hit[3] / 0.7) ** 0.8)
            out[i] += w @ n
        out[i] = total / out[i]
    return out


def text(array):
    return base64.b64encode(np.ascontiguousarray(array).tobytes()).decode()


bpy.ops.wm.read_factory_settings(use_empty=True)
limbs = [Limb(own, k) for k, own in enumerate(json.load(open(sys.argv[1])))]
fine, faces = whole(*wood(limbs))
way = normals(fine, faces)
at, tris = thinned(fine, faces, TRIANGLES)
to = way[cKDTree(fine).query(at)[1]]
# Every face outward, as the skin it was cut from.
flat = np.cross(at[tris[:, 1]] - at[tris[:, 0]], at[tris[:, 2]] - at[tris[:, 0]])
if (flat * to[tris[:, 0]]).sum() < 0:
    tris = tris[:, ::-1]
open_ = openness(at, to, tris)
# Which limb each face is of; a corner between two is given to each.
middle = at[tris].mean(1)
own = np.argmin(np.stack([l.field(middle) for l in limbs]), 0)
pairs, back = np.unique(np.stack([tris.ravel(), np.repeat(own, 3)], 1), axis=0, return_inverse=True)
at, to, open_ = at[pairs[:, 0]], to[pairs[:, 0]], open_[pairs[:, 0]]
tris = back.reshape(-1, 3)
grain = np.zeros((len(at), 3))
for k, limb in enumerate(limbs):
    mine = pairs[:, 1] == k
    if not mine.any():
        continue
    _, a, far, _ = limb.around(at[mine])
    r = limb.round.mean()
    grain[mine] = np.stack([np.cos(a) * r, np.sin(a) * r, far], 1)
# How far a corner is from where its limb runs into another: the grain is quiet there, as it is where wood knits.
fields = np.sort(np.stack([l.field(at) for l in limbs]), 0)
quiet = np.clip((fields[1] - fields[0]) / 0.06, 0, 1)
assert len(at) < 65536
low = at.min(0) - 1e-4
span = float((at.max(0) - low).max()) + 1e-4
order = np.unique(tris.ravel(), return_index=True)
seen = order[0][np.argsort(order[1])]
new = np.zeros(len(at), int)
new[seen] = np.arange(len(seen))
REACH = 5.0
json.dump(
    {
        "at": text(np.round((at[seen] - low) / span * 65535).astype("<u2")), "grain": text(np.round(grain[seen] / REACH * 32767).astype("<i2")),
        "index": text(new[tris].astype("<u2")), "low": [round(float(x), 5) for x in low], "open": text(np.round(np.clip(open_[seen], 0, 1) * 255).astype(np.uint8)),
        "clear": text(np.round(quiet[seen] * 255).astype(np.uint8)), "own": text(pairs[seen, 1].astype(np.uint8)), "reach": REACH, "span": round(span, 6), "to": text(np.round(np.clip(to[seen], -1, 1) * 127).astype(np.int8)),
    },
    open(OUT, "w"),
)
print(len(at), "corners", len(tris), "triangles", os.path.getsize(OUT) // 1024, "KB")
