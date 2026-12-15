"""The aurora: curtains hung far off behind the peaks."""
import math

import bpy  # noqa: F401
import bmesh

import lib_mesh
from arena_shapes import mix


# Each curtain of the aurora: the way it lies from the middle (radians, from east through north), how far off, how wide an arc,
# the height of its foot and how tall it is, and a number that folds it differently from the others.
AURORA = (
    (math.pi / 2, 58.0, 2.1, 2.5, 24.0, 0.0),
    (math.pi / 2 + 0.25, 72.0, 1.7, 9.0, 26.0, 1.3),
    (math.pi + 0.35, 62.0, 1.2, 3.0, 20.0, 2.1),
    (-0.35, 62.0, 1.2, 3.5, 21.0, 3.4),
)


def curtain(name, mat, bearing, far, span, foot, tall, phase):
    """One curtain of the aurora: a tall thin sheet along an arc, folded like hanging cloth. Its colour is painted corner by corner,
    green at the foot and violet above, and goes to black at its foot, its top and both ends. The game adds its light to the sky
    (and draws no other light on it), so black is clear and the curtain has no edge."""
    cols, rows = 40, (0.0, 0.08, 0.28, 0.6, 1.0)
    bm = bmesh.new()
    where = []
    for k in range(cols):
        u = k / (cols - 1)
        a = bearing - span / 2 + span * u
        d = far + 2.2 * math.sin(u * 13 + phase) + 0.9 * math.sin(u * 29 + phase * 2)
        low = foot + 1.5 * math.sin(u * 5 + phase)
        height = tall * (0.72 + 0.28 * math.sin(u * 8 + phase * 3))
        for v in rows:
            bm.verts.new((math.cos(a) * d, math.sin(a) * d, low + height * v))
            where.append((u, v))
    bm.verts.ensure_lookup_table()
    for k in range(cols - 1):
        for r in range(len(rows) - 1):
            i = k * len(rows) + r
            bm.faces.new((bm.verts[i], bm.verts[i + len(rows)], bm.verts[i + len(rows) + 1], bm.verts[i + 1]))
    obj = lib_mesh.mesh_object(name, bm, mat)
    me = obj.data
    attr = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    me.color_attributes.active_color = attr
    for loop in me.loops:
        u, v = where[loop.vertex_index]
        glow = min(1.0, v / rows[1]) * (1.0 - v) ** 1.6 * math.sin(math.pi * u) ** 0.6
        tint = mix((0.12, 1.0, 0.55), (0.62, 0.3, 1.0), v ** 0.75)
        attr.data[loop.index].color = (*(c * glow for c in tint), 1.0)
    return obj
