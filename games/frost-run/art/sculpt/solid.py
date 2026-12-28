"""A creature as one solid, worked out from round shapes that melt into one another. One list says everything about it: each shape has its
colour and the bone it hangs on, so the skin, the paint and the rig all come from the same place and can never disagree.

Metres; y is up, a creature faces +z and its left is +x."""
import math

import numpy as np


def colour(text):
    """A hex colour as linear light."""
    value = np.array([int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(value > 0.04045, ((value + 0.055) / 1.055) ** 2.4, value / 12.92)


def turned(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = (f(math.radians(a)) for a in (x, y, z) for f in (math.cos, math.sin))
    rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return ry @ rx @ rz


def curve(points, steps):
    """A smooth way through some points."""
    p = np.array(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for t in np.linspace(0, 1, steps, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array([*out, p[-2]])


class Solid:
    def __init__(self):
        self.shapes = []

    def _add(self, **shape):
        self.shapes.append(shape)

    def egg(self, at, radii, paint, bone, melt=0.03, rot=(0, 0, 0), both=False, cut=False, glow=0.0):
        """A ball or an egg. `both` makes its mirror image too, on the bone's other side; `cut` takes it away instead."""
        for side in ((1, -1) if both else (1,)):
            x, y, z = rot
            self._add(kind="egg", at=np.array([at[0] * side, at[1], at[2]], float), r=np.broadcast_to(np.array(radii, float), 3),
                      m=turned(x, y * side, z * side), paint=paint, bone=sided(bone, side), melt=melt, cut=cut, glow=glow)

    def cone(self, a, b, ra, rb, paint, bone, melt=0.02, both=False, cut=False, glow=0.0):
        """A rounded cone from `a` to `b`."""
        for side in ((1, -1) if both else (1,)):
            s = np.array([side, 1, 1])
            self._add(kind="cone", a=np.array(a, float) * s, b=np.array(b, float) * s, ra=ra, rb=rb, paint=paint, bone=sided(bone, side),
                      melt=melt, cut=cut, glow=glow)

    def chain(self, points, radii, paint, bones, melt=0.015, both=False, steps=5, glow=0.0):
        """A tail, a horn, an arm: cones along a curve. `bones` are shared out along it."""
        way = curve(points, steps)
        widths = np.interp(np.linspace(0, 1, len(way)), np.linspace(0, 1, len(radii)), radii)
        bones = [bones] if isinstance(bones, str) else bones
        for k in range(len(way) - 1):
            bone = bones[min(len(bones) - 1, int(k / (len(way) - 1) * len(bones)))]
            tint = paint(k / (len(way) - 1)) if callable(paint) else paint
            self.cone(way[k], way[k + 1], widths[k], widths[k + 1], tint, bone, melt, both, glow=glow)

    def distances(self, p):
        """How far each point is from each shape (points by shapes)."""
        out = np.empty((len(self.shapes), len(p)), np.float32)
        for k, s in enumerate(self.shapes):
            if s["kind"] == "egg":
                q = (p - s["at"]) @ s["m"]
                k0 = np.linalg.norm(q / s["r"], axis=1)
                k1 = np.linalg.norm(q / s["r"] ** 2, axis=1)
                out[k] = np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -s["r"].min())
            else:
                ab = s["b"] - s["a"]
                t = np.clip((p - s["a"]) @ ab / max(1e-12, ab @ ab), 0, 1)
                out[k] = np.linalg.norm(p - s["a"] - t[:, None] * ab, axis=1) - (s["ra"] + (s["rb"] - s["ra"]) * t)
        return out

    def skin(self, p):
        """How far each point is from the whole."""
        far = np.full(len(p), 9.0, np.float32)
        for d, s in zip(self.distances(p), self.shapes):
            k = s["melt"]
            if s["cut"]:
                h = np.clip(0.5 - 0.5 * (d + far) / k, 0, 1)
                far = far + (-d - far) * h + k * h * (1 - h)
            else:
                h = np.clip(0.5 + 0.5 * (d - far) / k, 0, 1)
                far = d + (far - d) * h - k * h * (1 - h)
        return far

    def shares(self, p, soft):
        """How much of each point belongs to each shape: all of it where one is plainly nearest, shared where two meet."""
        d = self.distances(p)
        for k, s in enumerate(self.shapes):
            if s["cut"]:
                d[k] = np.where(np.abs(d[k]) < 0.006, -0.02, 9)
        w = np.exp(-(d - d.min(0)) / soft)
        return w / w.sum(0)


def sided(bone, side):
    return bone.replace(".L", ".R") if side < 0 else bone
