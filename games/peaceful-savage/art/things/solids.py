"""Solids modelled in Blender (as a module): each made whole, its edges rolled over so they catch the light, and put into the few small
numbers the game reads."""

import base64
import math

import bmesh
import numpy as np
from mathutils import Matrix, Vector

SMOOTH = math.radians(38)


def text(array):
    return base64.b64encode(np.ascontiguousarray(array).tobytes()).decode()


def linear(colour):
    c = np.array([int(colour[k : k + 2], 16) for k in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


class Thing:
    """Something made of several stuffs: every solid added goes into the part named for what it is made of."""

    def __init__(self):
        self.parts = {}

    def add(self, stuff, bm, colour="#ffffff", place=None, uv=None):
        """`uv` says where on its picture each corner is, from its place before it was put where it belongs. A colour can be worked out for
        each face."""
        bm.normal_update()
        rows, tones = [], []
        for face in bm.faces:
            corners = []
            for loop in face.loops:
                n = Vector()
                for near in loop.vert.link_faces:
                    if near.normal.angle(face.normal, 0) < SMOOTH:
                        n += near.normal * near.calc_area()
                n = n.normalized() if n.length > 1e-12 else face.normal
                at = loop.vert.co
                corners.append((at.copy(), n.copy(), uv(at, face.normal) if uv else (0, 0)))
            tone = linear(colour(face) if callable(colour) else colour)
            for k in range(1, len(corners) - 1):
                rows.append((corners[0], corners[k], corners[k + 1]))
                tones.append(tone)
        if place is not None:
            turn = place.to_3x3().inverted().transposed()
            rows = [[(place @ a, (turn @ n).normalized(), t) for a, n, t in row] for row in rows]
        self.parts.setdefault(stuff, []).extend(zip(rows, tones))
        bm.free()
        return self

    def packed(self):
        out = []
        for name, rows in self.parts.items():
            flat = np.array([[*a, *n, *t, *np.sqrt(tone)] for row, tone in rows for a, n, t in row])
            keys = np.round(flat * [2e5, 2e5, 2e5, 60, 60, 60, 4096, 4096, 255, 255, 255]).astype(np.int64)
            _, first, back = np.unique(keys, axis=0, return_index=True, return_inverse=True)
            v = flat[first]
            assert len(v) < 65536
            low, high = v[:, :3].min(0) - 1e-5, v[:, :3].max(0) + 1e-5
            span = float((high - low).max())
            uv_low = v[:, 6:8].min(0)
            uv_span = float(max(1e-6, np.ptp(v[:, 6:8], axis=0).max()))
            out.append({
                "at": text(np.round((v[:, :3] - low) / span * 65535).astype("<u2")),
                "index": text(back.reshape(-1).astype("<u2")),
                "low": [round(float(x), 5) for x in low],
                "name": name,
                "span": round(span, 6),
                "to": text(np.round(np.clip(v[:, 3:6], -1, 1) * 127).astype(np.int8)),
                "tone": text(np.round(np.clip(v[:, 8:11], 0, 1) * 255).astype(np.uint8)),
                # Where nothing is laid on it there is nothing to say.
                "uv": "" if np.ptp(v[:, 6:8]) < 1e-9 else text(np.round((v[:, 6:8] - uv_low) / uv_span * 65535).astype("<u2")),
                "uvLow": [round(float(x), 5) for x in uv_low],
                "uvSpan": round(uv_span, 6),
            })
        return out

    def count(self):
        return sum(len(rows) for rows in self.parts.values())


def put(x=0, y=0, z=0, *, rx=0, ry=0, rz=0, s=1):
    turn = Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rx, 4, "X")
    return Matrix.Translation((x, y, z)) @ turn @ Matrix.Scale(s, 4)


def rolled(bm, wide, steps=2):
    """Rolls over every sharp edge."""
    sharp = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > math.radians(30)]
    bmesh.ops.bevel(bm, geom=sharp, offset=wide, segments=steps, profile=0.6, affect="EDGES", clamp_overlap=True)
    return bm


def slab(x, y, z, edge=0.002, steps=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(x, y, z), verts=bm.verts)
    return rolled(bm, edge, steps) if edge else bm


def lathe(outline, sides=28, arc=2 * math.pi):
    """An outline (out from the middle, up) taken round the upright; a point on the middle closes it."""
    bm = bmesh.new()
    whole = arc > 2 * math.pi - 1e-6
    rings = []
    for r, y in outline:
        if r < 1e-6:
            rings.append([bm.verts.new((0, y, 0))])
            continue
        count = sides if whole else sides + 1
        rings.append([bm.verts.new((math.sin(arc * k / sides) * r, y, math.cos(arc * k / sides) * r)) for k in range(count)])
    for low, high in zip(rings[:-1], rings[1:]):
        for k in range(sides):
            n = (k + 1) % sides if whole else k + 1
            quad = [low[k % len(low)], low[n % len(low)], high[n % len(high)], high[k % len(high)]]
            corners = list(dict.fromkeys(quad))
            if len(corners) > 2:
                bm.faces.new(corners)
    return bm


def wire(points, r, sides=8, closed=False):
    """A round bar or wire along some points."""
    p = [Vector(q) for q in points]
    bm = bmesh.new()
    count = len(p)
    up = Vector((0.13, 1, 0.21)).normalized()
    rings = []
    for k in range(count):
        a, b = p[(k - 1) % count if closed else max(0, k - 1)], p[(k + 1) % count if closed else min(count - 1, k + 1)]
        way = (b - a).normalized()
        side = way.cross(up)
        side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
        up = side.cross(way).normalized()
        size = r(k / max(1, count - 1)) if callable(r) else r
        rings.append([bm.verts.new(p[k] + (side * math.cos(t) + up * math.sin(t)) * size) for t in (2 * math.pi * s / sides for s in range(sides))])
    for k in range(count if closed else count - 1):
        low, high = rings[k], rings[(k + 1) % count]
        for s in range(sides):
            bm.faces.new([low[s], low[(s + 1) % sides], high[(s + 1) % sides], high[s]])
    if not closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def plate(outline, thick, edge=0.0015, steps=2):
    """A flat shape (points in x and y) with some thickness."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, -thick / 2)) for x, y in outline])
    made = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, 0, thick), verts=[v for v in made["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return rolled(bm, edge, steps) if edge else bm


def orb(r, u=20, v=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=bm.verts)
    return bm


def round_about(count, far, y=0, start=0):
    for k in range(count):
        a = start + 2 * math.pi * k / count
        yield k, a, math.sin(a) * far, y, math.cos(a) * far


def gear(teeth, r, deep):
    out = []
    for k in range(teeth):
        a = 2 * math.pi * k / teeth
        w = 2 * math.pi / teeth
        for off, far in ((0.05, r - deep), (0.2, r), (0.5, r), (0.65, r - deep)):
            out.append((math.cos(a + off * w) * far, math.sin(a + off * w) * far))
    return out
