"""Clothes: cut from the base's own close-fitting layer, made larger, and dropped over the body by Blender's cloth simulation, so every
fold falls where cloth falls. The cloth keeps the body's weights, so it moves with it."""

import bpy
import numpy as np


class Piece:
    """Quads with everything known at each corner's vertex: place, weights, and where along and round its part it is."""

    def __init__(self, at, quads, weights, along, part):
        self.at, self.quads, self.weights, self.along, self.part = at, quads, weights, along, part

    def finer(self):
        """Each quad in four; the first vertices stay the first, so the coarse quads still stand."""
        edges, count = {}, len(self.at)
        rows = []

        def middle(a, b):
            nonlocal count
            key = (min(a, b), max(a, b))
            if key not in edges:
                edges[key] = count
                rows.append(key)
                count += 1
            return edges[key]

        quads, centres = [], []
        mids = [[middle(q[k], q[(k + 1) % 4]) for k in range(4)] for q in self.quads]
        for q, m in zip(self.quads, mids):
            c = count + len(centres)
            centres.append(q)
            for k in range(4):
                quads.append([q[k], m[k], c, m[k - 1]])
        pairs, middles = np.array(rows), np.array(centres)

        def grow(values):
            return np.concatenate([values, values[pairs].mean(1), values[middles].mean(1)])

        part = np.concatenate([self.part, self.part[pairs[:, 0]], self.part[middles[:, 0]]])
        made = Piece(grow(self.at), np.array(quads), grow(self.weights), grow(self.along), part)
        return made


def normals(at, quads):
    a, b, c, d = (at[quads[:, k]] for k in range(4))
    face = np.cross(c - a, d - b)
    out = np.zeros_like(at)
    for k in range(4):
        np.add.at(out, quads[:, k], face)
    return out / np.maximum(np.linalg.norm(out, axis=1), 1e-12)[:, None]


def smooth(at, quads, steps, keep=None, share=0.5):
    near = np.zeros(len(at))
    pairs = np.concatenate([quads[:, [k, (k + 1) % 4]] for k in range(4)])
    pairs = np.concatenate([pairs, pairs[:, ::-1]])
    np.add.at(near, pairs[:, 0], 1)
    for _ in range(steps):
        total = np.zeros_like(at)
        np.add.at(total, pairs[:, 0], at[pairs[:, 1]])
        to = total / np.maximum(near, 1)[:, None]
        step = (to - at) * share
        if keep is not None:
            step *= (1 - keep)[:, None]
        at = at + step
    return at


def rims(quads):
    """The vertices on an open edge."""
    from collections import Counter

    count = Counter()
    for q in quads:
        for k in range(4):
            count[tuple(sorted((int(q[k]), int(q[(k + 1) % 4]))))] += 1
    return {v for edge, n in count.items() if n == 1 for v in edge}


def drape(piece, body_at, body_faces, pinned, stuff, frames=45):
    """Lets the cloth fall over the body and settle. `pinned` is how firmly each vertex is held (0 to 1)."""
    for thing in list(bpy.data.objects):
        bpy.data.objects.remove(thing)
    scene = bpy.context.scene
    turned = lambda v: [(float(p[0]), float(-p[2]), float(p[1])) for p in v]
    under = bpy.data.meshes.new("body")
    under.from_pydata(turned(body_at), [], [list(map(int, f)) for f in body_faces])
    body = bpy.data.objects.new("body", under)
    scene.collection.objects.link(body)
    body.modifiers.new("collide", "COLLISION")
    body.collision.thickness_outer = 0.0035
    body.collision.cloth_friction = 12
    mesh = bpy.data.meshes.new("cloth")
    mesh.from_pydata(turned(piece.at), [], [list(map(int, q)) for q in piece.quads])
    cloth = bpy.data.objects.new("cloth", mesh)
    scene.collection.objects.link(cloth)
    group = cloth.vertex_groups.new(name="pin")
    for index, hold in enumerate(pinned):
        if hold > 0:
            group.add([index], float(hold), "REPLACE")
    made = cloth.modifiers.new("cloth", "CLOTH")
    want = made.settings
    want.quality = 8
    want.mass = stuff.get("mass", 0.25)
    want.tension_stiffness = want.compression_stiffness = stuff.get("stiff", 18)
    want.shear_stiffness = stuff.get("shear", 6)
    want.bending_stiffness = stuff.get("bend", 0.6)
    want.air_damping = 2
    want.vertex_group_mass = "pin"
    want.pin_stiffness = 1
    want.shrink_min = -stuff.get("loose", 0.05)
    made.collision_settings.use_collision = True
    made.collision_settings.distance_min = 0.003
    made.collision_settings.use_self_collision = True
    made.collision_settings.self_distance_min = 0.003
    made.collision_settings.collision_quality = 3
    made.point_cache.frame_start = 1
    made.point_cache.frame_end = frames
    scene.frame_start, scene.frame_end = 1, frames
    for frame in range(1, frames + 1):
        scene.frame_set(frame)
    seen = cloth.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    flat = np.zeros(len(seen.vertices) * 3)
    seen.vertices.foreach_get("co", flat)
    at = flat.reshape(-1, 3)
    return np.stack([at[:, 0], at[:, 2], -at[:, 1]], -1)
