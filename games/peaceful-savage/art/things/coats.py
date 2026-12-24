"""The coats in the hall: each cut from a pattern (a body open down the front, two sleeves set into its armholes), buttoned once, put on a wooden
hanger and left to fall in Blender's cloth simulation, so its shoulders take the hanger's shape, its fronts swing and its sleeves hang as a coat's
do. Then it is finished as a tailor would: a lining, a collar and lapels, pockets, cuffs and buttons, laid on the cloth where it came to rest."""

import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from solids import Thing, lathe, linear, orb, put, slab, wire

GOLD = "#dba63c"
# How many squares of cloth: a front, under an arm, half a back, and down an armhole.
FRONT, UNDER, HALF, DEEP = 11, 5, 11, 9
ROUND = 2 * FRONT + 2 * UNDER + 2 * HALF
HOLE = 2 * DEEP + UNDER


# How far off the wall the middle of a hanger is.
AWAY = 0.088


def shoulders(wide):
    """The line of a hanger's top from end to end, a little narrower than the shoulders it holds."""
    out = []
    for t in np.linspace(-1, 1, 21):
        far = max(0.0, (abs(t) - 0.15) / 0.85)
        out.append((t * (wide - 0.02), 0.004 - 0.058 * far**1.25))
    return out


class Coat:
    """The pattern, as it would lie on somebody with their arms a little out, and where each thing on it is."""

    def __init__(self, *, long=1.0, size=1.0, flare=1.12, sleeve=0.6, wide=0.21, open_=0.035, vee=0.13):
        self.rows = DEEP + max(4, round((long - 0.24) * size / (0.0255 * size)))
        self.down = round(sleeve / 0.026)
        self.at, self.of = [], {}
        neck, tip, arm = 0.082, wide, -0.24
        turn = []
        # Round the body from the left edge of the opening, by way of the back, to the right.
        lean = 0.30
        front = np.linspace(0, 1, FRONT + 1)
        start = open_ / 0.2
        turn += list(start + (math.pi / 2 - lean - start) * front)
        turn += list(math.pi / 2 - lean + 2 * lean * np.arange(1, UNDER + 1) / UNDER)
        turn += list(math.pi / 2 + lean + (math.pi / 2 - lean) * np.arange(1, HALF + 1) / HALF)
        turn += [2 * math.pi - a for a in turn[-2::-1]]
        self.turn = turn

        def ring(a, y):
            down = max(0.0, (arm - y) / (long - 0.24))
            w = (wide + 0.028) * (1 + (flare - 1) * down) - 0.012 * math.sin(math.pi * min(1, down * 2.2)) * (down < 0.45)
            d = 0.105 * (1 + (flare - 1) * 1.3 * down)
            c, s = math.cos(a), math.sin(a)
            return np.array([math.copysign(abs(s) ** 0.85, s) * w, y, math.copysign(abs(c) ** 0.85, c) * d])

        def top(i):
            """The top edge: round the neck, then out along the shoulder to its tip."""
            k = min(i, ROUND - i)
            s = 1 if i <= ROUND / 2 else -1
            if k <= FRONT:
                t = k / FRONT
                if t < 0.45:
                    q = t / 0.45
                    return np.array([s * (open_ + (neck - open_) * math.sin(q * math.pi / 2)), -vee * (1 - q) ** 1.3, 0.075 * math.cos(q * math.pi / 2)])
                q = (t - 0.45) / 0.55
                return np.array([s * (neck + (tip - neck) * q), -0.05 * q, 0.0])
            t = (ROUND / 2 - k) / HALF
            if t < 0.45:
                q = t / 0.45
                return np.array([s * neck * math.sin(q * math.pi / 2), -0.014 * (1 - q), -0.06 * math.cos(q * math.pi / 2)])
            q = (t - 0.45) / 0.55
            return np.array([s * (neck + (tip - neck) * q), -0.05 * q, 0.0])

        a, b = FRONT, FRONT + UNDER
        inside = lambda i, j: j < DEEP and (a < i < b or a < ROUND - i < b)
        for j in range(self.rows + 1):
            # (The fronts first: along the shoulders the back is sewn to them.)
            for i in sorted(range(ROUND + 1), key=lambda i: min(i, ROUND - i) > FRONT):
                if inside(i, j):
                    continue
                if j < DEEP:
                    t, low = j / DEEP, ring(turn[i], arm)
                    high = top(i)
                    p = high + (low - high) * np.array([math.sin(t * math.pi / 2) ** 0.8, t, math.sin(t * math.pi / 2)])
                else:
                    p = ring(turn[i], arm - (long - 0.24) * (j - DEEP) / (self.rows - DEEP))
                if j == 0 and i in (b, ROUND - b):
                    # The tip of the shoulder: the front and the back are sewn together there.
                    self.of[i, j] = self.of[a if i == b else ROUND - a, 0]
                    continue
                # And all along the shoulder.
                k = min(i, ROUND - i)
                if j == 0 and k > b:
                    near = ROUND // 2 - k
                    if near / HALF >= 0.45:
                        self.of[i, j] = self.of[near if i <= ROUND / 2 else ROUND - near, 0]
                        continue
                self.of[i, j] = len(self.at)
                self.at.append(p)
        self.quads, self.sleeves = [], []
        for j in range(self.rows):
            for i in range(ROUND):
                if j < DEEP and (a <= i < b or a <= ROUND - 1 - i < b):
                    continue
                self.quads.append([self.of[i, j], self.of[i + 1, j], self.of[i + 1, j + 1], self.of[i, j + 1]])
        for s in (1, -1):
            col = lambda i: i if s > 0 else ROUND - i
            hole = [self.of[col(a), j] for j in range(DEEP + 1)] + [self.of[col(i), DEEP] for i in range(a + 1, b)] + [self.of[col(b), j] for j in range(DEEP, 0, -1)]
            assert len(hole) == HOLE and len(set(hole)) == HOLE
            way = np.array([s * math.sin(0.4), -math.cos(0.4), 0.05])
            out = np.array([s * math.cos(0.4), math.sin(0.4), 0])
            middle = np.mean([self.at[v] for v in hole], 0)
            rings = [hole]
            for n in range(1, self.down + 1):
                t = n / self.down
                r = 0.094 * (1 - t) + 0.066 * t
                line = []
                for q in range(HOLE):
                    f = 2 * math.pi * q / HOLE
                    p = middle + way * sleeve * t + r * (math.cos(f) * out + math.sin(f) * np.array([0, 0, 1.0]))
                    first = self.at[hole[q]] + way * sleeve * t
                    much = min(1, t * 5)
                    line.append(len(self.at))
                    self.at.append(first * (1 - much) + p * much)
                rings.append(line)
            for up, low in zip(rings[:-1], rings[1:]):
                for q in range(HOLE):
                    n = (q + 1) % HOLE
                    self.quads.append([up[q], low[q], low[n], up[n]] if s > 0 else [up[q], up[n], low[n], low[q]])
            self.sleeves.append(rings)
        self.quads = [q for q in (list(dict.fromkeys(q)) for q in self.quads) if len(q) > 2]
        self.at = np.array(self.at)
        self.size, self.wide = size, wide

    def hang(self, *, heavy=0.45, stiff=30, bend=3.0, frames=90, done_up=(15,)):
        """On its hanger, the wall behind it, `done_up` at those rows of the pattern. The hanger is what holds it: the seams of its shoulders
        and the back of its neck."""
        for thing in list(bpy.data.objects):
            bpy.data.objects.remove(thing)
        scene = bpy.context.scene
        half = ROUND // 2
        at = self.at + [0, 0, AWAY]
        at[:, 2] = np.maximum(at[:, 2], 0.010)
        turned = lambda v: [(float(p[0]), float(-p[2]), float(p[1])) for p in v]
        wall = bpy.data.meshes.new("wall")
        wall.from_pydata(turned([(-1, -1.6, 0), (1, -1.6, 0), (1, 0.5, 0), (-1, 0.5, 0)]), [], [[0, 1, 2, 3]])
        bar = bpy.data.meshes.new("bar")
        rows = [[(x, y - 0.005 + dy, AWAY + dz) for dy, dz in ((0, -0.011), (0, 0.011), (-0.03, 0.014), (-0.03, -0.014))] for x, y in shoulders(self.wide)]
        points = [p for row in rows for p in row]
        faces = [[4 * k + h, 4 * k + (h + 1) % 4, 4 * k + 4 + (h + 1) % 4, 4 * k + 4 + h] for k in range(len(rows) - 1) for h in range(4)]
        faces += [[3, 2, 1, 0], [len(points) - 4 + h for h in range(4)]]
        bar.from_pydata(turned(points), [], faces)
        for name, mesh in (("wall", wall), ("bar", bar)):
            solid = bpy.data.objects.new(name, mesh)
            scene.collection.objects.link(solid)
            solid.modifiers.new("collide", "COLLISION")
            solid.collision.thickness_outer = 0.004
            solid.collision.cloth_friction = 14
        mesh = bpy.data.meshes.new("coat")
        # Where it is buttoned, a thread pulls the two fronts together.
        threads = [(self.of[1, j], self.of[ROUND - 1, j]) for j in done_up]
        mesh.from_pydata(turned(at), threads, self.quads)
        cloth = bpy.data.objects.new("coat", mesh)
        scene.collection.objects.link(cloth)
        group = cloth.vertex_groups.new(name="pin")
        for i in range(half - 5, half + 6):
            group.add([self.of[i, 0]], 0.9 if abs(i - half) > 2 else 1.0, "REPLACE")
        # The seams of the shoulders lie along the hanger.
        for k in range(round(FRONT * 0.45) + 1, FRONT + 1):
            for i in (k, ROUND - k):
                group.add([self.of[i, 0]], 1.0, "REPLACE")
        made = cloth.modifiers.new("cloth", "CLOTH")
        want = made.settings
        want.quality = 9
        want.mass = heavy
        want.tension_stiffness = want.compression_stiffness = stiff
        want.shear_stiffness = stiff * 0.4
        want.bending_stiffness = bend
        want.bending_damping = 2
        want.air_damping = 4
        want.vertex_group_mass = "pin"
        want.use_sewing_springs = True
        want.sewing_force_max = 6
        hits = made.collision_settings
        hits.use_collision, hits.distance_min = True, 0.004
        hits.use_self_collision, hits.self_distance_min = True, 0.007
        hits.collision_quality = 4
        made.point_cache.frame_start, made.point_cache.frame_end = 1, frames
        scene.frame_start, scene.frame_end = 1, frames
        for frame in range(1, frames + 1):
            scene.frame_set(frame)
        seen = cloth.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        flat = np.zeros(len(seen.vertices) * 3)
        seen.vertices.foreach_get("co", flat)
        flat = flat.reshape(-1, 3)
        self.at = np.stack([flat[:, 0], flat[:, 2], -flat[:, 1]], -1)
        # A crease finer than its squares is pressed out.
        near = [set() for _ in self.at]
        for q in self.quads:
            for a, b in zip(q, q[1:] + q[:1]):
                near[a].add(b)
                near[b].add(a)
        for _ in range(2):
            self.at = self.at * 0.5 + np.array([self.at[list(n)].mean(0) if n else p for p, n in zip(self.at, near)]) * 0.5
        # (A small coat is hung as a big one and made small after: cloth as thin as a child's coat is wide is more than the simulation can feel.)
        self.at = np.maximum(self.at, [-9, -9, 0.004]) * self.size
        self.normal()
        return self

    def normal(self):
        out = np.zeros_like(self.at)
        for q in self.quads:
            a, b, c = self.at[q[0]], self.at[q[1]], self.at[q[-1]]
            d = self.at[q[2]] if len(q) > 3 else b
            face = np.cross(d - a, c - b) if len(q) > 3 else np.cross(b - a, c - a)
            out[q] += face
        self.to = out / np.maximum(np.linalg.norm(out, axis=1), 1e-9)[:, None]
        # Outward is out: tell by the back, which lies toward the wall.
        back = [self.of[i, j] for i in range(ROUND // 2 - 4, ROUND // 2 + 5) for j in range(DEEP, self.rows)]
        self.sign = 1 if self.to[back][:, 2].mean() < 0 else -1
        self.to *= self.sign

    def spot(self, i, j, lift=0.0):
        """A place on the cloth, between its corners, and off it by so much: where, and the way it faces."""
        i, j = min(max(i, 0), ROUND), min(max(j, 0), self.rows)
        a, b = min(int(i), ROUND - 1), min(int(j), self.rows - 1)
        u, v = i - a, j - b
        p = n = 0
        for x, y, w in ((a, b, (1 - u) * (1 - v)), (a + 1, b, u * (1 - v)), (a, b + 1, (1 - u) * v), (a + 1, b + 1, u * v)):
            k = self.of.get((x, y))
            if k is None:
                k = self.of[min(x, FRONT) if x < ROUND / 2 else max(x, ROUND - FRONT), y]
            p, n = p + self.at[k] * w, n + self.to[k] * w
        n = n / max(1e-9, np.linalg.norm(n))
        return p + n * lift, n


def shaded(coat, colour, hidden):
    """A colour darker in the folds: how open to the air each place of the cloth is."""
    tree = BVHTree.FromPolygons([tuple(p) for p in coat.at], coat.quads)
    random = np.random.default_rng(3)
    ways = random.normal(size=(26, 3))
    ways /= np.linalg.norm(ways, axis=1)[:, None]
    tone = linear(colour)
    known = {}

    def at(face):
        c = face.calc_center_median()
        key = tuple(round(x, 3) for x in c)
        if key not in known:
            n, hit, all_ = np.array(face.normal), 0.0, 0.0
            for w in ways:
                d = float(w @ n)
                q = Vector(w if d > 0 else -w)
                all_ += abs(d)
                found = tree.ray_cast(c + face.normal * 0.004, q, 0.16)
                if found[0] is not None:
                    hit += abs(d) * (1 - found[3] / 0.16)
                elif c.z + q.z * 0.12 < 0:
                    hit += abs(d) * 0.4
            known[key] = max(0.0, 1 - hit / max(all_, 1e-6))
        much = (0.34 + 0.66 * known[key] ** 1.2) * hidden
        c = np.where(tone * much <= 0.0031308, tone * much * 12.92, 1.055 * np.maximum(tone * much, 1e-9) ** (1 / 2.4) - 0.055)
        return "#" + "".join(f"{int(round(max(0, min(1, x)) * 255)):02x}" for x in c)

    return at


def mesh(at, faces):
    bm = bmesh.new()
    verts = [bm.verts.new(tuple(p)) for p in at]
    for f in faces:
        f = list(dict.fromkeys(int(v) for v in f))
        if len(f) > 2:
            try:
                bm.faces.new([verts[v] for v in f])
            except ValueError:
                pass
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    return bm


def patch(coat, place, nu, nv, lift, thick=0.0035):
    """A piece of cloth laid on the coat: `place(u, v)` says where on the pattern, `lift(u, v)` how far off it. Its edges go down to the cloth."""
    at, faces = [], []
    for b in range(nv + 1):
        for a in range(nu + 1):
            u, v = a / nu, b / nv
            at.append(coat.spot(*place(u, v), lift(u, v) + thick)[0])
    top = lambda a, b: b * (nu + 1) + a
    for b in range(nv):
        for a in range(nu):
            faces.append([top(a, b), top(a, b + 1), top(a + 1, b + 1), top(a + 1, b)])
    rim = [(a, 0) for a in range(nu)] + [(nu, b) for b in range(nv)] + [(a, nv) for a in range(nu, 0, -1)] + [(0, b) for b in range(nv, 0, -1)]
    low = {}
    for a, b in rim:
        low[a, b] = len(at)
        at.append(coat.spot(*place(a / nu, b / nv), max(0.0, lift(a / nu, b / nv) - 0.002))[0])
    for p, q in zip(rim, rim[1:] + rim[:1]):
        faces.append([top(*p), top(*q), low[q], low[p]])
    bm = mesh(at, faces)
    # Faced away from the coat, whichever way round the pattern ran.
    bm.normal_update()
    n = coat.spot(*place(0.5, 0.5))[1]
    if sum(f.normal.dot(Vector(n)) for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def facing(at, way):
    """Something flat laid on the cloth: its own y the way out."""
    return Vector((0, 1, 0)).rotation_difference(Vector(way)).to_matrix().to_4x4(), Vector(at)


def laid(coat, i, j, lift=0.004):
    from mathutils import Matrix

    at, way = coat.spot(i, j, lift)
    turn, at = facing(at, way)
    return Matrix.Translation(at) @ turn


def sewn(t, coat, stuff, colour, lining, *, lapel=0.0, shawl=False, collar=0.05, collar_stuff=None, collar_colour=None, buttons=(), horn="#2b1a10",
         toggles=(), pockets=None, cuff=4, border=None):
    """Everything that makes it a coat, put on the cloth where it hangs."""
    tone = shaded(coat, colour, 1.0)
    outer, inner = coat.at + coat.to * 0.0018, coat.at - coat.to * 0.0024
    quads = coat.quads if coat.sign > 0 else [q[::-1] for q in coat.quads]
    t.add(stuff, mesh(outer, quads), tone)
    # The lining, where it can be seen: inside the fronts, the back of the neck and the ends of the sleeves.
    seen = {coat.of[c, j] for c in range(ROUND + 1) for j in range(coat.rows + 1) if (c, j) in coat.of and (min(c, ROUND - c) < 8 or j < 6 or j > coat.rows - 5)}
    seen |= {v for rings in coat.sleeves for r in rings[-6:] for v in r}
    t.add("lining", mesh(inner, [q[::-1] for q in quads if all(v in seen for v in q)]), shaded(coat, lining, 0.8))
    # The edge of the cloth, all round: turned in and pressed.
    count = {}
    for q in quads:
        for a, b in zip(q, q[1:] + q[:1]):
            count.setdefault((min(a, b), max(a, b)), []).append((a, b))
    edge = [e[0] for e in count.values() if len(e) == 1]
    n = len(outer)
    t.add(stuff, mesh(np.concatenate([outer, inner]), [[b, a, a + n, b + n] for a, b in edge]), tone)
    rows = coat.rows
    # The turned-back fronts: narrow at the first button, widest at the collar.
    if lapel:
        long = DEEP + (9 if shawl else 5)
        for s in (0, 1):
            col = lambda i, s=s: i if s == 0 else ROUND - i
            wide = lambda v: lapel * ((1 - v) ** (0.55 if shawl else 0.8)) * (1 if shawl or v > 0.16 else 0.78)
            place = lambda u, v, col=col: (col(u * wide(v)), v * long)
            t.add(collar_stuff or stuff, patch(coat, place, 5, 16, lambda u, v: 0.004 + 0.006 * math.sin(math.pi * min(1, u * 0.9 + 0.1)) * (1 - v)), shaded(coat, collar_colour or colour, 1.05))
    # The collar: up from the neck and over, all the way round it.
    neck = [i for i in range(0, ROUND + 1) if (k := min(i, ROUND - i)) <= FRONT * 0.45 + 0.6 or (ROUND / 2 - k) / HALF <= 0.46]
    line = np.array([coat.at[coat.of[i, 0]] for i in neck])
    down = np.array([coat.at[coat.of[i, 2]] for i in neck])
    outs = np.array([coat.to[coat.of[i, 0]] for i in neck])
    for _ in range(2):
        line[1:-1] = (line[1:-1] * 2 + line[:-2] + line[2:]) / 4
        outs[1:-1] = (outs[1:-1] * 2 + outs[:-2] + outs[2:]) / 4
    up = line - down
    up /= np.linalg.norm(up, axis=1)[:, None]
    outs -= up * (outs * up).sum(1)[:, None]
    outs /= np.linalg.norm(outs, axis=1)[:, None]
    leaf = [(-0.001, -0.004), (0.001, 0.45), (0.007, 0.62), (0.016, 0.55), (0.026, 0.1), (0.034, -0.62), (0.031, -0.66), (0.02, -0.05), (0.011, 0.36), (0.005, 0.4), (0.004, -0.004)]
    if collar:
        at, faces, m = [], [], len(leaf)
        for k, (p, o, u) in enumerate(zip(line, outs, up)):
            end = min(k, len(neck) - 1 - k)
            much = 0.72 + 0.28 * min(1, end / 3)
            for x, y in leaf:
                q = p + o * x * (collar / 0.05) + u * y * collar * much
                q[2] = max(q[2], 0.003)
                at.append(q)
        for k in range(len(neck) - 1):
            for h in range(m):
                faces.append([k * m + h, k * m + (h + 1) % m, (k + 1) * m + (h + 1) % m, (k + 1) * m + h])
        for k in (0, len(neck) - 1):
            ring = [k * m + h for h in range(m)]
            for h in range(1, m // 2):
                faces.append([ring[h - 1], ring[h], ring[m - 1 - h], ring[m - h]])
        bm = mesh(at, faces)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        t.add(collar_stuff or stuff, bm, shaded(coat, collar_colour or colour, 1.1))
    # Turned-back cuffs.
    for rings in coat.sleeves:
        at, faces = [], []
        last = len(rings) - 1
        for n_, r in enumerate(range(last - cuff, last + 1)):
            for v in rings[r]:
                at.append(coat.at[v] + coat.to[v] * (0.0065 if 0 < n_ else 0.0055))
        for v in rings[last - cuff]:
            at.append(coat.at[v] + coat.to[v] * 0.001)
        for v in rings[last]:
            at.append(coat.at[v] - coat.to[v] * 0.002)
        for r in range(cuff):
            for q in range(HOLE):
                w = (q + 1) % HOLE
                faces.append([r * HOLE + q, r * HOLE + w, (r + 1) * HOLE + w, (r + 1) * HOLE + q])
        for q in range(HOLE):
            w = (q + 1) % HOLE
            faces.append([(cuff + 1) * HOLE + q, (cuff + 1) * HOLE + w, w, q])
            faces.append([cuff * HOLE + q, cuff * HOLE + w, (cuff + 2) * HOLE + w, (cuff + 2) * HOLE + q])
        bm = mesh(at, faces)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        t.add(collar_stuff or stuff if shawl else stuff, bm, shaded(coat, border or colour, 1.05))
    if border:
        # A woven border round the hem and up the fronts.
        t.add(stuff, patch(coat, lambda u, v: (u * ROUND, rows - 3.2 + v * 3.1), ROUND, 3, lambda u, v: 0.0006, 0.002), shaded(coat, border, 1.0))
        for k in range(ROUND):
            at = laid(coat, k + 0.5, rows - 1.65, 0.0042)
            t.add("thread", slab(0.0145, 0.0016, 0.0145, 0), GOLD, at @ put(ry=math.pi / 4))
    # Pockets: a flap over each, or a patch of the same cloth.
    if pockets:
        low, kind = pockets
        for s in (0, 1):
            col = lambda i, s=s: i if s == 0 else ROUND - i
            deep = 5.5 if kind == "patch" else 2.4
            round_ = lambda u, v: 0.35 * (abs(u * 2 - 1) ** 4) * (v if kind == "patch" else v)
            place = lambda u, v, col=col: (col(3.1 + 5.6 * u), low + (v - 0) * deep - round_(u, v) * v)
            t.add(stuff, patch(coat, place, 7, 6, lambda u, v: 0.0035 + 0.003 * v * (kind != "patch")), shaded(coat, colour, 0.97))
    for j in buttons:
        at = laid(coat, 0.9, j, 0.0055)
        t.add("horn", lathe([(0, 0.0045), (0.0065, 0.004), (0.0075, 0.0052), (0.0125, 0.0046), (0.0135, 0.002), (0.012, 0)], 18), horn, at)
        for q in range(4):
            t.add("thread", slab(0.002, 0.0014, 0.002, 0), "#d8c9a8", at @ put(0.0028 * (1 if q % 2 else -1), 0.0046, 0.0028 * (1 if q > 1 else -1)))
        hole = laid(coat, ROUND - 0.9, j, 0.0032)
        t.add("thread", slab(0.021, 0.0014, 0.003, 0.0006, 1), "#1a1018", hole)
    for j in toggles:
        at = laid(coat, 0.4, j, 0.012)
        t.add("horn", wire([(-0.021, 0, 0), (-0.012, 0.001, 0), (0.012, 0.001, 0), (0.021, 0, 0)], lambda k: 0.0045 + 0.0035 * math.sin(math.pi * k), 10), horn, at)
        for s in (0, 1):
            col = lambda i, s=s: i if s == 0 else ROUND - i
            cord = [coat.spot(col(x), j + y, 0.006)[0] for x, y in ((0.1, 0), (1.2, -0.12), (2.6, -0.3), (3.6, 0), (2.6, 0.3), (1.2, 0.12), (0.1, 0))]
            t.add("thread", wire([tuple(p) for p in cord], 0.0024, 6), "#e8d6ac")
    # The hanger, and its hook over the peg.
    S = coat.size
    line = [(x * S, y * S - 0.016 * S, AWAY * S) for x, y in shoulders(coat.wide)]
    t.add("wood", wire(line, lambda k: 0.0125 - 0.003 * abs(2 * k - 1), 10), "#ffffff")
    hook = [(0, -0.01 * S, AWAY * S), (0, 0.03, (AWAY * S + AWAY) / 2), (0, 0.05, AWAY), (0, 0.058, AWAY - 0.004)] + [(0, 0.073 - 0.0155 * math.cos(a), AWAY - 0.012 + 0.0155 * math.sin(a)) for a in np.linspace(0.6, 4.1, 10)]
    t.add("brass", wire(hook, 0.0022, 7), GOLD)
    return t


def overcoat():
    """Daddy's: plum wool to the knee, notched lapels, horn buttons, gold satin inside."""
    coat = Coat(long=1.04, flare=1.14, sleeve=0.62, wide=0.215).hang(heavy=0.55, bend=4.0)
    return sewn(Thing(), coat, "wool", "#5a2f6e", "#c98f35", lapel=3.6, collar_stuff="cloth", collar_colour="#3f1f52", buttons=(15.5, 20.5, 25.5), pockets=(23.5, "flap"))


def wrap():
    """Mama's: teal, a wide shawl collar of darker velvet, and a woven border."""
    coat = Coat(long=1.1, flare=1.4, sleeve=0.56, wide=0.19, vee=0.2).hang(heavy=0.42, bend=2.2)
    return sewn(Thing(), coat, "wool", "#1f6a70", "#e8b9a0", lapel=4.6, shawl=True, collar=0.062, collar_stuff="cloth", collar_colour="#123f4a", border="#123f4a", pockets=None, cuff=5)


def jacket():
    """The children's: rust corduroy with a fleece collar, patch pockets and toggles."""
    coat = Coat(long=0.86, size=0.66, flare=1.08, sleeve=0.58, wide=0.215, vee=0.07).hang(heavy=0.4, bend=3.0)
    return sewn(Thing(), coat, "cloth", "#b4622c", "#2a4a6e", collar=0.05, collar_stuff="fleece", collar_colour="#efe3c8", toggles=(5, 11, 17, 23), pockets=(20, "patch"), cuff=4)


# Where the pegs are along the rail, and how far out each stands: the middle one further, so its coat hangs over its neighbours' sleeves.
PEGS = ((-0.42, 0.0), (0.04, 0.1), (0.4, 0.0))


def rail():
    """The rail of mahogany they hang on, with its brass pegs."""
    t = Thing()
    t.add("wood", slab(1.16, 0.11, 0.026, 0.009, 3), "#ffffff", put(0, 0.0, 0.013))
    t.add("wood", slab(1.16, 0.022, 0.085, 0.008, 3), "#ffffff", put(0, 0.072, 0.0425))
    for x, out in PEGS:
        t.add("brass", lathe([(0, 0), (0.021, 0), (0.021, 0.004), (0.011, 0.009), (0, 0.009)], 20), GOLD, put(x, -0.012, 0.026, rx=math.pi / 2))
        t.add("brass", wire([(x, -0.012, 0.026), (x, -0.014, 0.05 + out), (x, -0.008, 0.068 + out), (x, 0.006, 0.076 + out)], 0.0062, 10), GOLD)
        t.add("brass", orb(0.0115, 14, 10), GOLD, put(x, 0.012, 0.077 + out))
    return t


COATS = {"coat-long": overcoat, "coat-wrap": wrap, "coat-small": jacket, "coat-rail": rail}
