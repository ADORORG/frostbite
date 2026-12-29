"""The family's deck, as somebody would buy it: a stiff printed box whose lid is hinged at the back, a gilt collar inside it for the lid to
shut on, cards a little bowed with gilt edges, the pile they are drawn from, a stand to prop one up in, and what it is all laid out on: an oval
table on a twist of mahogany, and a velvet runner that was let fall over it in Blender's cloth simulation. Its front is +z."""

import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

from solids import Thing, lathe, orb, plate, put, slab, wire

GOLD = "#e2ae4c"
# A card, and the box: how wide, how high, how deep, and how thick its walls are.
CARD, TALL, THIN = 0.12, 0.17, 0.0012
W, H, D, WALL = 0.134, 0.186, 0.076, 0.0042
# Where the lid parts from the box, at the front and at the back.
FRONT, BACK = 0.112, 0.15
# The table: how high, and how far out along the wall and into the room.
TABLE, LONG, DEEP = 0.8, 0.47, 0.285


def parting(z):
    return BACK + (FRONT - BACK) * (z / D + 0.5)


def wrapped(at, n):
    """Where on the box's printed sheet a place is. The sheet goes round it: front, right side, back, left side, with the top over the front and
    the bottom over the back."""
    x, y, z = at
    wide, high = 2 * W + 2 * D, H + D
    if abs(n.y) > max(abs(n.x), abs(n.z)):
        u, v = (x + W / 2, H + D / 2 - z) if n.y > 0 else (W + D + W / 2 - x, H + D / 2 + z)
    elif abs(n.z) >= abs(n.x):
        u, v = (x + W / 2, y) if n.z > 0 else (W + D + W / 2 - x, y)
    else:
        u, v = (W + D / 2 - z, y) if n.x > 0 else (2 * W + D + D / 2 + z, y)
    return u / wide, v / high


def cup(low, high, *, shut, inside=0.0):
    """Four walls between two heights (each told how far forward it is), shut at the bottom or at the top: the outside of it, or the inside."""
    bm = bmesh.new()
    corners = [(-1, 1), (1, 1), (1, -1), (-1, -1)]
    ring = lambda y, off: [bm.verts.new((x * (W / 2 - off), y(z * D / 2), z * (D / 2 - off))) for x, z in corners]
    off = inside
    a, b = ring(low, off), ring(high, off)
    for k in range(4):
        n = (k + 1) % 4
        bm.faces.new([a[k], a[n], b[n], b[k]])
    bm.faces.new((a if shut == "low" else b)[:: -1 if shut == "low" else 1])
    if not inside:
        # Its rim, as thick as the board is.
        edge, line = (high, b) if shut == "low" else (low, a)
        inner = ring(edge, WALL)
        for k in range(4):
            n = (k + 1) % 4
            bm.faces.new([line[k], line[n], inner[n], inner[k]][:: 1 if shut == "low" else -1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if inside:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    sharp = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > 0.5]
    bmesh.ops.bevel(bm, geom=sharp, offset=0.0016, segments=2, profile=0.6, affect="EDGES", clamp_overlap=True)
    return bm


def notched(wide, low, high, cut):
    """A panel with a half moon cut out of its top, for a thumb."""
    line = [(-wide / 2, low), (wide / 2, low), (wide / 2, high)]
    line += [(math.cos(a) * cut, high - math.sin(a) * cut * 0.92) for a in (math.pi * k / 14 for k in range(15))]
    return line + [(-wide / 2, high)]


def deckbox():
    t = Thing()
    t.add("print", cup(lambda z: 0, parting, shut="low"), uv=wrapped)
    t.add("velvet", cup(lambda z: WALL, parting, shut="low", inside=WALL), "#4b1f86")
    # The collar: gilt card that stands up out of the box, for the lid to shut on.
    w, d, up = W - 2 * WALL - 0.0006, D - 2 * WALL - 0.0006, 0.027
    t.add("gilt", plate(notched(w, 0.01, FRONT + up, 0.021), 0.0014, 0.0004, 1), GOLD, put(0, 0, d / 2 - 0.0007))
    t.add("gilt", plate([(-w / 2, 0.01), (w / 2, 0.01), (w / 2, BACK + up * 0.7), (-w / 2, BACK + up * 0.7)], 0.0014, 0.0004, 1), GOLD, put(0, 0, -d / 2 + 0.0007))
    for s in (1, -1):
        side = [(-d / 2, 0.01), (d / 2, 0.01), (d / 2, BACK + up * 0.7), (-d / 2, FRONT + up)]
        t.add("gilt", plate(side, 0.0014, 0.0004, 1), GOLD, put(s * (w / 2 - 0.0007), 0, 0, ry=math.pi / 2))
    return t


def decklid():
    """The lid, its hinge where it was made to turn: the top edge of the box's back."""
    t = Thing()
    hinge = put(0, -BACK, D / 2)
    t.add("print", cup(parting, lambda z: H, shut="high"), place=hinge, uv=wrapped)
    t.add("velvet", cup(parting, lambda z: H - WALL, shut="high", inside=WALL), "#4b1f86", hinge)
    # A tongue of ribbon to lift it by.
    t.add("ribbon", plate([(-0.008, -0.016), (0, -0.011), (0.008, -0.016), (0.008, 0.012), (-0.008, 0.012)], 0.0012, 0.0003, 1), "#e2ae4c", hinge @ put(0, FRONT, D / 2 + 0.0008))
    return t


def outline(wide, high, r=0.009, steps=5):
    out = []
    for x, y, start in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
        for k in range(steps + 1):
            a = math.pi / 2 * (start + k / steps)
            out.append((x * (wide / 2 - r) + math.cos(a) * r, y * (high / 2 - r) + math.sin(a) * r))
    return out


def sheet(bow, thin=THIN, cuts=9):
    """One card, its face to +z: cut across so that it can bow, and bowed."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, thin / 2)) for x, y in outline(CARD, TALL)])
    made = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, 0, -thin), verts=[v for v in made["geom"] if isinstance(v, bmesh.types.BMVert)])
    for k in range(1, cuts):
        x = -CARD / 2 + CARD * k / cuts
        bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(x, 0, 0), plane_no=(1, 0, 0), dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for v in bm.verts:
        v.co.z += bow * (1 - (2 * v.co.x / CARD) ** 2) + bow * 0.35 * (1 - (2 * v.co.y / TALL) ** 2)
    return bm


def parted(t, bm, place=None, faces=("front", "back"), edge="gilt"):
    """A card put into a thing: its front, its back and its edge are each their own stuff."""
    sides = {name: bm.copy() for name in (*faces, edge)}
    bm.free()
    for name, one in sides.items():
        want = {"front": lambda n: n.z > 0.7, "back": lambda n: n.z < -0.7}.get(name, lambda n: (abs(n.z) <= 0.7) or None)
        one.normal_update()
        gone = [f for f in one.faces if not want(f.normal)]
        bmesh.ops.delete(one, geom=gone, context="FACES")
        turn = -1 if name == "back" else 1
        uv = None if name == edge else (lambda at, n, turn=turn: (0.5 + turn * at.x / CARD, 0.5 + at.y / TALL))
        t.add(name, one, GOLD if name == edge else "#ffffff", place, uv)
    return t


def card():
    return parted(Thing(), sheet(0.0042))


def stack(count, thick, up, seed, faces):
    """Cards squared up by hand, not by a machine: each a hair out of line with the last. The first faces the way they are looked at from."""
    t = Thing()
    dice = np.random.default_rng(seed)
    for k in range(count):
        x, y, turn = dice.uniform(-0.0011, 0.0011), dice.uniform(-0.0014, 0.0014), dice.uniform(-0.008, 0.008)
        place = up @ put(x, y, (count / 2 - k - 0.5) * thick, rz=turn)
        bm = plate(outline(CARD, TALL, steps=3), thick * 0.86, 0)
        shown = ("front" if k == 0 and "front" in faces else None, "back" if k == count - 1 and "back" in faces else None)
        shown = tuple(name for name in shown if name)
        parted(t, bm, place, shown)
    return t


def deckpack():
    """Those still in the box, standing."""
    return stack(24, 0.0026, put(0, TALL / 2, 0), 4, ("front", "back"))


def deckpile():
    """Those to draw from, lying face down."""
    return stack(17, 0.0026, put(0, 17 * 0.0026 / 2, 0, rx=math.pi / 2), 9, ("back",))


def cardstand():
    """A half moon of mahogany with a groove for a card to lean back in, and a brass pin at each end."""
    t = Thing()
    moon = [(math.cos(a) * 0.046, math.sin(a) * 0.026) for a in (math.pi * k / 20 for k in range(21))]
    flat = put(rx=math.pi / 2)
    t.add("wood", plate(moon, 0.014, 0.003, 3), "#ffffff", put(0, 0.007, 0.004) @ flat)
    t.add("wood", plate([(x, -y * 0.9) for x, y in moon[::-1]], 0.024, 0.003, 3), "#ffffff", put(0, 0.012, -0.0008) @ flat)
    for s in (1, -1):
        t.add("brass", lathe([(0, 0.0036), (0.0028, 0.003), (0.004, 0.0), (0, 0)], 14), GOLD, put(s * 0.03, 0.024, -0.009))
    return t


def decktable():
    t = Thing()
    round_ = Matrix.Diagonal((LONG / DEEP, 1, 1, 1))
    r = DEEP
    top = [(0, 0), (r - 0.012, 0), (r - 0.004, -0.003), (r, -0.011), (r - 0.003, -0.02), (r - 0.018, -0.027), (r - 0.06, -0.034), (0.1, -0.042), (0, -0.042)]
    t.add("top", lathe(top[::-1], 72), "#ffffff", put(0, TABLE, 0) @ round_)
    t.add("brass", lathe([(r - 0.027, -0.002), (r - 0.027, 0.0014), (r - 0.021, 0.0014), (r - 0.021, -0.002)], 72), GOLD, put(0, TABLE, 0) @ round_)
    # Four legs that sweep in to a waist and out again, all turning the same way as they go down.
    for k in range(4):
        line = []
        for q in range(25):
            s = q / 24
            far = 0.062 + 0.105 * abs(2 * s - 1) ** 2.1 + 0.03 * max(0, s - 0.8)
            a = math.pi / 4 + math.pi / 2 * k + 1.75 * (s - 0.5)
            line.append((math.sin(a) * far * 1.42, 0.765 - 0.747 * s, math.cos(a) * far))
        t.add("wood", wire(line, lambda s: 0.0175 + 0.011 * abs(2 * s - 1) ** 1.6, 14))
        x, _, z = line[-1]
        t.add("brass", lathe([(0, 0), (0.031, 0), (0.033, 0.004), (0.03, 0.013), (0.02, 0.019), (0, 0.021)], 22), GOLD, put(x, 0, z))
    band = lambda y, far, thick: wire([(math.sin(a) * far * 1.42, y, math.cos(a) * far) for a in (2 * math.pi * k / 44 for k in range(44))], thick, 8, True)
    t.add("brass", band(0.392, 0.083, 0.0052), GOLD)
    t.add("brass", band(0.375, 0.081, 0.0032), GOLD)
    return t


ACROSS, ALONG = 14, 62
WIDE, OVER = 0.31, 1.36


def fallen():
    """The runner, let fall over the table: where each corner of its squares came to rest."""
    for one in list(bpy.data.objects):
        bpy.data.objects.remove(one)
    scene = bpy.context.scene
    turned = lambda x, y, z: (x, -z, y)
    hard = bpy.data.meshes.new("table")
    shape = lathe([(0, 0), (DEEP - 0.006, 0), (DEEP, -0.008), (DEEP - 0.004, -0.02), (DEEP - 0.05, -0.034), (0, -0.036)][::-1], 64)
    for v in shape.verts:
        x, y, z = v.co
        v.co = turned(x * LONG / DEEP, y + TABLE, z)
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    shape.to_mesh(hard)
    shape.free()
    solid = bpy.data.objects.new("table", hard)
    scene.collection.objects.link(solid)
    solid.modifiers.new("collide", "COLLISION")
    solid.collision.thickness_outer = 0.003
    solid.collision.cloth_friction = 30
    at = [turned(OVER * (j / ALONG - 0.5), TABLE + 0.0065, WIDE * (i / ACROSS - 0.5)) for j in range(ALONG + 1) for i in range(ACROSS + 1)]
    of = lambda i, j: j * (ACROSS + 1) + i
    quads = [[of(i, j), of(i + 1, j), of(i + 1, j + 1), of(i, j + 1)] for j in range(ALONG) for i in range(ACROSS)]
    mesh = bpy.data.meshes.new("runner")
    mesh.from_pydata(at, [], quads)
    cloth = bpy.data.objects.new("runner", mesh)
    scene.collection.objects.link(cloth)
    pins = cloth.vertex_groups.new(name="pin")
    pins.add([of(i, j) for j in range(ALONG // 2 - 6, ALONG // 2 + 7) for i in range(3, ACROSS - 2)], 1.0, "REPLACE")
    made = cloth.modifiers.new("cloth", "CLOTH")
    want = made.settings
    want.quality, want.mass, want.air_damping = 10, 0.32, 3
    want.tension_stiffness = want.compression_stiffness = 22
    want.shear_stiffness, want.bending_stiffness, want.bending_damping = 8, 0.9, 1.2
    want.vertex_group_mass = "pin"
    hits = made.collision_settings
    hits.use_collision, hits.distance_min, hits.collision_quality = True, 0.003, 5
    hits.use_self_collision, hits.self_distance_min = True, 0.005
    last = 130
    made.point_cache.frame_start, made.point_cache.frame_end = 1, last
    scene.frame_start, scene.frame_end = 1, last
    for frame in range(1, last + 1):
        scene.frame_set(frame)
    seen = cloth.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    flat = np.zeros(len(seen.vertices) * 3)
    seen.vertices.foreach_get("co", flat)
    flat = flat.reshape(-1, 3)
    return np.stack([flat[:, 0], flat[:, 2], -flat[:, 1]], -1), of


def runner():
    at, of = fallen()
    t = Thing()
    bm = bmesh.new()
    verts = [bm.verts.new(p) for p in at]
    where = {tuple(np.round(p, 6)): (1 - i / ACROSS, j / ALONG) for j in range(ALONG + 1) for i in range(ACROSS + 1) for p in [np.array(verts[of(i, j)].co)]}
    for j in range(ALONG):
        for i in range(ACROSS):
            # Its upper side up.
            bm.faces.new([verts[of(i, j)], verts[of(i + 1, j)], verts[of(i + 1, j + 1)], verts[of(i, j + 1)]])
    bm.normal_update()
    if sum(f.normal.y for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    t.add("runner", bm, uv=lambda p, n: where[tuple(np.round(np.array(p), 6))])
    # A cord sewn round its edge, and a tassel at each corner.
    rim = [of(i, 0) for i in range(ACROSS + 1)] + [of(ACROSS, j) for j in range(1, ALONG + 1)] + [of(i, ALONG) for i in range(ACROSS - 1, -1, -1)] + [of(0, j) for j in range(ALONG - 1, 0, -1)]
    t.add("cord", wire([at[k] for k in rim], 0.0026, 6, True), GOLD)
    for i, j in ((0, 0), (ACROSS, 0), (0, ALONG), (ACROSS, ALONG)):
        x, y, z = at[of(i, j)]
        x += 0.004 if j else -0.004
        t.add("cord", orb(0.0072, 12, 8), GOLD, put(x, y - 0.006, z))
        t.add("cord", lathe([(0, -0.012), (0.0062, -0.0125), (0.0066, -0.0165), (0.0052, -0.018), (0, -0.018)][::-1], 12), "#b9812c", put(x, y, z))
        for k in range(9):
            a = 2 * math.pi * k / 9
            t.add("cord", wire([(x + math.sin(a) * 0.0036, y - 0.017, z + math.cos(a) * 0.0036), (x + math.sin(a) * 0.0068, y - 0.036, z + math.cos(a) * 0.0068), (x + math.sin(a + 0.2) * 0.0074, y - 0.058, z + math.cos(a + 0.2) * 0.0074)], 0.0021, 5), GOLD)
    return t


CARDS = {
    "cardstand": cardstand,
    "deckbox": deckbox,
    "deckcard": card,
    "decklid": decklid,
    "deckpack": deckpack,
    "deckpile": deckpile,
    "deckrunner": runner,
    "decktable": decktable,
}
