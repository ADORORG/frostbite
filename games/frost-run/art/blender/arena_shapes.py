"""The shapes the three rounds' scenery is made of: floes, cracks, rocks, bergs, water and floating chunks, and the colours they are painted in."""
import math

import bpy  # noqa: F401
import bmesh
from mathutils import Vector, noise

import lib_mesh


def at(x_mm, y_mm):
    return x_mm / 1000.0, -y_mm / 1000.0


def h(i, mod=97):
    return ((i * 2654435761) % mod) / mod


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


SNOW = (0.95, 0.97, 0.99)


ICE = (0.66, 0.84, 0.92)


CRACK = (0.36, 0.58, 0.74)


CLIFF = (0.55, 0.78, 0.9)


DEEP = (0.1, 0.27, 0.4)


def zip_rings(bm, inner, inner_angles, outer, outer_angles):
    """Joins two closed rings of different sizes with triangles, walking both by angle."""
    def unwrap(values, start):
        return [((v - start) % math.tau) for v in values]
    start = inner_angles[0]
    ia = unwrap(inner_angles, start) + [math.tau]
    oa = unwrap(outer_angles, start)
    first = min(range(len(oa)), key=lambda k: oa[k])
    outer = outer[first:] + outer[:first]
    oa = oa[first:] + oa[:first]
    oa = oa + [oa[0] + math.tau]
    inner = inner + [inner[0]]
    outer = outer + [outer[0]]
    a = b = 0
    while a < len(inner) - 1 or b < len(outer) - 1:
        if b >= len(outer) - 1 or (a < len(inner) - 1 and ia[a + 1] < oa[b + 1]):
            tri = (inner[a], outer[b], inner[a + 1])
            a += 1
        else:
            tri = (inner[a], outer[b], outer[b + 1])
            b += 1
        if len(set(tri)) == 3:
            try:
                bm.faces.new(tri)
            except ValueError:
                pass


def cracks(name, cx, cy, radius, seed, count, mat):
    """Thin dark cracks lying on the ice: jagged lines with a branch or two."""
    bm = bmesh.new()
    for c in range(count):
        a = math.tau * h(c * 53 + int(seed * 7), 1013)
        d = radius * (0.2 + 0.65 * h(c * 29 + 3, 1019))
        x, y = cx + math.cos(a) * d, cy + math.sin(a) * d
        heading = math.tau * h(c * 71 + 5, 1021)
        pts = [(x, y)]
        for k in range(5 + int(4 * h(c + 9, 97))):
            heading += (h(c * 13 + k * 7, 103) - 0.5) * 1.4
            step = 0.35 + 0.35 * h(k * 11 + c, 107)
            x, y = x + math.cos(heading) * step, y + math.sin(heading) * step
            pts.append((x, y))
        for k in range(len(pts) - 1):
            (x0, y0), (x1, y1) = pts[k], pts[k + 1]
            dx, dy = x1 - x0, y1 - y0
            ln = math.hypot(dx, dy) or 1.0
            px, py = -dy / ln, dx / ln
            w0 = 0.045 * (1 - k / len(pts)) + 0.012
            w1 = 0.045 * (1 - (k + 1) / len(pts)) + 0.012
            z = 0.045
            v = [bm.verts.new((x0 + px * w0, y0 + py * w0, z)), bm.verts.new((x1 + px * w1, y1 + py * w1, z)),
                 bm.verts.new((x1 - px * w1, y1 - py * w1, z)), bm.verts.new((x0 - px * w0, y0 - py * w0, z))]
            bm.faces.new(v)
    return lib_mesh.mesh_object(name, bm, mat)


def floe(name, cx, cy, radius, seed, depth=2.2, wobble=0.45, rings=9, segs=56, lip=True, mat=None):
    """An ice floe: an uneven top inside a wobbly outline, a rounded lip and jagged sides going down."""
    bm = bmesh.new()

    def rim(a):
        return radius + wobble * noise.noise(Vector((math.cos(a) * 1.4 + seed, math.sin(a) * 1.4 - seed, seed * 0.7))) + 0.1 * math.sin(5 * a + seed)

    def top_z(x, y, f):
        z = 0.03 * noise.noise(Vector((x * 0.35 + seed, y * 0.35, 0.5)))
        if lip and f > 0.86:
            z += 0.09 * (f - 0.86) / 0.14 * (0.6 + 0.4 * noise.noise(Vector((x * 0.9, y * 0.9, seed))))
        return z

    # Rings of even triangles: each ring has as many points as its length needs, and neighbouring rings are zipped together.
    centre = bm.verts.new((cx, cy, top_z(cx, cy, 0)))
    grid = [[centre]]
    angles = [[0.0]]
    for i in range(1, rings + 1):
        f = i / rings
        count = segs if i == rings else max(6, round(segs * f))
        offset = 0.0 if i == rings else math.tau * h(i * 977 + int(seed * 13), 1009) / count
        ring, ring_angles = [], []
        for k in range(count):
            a = offset + math.tau * k / count
            jitter = 0.0 if i == rings else 0.08 * (h(i * 131 + k) - 0.5) * radius / rings
            r = rim(a) * f + jitter
            x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
            ring.append(bm.verts.new((x, y, top_z(x, y, f))))
            ring_angles.append(a)
        grid.append(ring)
        angles.append(ring_angles)
    for k in range(len(grid[1])):
        bm.faces.new((centre, grid[1][k], grid[1][(k + 1) % len(grid[1])]))
    for i in range(1, rings):
        zip_rings(bm, grid[i], angles[i], grid[i + 1], angles[i + 1])
    grid = grid[1:]
    # The sides: a rounded lip, the waterline, then down and in.
    edge = grid[-1]
    steps = ((0.08, -0.14), (0.14, -0.34), (0.05, -depth * 0.55), (-0.25 * radius, -depth))
    prev = edge
    for out, z in steps:
        ring = []
        for k, v in enumerate(prev):
            d = Vector((v.co.x - cx, v.co.y - cy, 0))
            d = d.normalized() if d.length > 0 else Vector((1, 0, 0))
            wob = 0.12 * (h(k * 7 + int(z * 10) + seed) - 0.5)
            p = Vector((edge[k].co.x, edge[k].co.y, 0)) + d * (out + wob)
            ring.append(bm.verts.new((p.x, p.y, z)))
        for k in range(segs):
            bm.faces.new((prev[k], prev[(k + 1) % segs], ring[(k + 1) % segs], ring[k]))
        prev = ring
    bottom = bm.verts.new((cx, cy, -depth - 0.2))
    for k in range(segs):
        bm.faces.new((prev[(k + 1) % segs], prev[k], bottom))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = lib_mesh.mesh_object(name, bm, mat)

    def colour(c, n, i):
        if c.z < -0.3:
            return mix(CLIFF, DEEP, min(1.0, (-c.z - 0.3) / max(depth * 0.7, 0.1)))
        if n.z < 0.6:
            return mix(CLIFF, SNOW, 0.35 + 0.2 * h(i))
        patch = noise.noise(Vector((c.x * 0.13 + seed, c.y * 0.13, 1.7)))
        base = SNOW if patch > 0.05 else mix(SNOW, ICE, 0.5) if patch > -0.12 else ICE
        return tuple(v - 0.035 * h(i, 89) for v in base)
    lib_mesh.paint(obj, colour)
    return obj


def rock(x, y, r, seed, mat):
    bm = lib_mesh.lumpy(lib_mesh.ico(1.0, 1), 0.18, scale=1.3, seed=seed)
    lib_mesh.transform(bm, loc=(x, y, r * 0.18), rot=(0, 0, seed * 37), scale=(r, r * 0.88, r * 0.72))
    obj = lib_mesh.mesh_object(f"rock_{seed}", bm, mat)

    def colour(c, n, i):
        if n.z > 0.55:
            return tuple(v - 0.03 * h(i) for v in SNOW)
        g = 0.25 + 0.08 * h(i, 89)
        return (g * 1.05, g * 1.0, g * 0.92)
    lib_mesh.paint(obj, colour)
    return obj


def berg(x, y, s, seed, mat):
    bm = lib_mesh.lumpy(lib_mesh.ico(1.0, 1), 0.25, scale=0.9, seed=seed)
    lib_mesh.transform(bm, loc=(x, y, s * 0.6), rot=(0, 0, seed * 53), scale=(s * 1.1, s, s * 1.6))
    obj = lib_mesh.mesh_object(f"berg_{seed}", bm, mat)
    lib_mesh.paint(obj, lambda c, n, i: mix(CLIFF, SNOW, max(0.0, min(1.0, 0.4 + 0.5 * n.z)) - 0.05 * h(i)))
    return obj


def water(size=140.0, cells=24, z=-0.32, mat=None):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=cells, y_segments=cells, size=size / 2)
    lib_mesh.transform(bm, loc=(0, 0, z))
    return lib_mesh.mesh_object("Water", bm, mat)


def chunks(count, near, far, seed, mat, avoid=()):
    out = []
    k = 0
    tries = 0
    while len(out) < count and tries < 200:
        tries += 1
        a = math.tau * h(seed * 31 + tries, 1009)
        d = near + (far - near) * h(seed * 17 + tries * 3, 1013)
        x, y = math.cos(a) * d, math.sin(a) * d
        if any((x - ax) ** 2 + (y - ay) ** 2 < (ar + 2.0) ** 2 for ax, ay, ar in avoid):
            continue
        r = 0.45 + 0.6 * h(tries * 7 + seed, 101)
        c = floe(f"Chunk.{k}", 0, 0, r, seed + tries, depth=0.7, wobble=0.12 * r, rings=2, segs=9, lip=False, mat=mat)
        c.location = (x, y, 0.02)
        out.append(c)
        k += 1
    return out
