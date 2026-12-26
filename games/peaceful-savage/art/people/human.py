"""The MakeHuman base (CC0, from the mpfb2 repository's data folder), shaped into one of the family.

Every body starts as the same mesh and is moved by published targets (age, build, features). Units come out in metres, feet on the floor,
facing +z with the person's left at +x, as the game's skeleton does.
"""

import gzip
import json
import os

import numpy as np

DATA = os.environ["MPFB_DATA"]


class Base:
    def __init__(self):
        verts, uvs = [], []
        self.faces, self.face_uvs, self.groups = [], [], {}
        group = "none"
        for line in open(f"{DATA}/3dobjs/base.obj"):
            part = line.split()
            if not part:
                continue
            if part[0] == "v":
                verts.append([float(x) for x in part[1:4]])
            elif part[0] == "vt":
                uvs.append([float(x) for x in part[1:3]])
            elif part[0] == "g":
                group = part[1]
            elif part[0] == "f":
                corners = [c.split("/") for c in part[1:]]
                self.groups.setdefault(group, []).append(len(self.faces))
                self.faces.append([int(c[0]) - 1 for c in corners])
                self.face_uvs.append([int(c[1]) - 1 for c in corners])
        self.verts = np.array(verts)
        self.uvs = np.array(uvs)
        ranges = json.load(open(f"{DATA}/mesh_metadata/basemesh_vertex_groups.json"))
        self.ranges = ranges
        rig = json.load(open(f"{DATA}/rigs/standard/weights.default.json"))["weights"]
        self.bones = list(rig)
        self.weights = np.zeros((len(verts), len(rig)))
        for index, name in enumerate(self.bones):
            for vertex, weight in rig[name]:
                self.weights[vertex, index] = weight

    def of(self, group):
        """The vertices of a named group."""
        return np.concatenate([np.arange(a, b + 1) for a, b in self.ranges[group]])


_targets = {}


def target(path):
    """A published target: which vertices it moves, and how far."""
    if path not in _targets:
        rows = []
        with gzip.open(f"{DATA}/targets/{path}.target.gz", "rt") as source:
            for line in source:
                if line.startswith("#") or not line.strip():
                    continue
                part = line.split()
                rows.append([float(x) for x in part[:4]])
        rows = np.array(rows) if rows else np.zeros((0, 4))
        _targets[path] = (rows[:, 0].astype(int), rows[:, 1:4])
    return _targets[path]


def mix(*pairs):
    return [(name, share) for name, share in pairs if share > 0]


def macro(person):
    """The targets that set age, sex, build and height, with their shares."""
    sex = person["sex"]
    ages = mix(*person["age"].items())
    muscles = mix(*person["muscle"].items())
    weights = mix(*person["weight"].items())
    out = []
    for age, a in ages:
        for race, r in person["race"].items():
            out.append((f"macrodetails/{race}-{sex}-{age}", a * r))
        for muscle, m in muscles:
            for weight, w in weights:
                name = f"{age}-{muscle}muscle-{weight}weight"
                out.append((f"macrodetails/universal-{sex}-{name}", a * m * w))
                ideal = person.get("ideal", 0)
                if ideal > 0:
                    out.append((f"macrodetails/proportions/{sex}-{name}-idealproportions", a * m * w * ideal))
    return out


def shape(base, person):
    """The person's vertices, in metres."""
    verts = base.verts.copy()
    for path, share in macro(person) + list(person["features"].items()):
        both = [path]
        if "*" in path:
            both = [path.replace("*", "l"), path.replace("*", "r")]
        for one in both:
            if not os.path.exists(f"{DATA}/targets/{one}.target.gz"):
                raise FileNotFoundError(one)
            index, move = target(one)
            verts[index] += move * share
    # A storybook head: a little larger than life, about the joint of the neck, eased down the neck so no seam or lump shows.
    big = person.get("head", 1)
    neck = verts[base.of("joint-neck")].mean(0)
    skull = verts[base.of("joint-head")].mean(0)
    chin = skull[1]
    share = np.clip((verts[:, 1] - neck[1]) / (chin - neck[1] + 0.25), 0, 1)
    share = share * share * (3 - 2 * share)
    wide = np.linalg.norm(verts[:, [0, 2]] - skull[[0, 2]], axis=1)
    share *= wide < 2.2
    centre = np.array([0, neck[1], skull[2]])
    verts += (verts - centre) * (share * (big - 1))[:, None]
    ground = verts[base.of("joint-ground")].mean(0)[1]
    top = verts[: base.ranges["body"][0][1] + 1, 1].max()
    scale = person["height"] / (top - ground)
    verts = (verts - [0, ground, 0]) * scale
    # A waist drawn in, easing out again over the ribs above it and the hips below.
    H = person["height"]
    drawn = np.exp(-(((verts[:, 1] / H - 0.618) / 0.036) ** 2)) * (np.abs(verts[:, 0]) < 0.12 * H)
    verts[:, 0] *= 1 - person.get("waist", 0) * drawn
    return verts, scale


def joint(base, verts, name):
    return verts[base.of(f"joint-{name}")].mean(0)


def expression(base, person, scale, parts):
    """How far a look of the face moves each vertex (metres), from the published expression units of each of their peoples. A unit named
    `…@left` or `…@right` moves that side of the face alone, eased across the middle."""
    move = np.zeros_like(base.verts)
    across = base.verts[:, 0]
    for name, share in parts.items():
        name, _, side = name.partition("@")
        for one in [name] if "*" not in name else [name.replace("*", "left"), name.replace("*", "right")]:
            for race, part in person["race"].items():
                index, far = target(f"expression/units/{race}/{one}")
                far = far * share * part
                if side:
                    t = np.clip((across[index] * (1 if side == "left" else -1) + 0.1) / 0.24, 0, 1)
                    far = far * (t * t * (3 - 2 * t))[:, None]
                move[index] += far
    return move * scale * person.get("head", 1)
