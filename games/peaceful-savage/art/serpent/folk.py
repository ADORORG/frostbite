"""The people the great snake is made of: grown men and women of the bloodline, asleep in their sorrow, wrapped in cloth. Each is the same
CC0 base the family is shaped from (`art/people`), given a build, a face that has been crying, a way of lying, and a wrap; and is then a
single skin of triangles, fine at the face and hands and coarse where the cloth hides them."""

import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../people"))

from human import Base, expression, shape  # noqa: E402
from skeleton import Skeleton  # noqa: E402

GRIEF = {
    "eye-*-closure": 1.0,
    "eyebrows-*-inner-up": 0.9,
    "eyebrows-*-down": 0.25,
    "mouth-depression": 0.55,
    "mouth-depression-retraction": 0.35,
    "mouth-compression": 0.2,
}
FACE = {
    "cheek/*-cheek-bones-incr": 0.6, "eyes/*-eye-scale-incr": 0.5, "head/head-oval": 0.3,
    "mouth/mouth-lowerlip-volume-incr": 0.5, "mouth/mouth-scale-horiz-incr": 0.3, "mouth/mouth-upperlip-volume-incr": 0.4,
}


def person(sex, old, height, head=1.12, **features):
    return {
        "age": {"young": 1 - old, "old": old}, "features": {**FACE, **features}, "head": head, "height": height, "ideal": 0.4,
        "muscle": {"average": 0.8, "min": 0.2}, "race": {"african": 1}, "sex": sex, "weight": {"average": 0.7, "min": 0.3},
    }


PEOPLE = {
    "elder": person("male", 0.85, 1.62), "mother": person("female", 0.25, 1.58), "brother": person("male", 0.1, 1.7),
    "grandmother": person("female", 0.9, 1.5),
}

# How each lies: the turn of each joint in degrees about its own across, up and ahead, and which way of the body is up.
both = lambda name, *turn: {f"{name}L": turn, f"{name}R": (turn[0], -turn[1], -turn[2])}
LYING = {
    # Curled on one side, hands under the cheek.
    "curled": ({
        "spine": (18, 0, 0), "spine2": (18, 0, 0), "chest": (14, 0, 0), "neck": (8, 16, 0), "head": (4, 24, 6),
        "hipL": (-112, 0, 4), "hipR": (-92, 0, 0), "kneeL": (128, 0, 0), "kneeR": (112, 0, 0), "ankleL": (30, 0, 0), "ankleR": (34, 0, 0),
        "shoulderL": (-66, -30, 6), "shoulderR": (-78, 34, -4), "elbowL": (-128, 0, 0), "elbowR": (-134, 0, 0),
    }, (0.82, 0.1, 0.5)),
    # Sat with the knees drawn up, arms round them, the head gone down on its side.
    "folded": ({
        "spine": (20, 0, 0), "spine2": (22, 0, 0), "chest": (18, 0, 0), "neck": (10, 30, 8), "head": (0, 38, 16),
        **both("hip", -126, 0, 4), **both("knee", 132, 0, 0), **both("ankle", 6, 0, 0), **both("shoulder", -58, -48, 8), **both("elbow", -84, 0, 0),
    }, (0, 1, 0.02)),
    # Face down along it, cheek on folded arms.
    "prone": ({
        "spine": (4, 0, 6), "spine2": (2, 0, 8), "chest": (-8, 0, 4), "neck": (-12, 34, 0), "head": (-10, 42, 4),
        "hipL": (-52, 0, 12), "hipR": (-14, 0, 0), "kneeL": (84, 0, 0), "kneeR": (26, 0, 0), "ankleL": (44, 0, 0), "ankleR": (46, 0, 0),
        "shoulderL": (-142, -88, 24), "shoulderR": (-132, 84, -30), "elbowL": (-100, 0, 0), "elbowR": (-104, 0, 0),
    }, (0, 0.04, -1)),
    # On the knees, fallen forward, the face turned aside on the hands.
    "bowed": ({
        "spine": (28, 0, 0), "spine2": (24, 0, 0), "chest": (14, 0, 0), "neck": (-4, -32, 0), "head": (-14, -42, -8),
        **both("hip", -104, 0, 8), **both("knee", 144, 0, 0), **both("ankle", 48, 0, 0), **both("shoulder", -126, -62, 20), **both("elbow", -88, 0, 0),
    }, (0, 0.78, -0.45)),
}


def turned(x, y, z):
    """Raised about `x`, then let out to the side about `z`, with the limb first twisted about its own length `y`."""
    a, b, c = np.radians([x, y, z])
    X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return X @ Z @ Y


class Folk:
    base = None

    def __init__(self, who, lying, wrap):
        """`wrap` is which cloths they wear: any of head, waist, shawl."""
        Folk.base = Folk.base or Base()
        base = Folk.base
        look = PEOPLE[who]
        verts, scale = shape(base, look)
        bones = Skeleton(base, verts)
        verts = verts + expression(base, look, scale, GRIEF)
        turns, up = LYING[lying]
        moved = {}
        for name in bones.names:
            turn, at = bones.frames[name]
            way = turn @ turned(*turns.get(name, (0, 0, 0))) @ turn.T
            before, off = moved[bones.up[name]] if bones.up[name] else (np.eye(3), np.zeros(3))
            moved[name] = (before @ way, before @ (at - way @ at) + off)
        share = base.weights @ bones.share
        share /= np.maximum(share.sum(1), 1e-9)[:, None]
        placed = sum(share[:, k, None] * (verts @ moved[n][0].T + moved[n][1]) for k, n in enumerate(bones.names))
        body = np.array([base.faces[f] for f in base.groups["body"]])
        lids = [f for g in ("helper-l-eye", "helper-r-eye") for f in base.groups.get(g, [])]
        head = share[:, [bones.names.index("head"), bones.names.index("jaw")]].sum(1)
        self.quads = [np.concatenate([body, np.array([base.faces[f] for f in lids])]) if lids else body]
        used = np.unique(self.quads[0])
        back = np.full(len(placed), -1)
        back[used] = np.arange(len(used))
        self.at, self.quads = placed[used], back[self.quads[0]]
        self.head = head[used]
        self.kind = np.zeros(len(used))
        self.share = share[used]
        self.names = bones.names
        self.skull = verts[used]
        self.crown = verts[: base.ranges["body"][0][1] + 1, 1].max()
        self.bones, self.moved = bones, moved
        self.hands = share[:, [k for k, n in enumerate(bones.names) if n.startswith(("wrist", "thumb", "index", "middle", "ring", "pinky"))]].sum(1)[used]
        self.dress(wrap)
        self.lay(np.array(up, float))

    def of(self, *starts):
        return self.share[:, [k for k, n in enumerate(self.names) if n.startswith(starts)]].sum(1)

    def dress(self, wrap):
        """A robe from the neck to the shins: the body under it let out, closed over the hollows as cloth hangs over them, and gathered into
        folds that run down it. Then a wrap wound round the head, or hair cropped close."""
        limbs = self.of("elbow", "fore") + self.hands
        bare = np.clip(self.of("head", "jaw") * 1.5 + self.of("neck") * 0.75 + limbs * (0.9 if "sleeves" in wrap else 1.4) + self.of("ankle", "toes") * 1.5, 0, 1)
        self.robe = draped(self.at, self.quads, bare)
        # What the robe hides is not kept, but for a little of it at the neck, the sleeves and the hem.
        deep = bare < 0.12
        self.quads = self.quads[~deep[self.quads].all(1)]
        to = normals(self.at, self.quads)
        rest = self.skull
        ears = self.crown - 0.125
        skull = np.clip((rest[:, 1] - ears - 0.045 * np.clip(rest[:, 2] * 9, -1.2, 1)) / 0.022, 0, 1) * (self.head > 0.6)
        out = skull * 0.007
        if "head" in wrap:
            band = 0.5 + 0.5 * np.sin((rest[:, 1] + rest[:, 0] * 0.35) * 190)
            out = skull * (0.02 + 0.011 * band + 0.02 * np.clip((rest[:, 1] - self.crown + 0.06) * 14, 0, 1))
        self.kind = skull * (1 if "head" in wrap else 0.5)
        self.at = self.at + to * out[:, None]

    def lay(self, up):
        """Turned so `up` is away from the snake, long ways along +z, and brought to the middle."""
        up /= np.linalg.norm(up)
        flat = self.at - np.outer(self.at @ up, up)
        flat -= flat.mean(0)
        _, _, axes = np.linalg.svd(flat[::7], full_matrices=False)
        long = axes[0] - up * (axes[0] @ up)
        long /= np.linalg.norm(long)
        if long @ np.array([0, 1, 0.01]) < 0:
            long = -long
        side = np.cross(up, long)
        axes = np.stack([side, up, long], 1)
        self.at = self.at @ axes
        cloth, self.robe_quads = self.robe
        self.robe = cloth @ axes
        low, high = self.robe.min(0), self.robe.max(0)
        middle = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2]
        self.at -= middle
        self.robe -= middle


def normals(at, quads):
    a, b, c, d = (at[quads[:, k]] for k in range(4))
    n = np.cross(c - a, d - b)
    out = np.zeros_like(at)
    for k in range(4):
        np.add.at(out, quads[:, k], n)
    return out / np.maximum(np.linalg.norm(out, axis=1), 1e-12)[:, None]


def draped(at, quads, bare):
    """Cloth over a body: the whole of it let out and made one closed skin (so it hangs across what is hollow), eased, folded, and cut away
    from what is bare."""
    import bpy
    from scipy.spatial import cKDTree

    out = at + normals(at, quads) * (0.05 * (1 - bare))[:, None]
    mesh = bpy.data.meshes.new("robe")
    mesh.from_pydata(out.tolist(), [], quads.tolist())
    mesh.validate()
    thing = bpy.data.objects.new("robe", mesh)
    bpy.context.scene.collection.objects.link(thing)
    made = thing.modifiers.new("skin", "REMESH")
    made.mode, made.voxel_size = "VOXEL", 0.02
    done = thing.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    points = np.array([v.co[:] for v in done.vertices])
    faces = np.array([[*p.vertices] if len(p.vertices) == 4 else [*p.vertices, p.vertices[-1]] for p in done.polygons])
    bpy.data.objects.remove(thing)
    for _ in range(10):
        points = eased(points, faces)
    to = normals(points, faces)
    used = np.unique(quads)
    worn = bare[used][cKDTree(at[used]).query(points, 3)[1]].mean(1)
    # Over hands, feet and face it lies just under the skin, so there is no edge to it, only cloth and then skin.
    down = np.sin(points[:, 0] * 42 + points[:, 1] * 9 + 2.2 * np.sin(points[:, 1] * 6 + points[:, 2] * 7))
    return points + to * (np.abs(down) * 0.026 * (1 - worn) - 0.014 - 0.012 * worn)[:, None], faces


def eased(at, quads):
    total, count = np.zeros_like(at), np.zeros(len(at))
    for k in range(4):
        n = quads[:, (k + 1) % 4]
        np.add.at(total, quads[:, k], at[n])
        np.add.at(count, quads[:, k], 1)
    return at * 0.4 + total / np.maximum(count, 1)[:, None] * 0.6
