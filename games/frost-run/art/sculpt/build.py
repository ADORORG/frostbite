"""Turns each creature of `cast.py` into the light, painted, rigged shape the game loads (`python3 build.py out.json [name ...]`)."""
import base64
import json
import sys
import time

import bpy
import numpy as np
from cast import cast
from skimage import measure
from solid import colour


def mesh_of(solid, size):
    """The solid's skin as triangles, worked out block by block only where the skin can be."""
    low, high = np.full(3, 9.0), np.full(3, -9.0)
    for s in solid.shapes:
        if s["cut"]:
            continue
        for p, r in ([(s["at"], s["r"].max())] if s["kind"] == "egg" else [(s["a"], s["ra"]), (s["b"], s["rb"])]):
            low, high = np.minimum(low, p - r), np.maximum(high, p + r)
    low, high = low - 4 * size, high + 4 * size
    count = np.ceil((high - low) / size).astype(int)
    field = np.empty(count, np.float32)
    y, z = np.meshgrid(np.arange(count[1]) * size + low[1], np.arange(count[2]) * size + low[2], indexing="ij")
    for i in range(count[0]):
        p = np.stack([np.full(y.size, i * size + low[0]), y.ravel(), z.ravel()], 1).astype(np.float32)
        field[i] = solid.skin(p).reshape(y.shape)
    points, faces, _, _ = measure.marching_cubes(field, 0.0)
    return points * size + low, faces


def lighten(points, faces, triangles, head):
    """Blender's own decimation, which keeps more where `head` says the eye goes."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new("m")
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    thing = bpy.data.objects.new("m", mesh)
    bpy.context.scene.collection.objects.link(thing)
    bpy.context.view_layer.objects.active = thing
    thing.select_set(True)
    group = thing.vertex_groups.new(name="keep")
    level = np.round(head * 10).astype(int)
    for k in range(11):
        at = np.where(level == k)[0]
        if len(at):
            group.add(at.tolist(), k / 10, "REPLACE")
    cut = thing.modifiers.new("d", "DECIMATE")
    cut.ratio = triangles / len(faces)
    cut.vertex_group, cut.invert_vertex_group, cut.vertex_group_factor = "keep", True, 0.7
    bpy.ops.object.modifier_apply(modifier="d")
    mesh = thing.data
    mesh.calc_loop_triangles()
    out = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", out)
    tri = np.empty(len(mesh.loop_triangles) * 3, int)
    mesh.loop_triangles.foreach_get("vertices", tri)
    return out.reshape(-1, 3), tri.reshape(-1, 3)


def slope(solid, p):
    e = 0.004
    n = np.stack([solid.skin(p + e * np.eye(3)[k]) - solid.skin(p - e * np.eye(3)[k]) for k in range(3)], 1)
    return n / np.maximum(1e-6, np.linalg.norm(n, axis=1, keepdims=True))


def packed(name, creature):
    began = time.time()
    solid, big = creature.solid, name == "whale"
    size = 0.045 if big else 0.0085
    points, faces = mesh_of(solid, size)
    bones = list(creature.bones)
    d = solid.shares(points, 0.02)
    face = {"head", "jaw", "beard", "ear.L", "ear.R"}
    head = sum(d[k] for k, s in enumerate(solid.shapes) if s["bone"] in face) if name not in ("penguin", "whale") else np.full(len(points), 0.5)
    front = np.clip(points[:, 2] * 4 + 0.4, 0.2, 1)
    # More is kept at the face, and wherever two colours meet, so that an edge of paint stays an edge.
    near = solid.shares(points, 0.0035)
    tints = sum(near[k][:, None] * colour(s["paint"]) for k, s in enumerate(solid.shapes))
    edge = np.zeros(len(points))
    for k in range(3):
        a, b = faces[:, k], faces[:, (k + 1) % 3]
        np.maximum.at(edge, a, np.abs(tints[a] - tints[b]).sum(1))
    edge = np.clip(edge * 6, 0, 1)
    points, faces = lighten(points, faces, creature.triangles, np.clip(0.1 + 0.35 * head * front + 0.3 * edge, 0, 0.6))
    normal = slope(solid, points)
    # Which way round Blender left the triangles.
    a, b, c = (points[faces[:, k]] for k in range(3))
    if (np.cross(b - a, c - a) * normal[faces[:, 0]]).sum() < 0:
        faces = faces[:, ::-1]
    # Paint: each shape's colour, darker in the hollows, a cool shade from below.
    share = solid.shares(points, 0.10 if big else 0.0035)
    paint = sum(share[k][:, None] * colour(s["paint"]) for k, s in enumerate(solid.shapes))
    glow = sum(share[k] * s["glow"] for k, s in enumerate(solid.shapes))
    scale = 6 if big else 1
    open_ = np.ones(len(points))
    for step in (0.02, 0.045, 0.09):
        step *= scale
        open_ -= 0.42 * np.clip(1 - solid.skin((points + normal * step).astype(np.float32)) / step, 0, 1)
    open_ = np.clip(open_, 0.25, 1)
    under = np.clip(-normal[:, 1], 0, 1) * 0.22
    paint = paint * (open_ ** 1.1 * (1 - under))[:, None] + colour("#1c3f86") * ((1 - open_) * 0.10)[:, None]
    # Bones: the two that have most of each point.
    soft = solid.shares(points, 0.18 if big else 0.028)
    hold = np.zeros((len(bones), len(points)))
    for k, s in enumerate(solid.shapes):
        hold[bones.index(s["bone"])] += soft[k]
    if len(bones) == 1:
        hold = np.vstack([hold, 0 * hold])
    order = np.argsort(-hold, axis=0)[:2]
    weight = np.take_along_axis(hold, order, 0)
    first = weight[0] / weight.sum(0)
    # Points in the order the triangles use them, so the numbers squeeze small.
    seen, index = np.unique(faces.ravel(), return_index=True)
    rank = np.empty(len(points), int)
    kept = seen[np.argsort(index)]
    rank[kept] = np.arange(len(kept))
    faces = rank[faces]
    low, high = points[kept].min(0), points[kept].max(0)
    b64 = lambda values: base64.b64encode(values.tobytes()).decode()
    gamma = np.where(paint > 0.0031308, 1.055 * np.maximum(paint, 1e-9) ** (1 / 2.4) - 0.055, paint * 12.92)
    # The surface is kept as how far each number is from the one before it, which squeezes far better.
    whole = np.round((points[kept] - low) / (high - low) * 4095).astype(np.int16)
    steps = np.diff(whole, axis=0, prepend=np.zeros((1, 3), np.int16)).astype(np.int16)
    line = np.diff(faces.ravel(), prepend=0).astype(np.int16)
    out = {
        "bones": [{"at": np.round(at, 4).tolist(), "name": n, "parent": bones.index(p) if p else -1} for n, (p, at) in creature.bones.items()],
        "colours": b64(np.round(np.clip(np.concatenate([gamma[kept], glow[kept, None]], 1), 0, 1) * 255).astype(np.uint8).T.copy()),
        "eyes": [{"at": list(at), "dark": dark, "out": out_, "size": wide, "white": white} for at, wide, out_, white, dark in creature.eyes],
        "faces": b64(line), "from": np.round(low, 4).tolist(), "points": b64(steps.T.copy()),
        "to": np.round(high, 4).tolist(),
        "weights": b64(np.stack([order[0][kept], order[1][kept], np.round(first[kept] * 255)]).astype(np.uint8)),
    }
    print(f"{name}: {len(faces)} triangles, {len(kept)} points, {len(json.dumps(out)) // 1024} KB, {time.time() - began:.0f} s", flush=True)
    return out


if __name__ == "__main__":
    path, *names = sys.argv[1:]
    try:
        with open(path, encoding="utf8") as file:
            done = json.load(file)
    except FileNotFoundError:
        done = {}
    for name in names or cast:
        done[name] = packed(name, cast[name]())
    with open(path, "w", encoding="utf8") as file:
        json.dump(dict(sorted(done.items())), file, separators=(",", ":"))
