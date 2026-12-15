"""Flat-shaded materials and bmesh builders shared by every Floe Run model: shapes, tubes, ribbons, painting, joining."""
import math

import bpy  # noqa: I001  (bpy first: it makes bmesh and mathutils importable outside Blender)
import bmesh
from mathutils import Euler, Matrix, Vector, noise


def hex_rgb(value):
    value = value.lstrip("#")
    srgb = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]


def material(name, color, rough=0.85, metal=0.0, emit=None, strength=0.0, alpha=1.0, vcol=False):
    """A flat Principled material. `vcol` multiplies the colour by the mesh's colour attribute,
    which the glTF exporter then writes as vertex colours."""
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    rgb = hex_rgb(color)
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit is not None:
        bsdf.inputs["Emission Color"].default_value = (*hex_rgb(emit), 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.surface_render_method = "BLENDED"
    if vcol:
        attr = nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["A"].default_value = (*rgb, 1.0)
        mat.node_tree.links.new(attr.outputs["Color"], mix.inputs["B"])
        mat.node_tree.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    mat.diffuse_color = (*rgb, alpha)
    mat["vcol"] = bool(vcol)
    return mat


def mesh_object(name, bm, mat=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        me.materials.append(mat)
    for poly in me.polygons:
        poly.use_smooth = False
    return obj


def ico(radius=1.0, subdiv=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    return bm


def uv_sphere(radius=1.0, segments=12, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    return bm


def cone(r1, r2, depth, segments=8, cap=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=segments,
                          radius1=r1, radius2=r2, depth=depth)
    return bm


def box(size=(1, 1, 1), bevel=0.0, segments=1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segments,
                        affect="EDGES", profile=0.5)
    return bm


def transform(bm, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    mat = (Matrix.Translation(Vector(loc)) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
           @ Matrix.Diagonal((*scale, 1.0)))
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    return bm


def lumpy(bm, amount, scale=1.6, seed=0.0, along="normal"):
    """Pushes vertices in or out by smooth noise: snow, rock and ice are never perfectly round."""
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    for v in bm.verts:
        n = noise.noise(v.co * scale + Vector((seed, seed * 1.7, seed * 2.3)))
        if along == "normal":
            v.co += v.normal * (n * amount)
        else:
            v.co.z += n * amount
    return bm


def tube(points, radii, sides=6, cap=True):
    """A tube along a polyline, ring by ring; the radius can change along it (horns, tails)."""
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(points):
        p = Vector(p)
        a = Vector(points[max(i - 1, 0)])
        b = Vector(points[min(i + 1, len(points) - 1)])
        t = (b - a).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        x = t.cross(up).normalized()
        y = t.cross(x).normalized()
        ring = []
        for k in range(sides):
            ang = 2 * math.pi * k / sides
            ring.append(bm.verts.new(p + (x * math.cos(ang) + y * math.sin(ang)) * radii[i]))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(sides):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]))
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ribbon(points, widths, thickness=0.02, side=(1, 0, 0)):
    """A flat strip along a polyline (scarf tails, wing membranes, banners)."""
    bm = bmesh.new()
    side = Vector(side).normalized()
    top, bottom = [], []
    for p, w in zip(points, widths):
        p = Vector(p)
        top.append((bm.verts.new(p + side * w / 2), bm.verts.new(p - side * w / 2)))
    for i in range(len(top) - 1):
        bm.faces.new((top[i][0], top[i][1], top[i + 1][1], top[i + 1][0]))
    geom = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
    moved = [e for e in geom["geom"] if isinstance(e, bmesh.types.BMVert)]
    bm.normal_update()
    normal = Vector((0, 0, 0))
    for f in bm.faces:
        normal += f.normal
    normal = normal.normalized() if normal.length > 0 else Vector((0, 1, 0))
    bmesh.ops.translate(bm, vec=normal * thickness, verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def merge(*bms):
    out = bmesh.new()
    for bm in bms:
        me = bpy.data.meshes.new("_tmp")
        bm.to_mesh(me)
        out.from_mesh(me)
        bpy.data.meshes.remove(me)
        bm.free()
    return out


def paint(obj, colour_of):
    """Colours each face (corner domain) by `colour_of(face_center, face_normal, index) -> '#rrggbb'`."""
    me = obj.data
    attr = me.color_attributes.get("Col") or me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    me.color_attributes.active_color = attr
    for poly in me.polygons:
        c = colour_of(poly.center, poly.normal, poly.index)
        rgb = hex_rgb(c) if isinstance(c, str) else c
        for li in poly.loop_indices:
            attr.data[li].color = (*rgb, 1.0)
    return obj


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    out = bpy.context.view_layer.objects.active
    out.name = name
    out.data.name = name
    whiten_plain_faces(out)
    return out


def whiten_plain_faces(obj):
    """After a join, faces whose material does not use vertex colour get white, so the colour attribute
    (which the whole mesh shares once exported) leaves their material's colour as it is."""
    me = obj.data
    attr = me.color_attributes.get("Col")
    if attr is None:
        return
    for poly in me.polygons:
        mat = me.materials[poly.material_index] if poly.material_index < len(me.materials) else None
        painted = any(sum(attr.data[li].color[:3]) > 0 for li in poly.loop_indices)
        if mat is not None and mat.get("vcol") and painted:
            continue
        for li in poly.loop_indices:
            attr.data[li].color = (1.0, 1.0, 1.0, 1.0)


def part(name, bm, mat, bone=None):
    """A mesh piece; `bone` names the vertex group it will ride on when the pieces are joined and skinned."""
    obj = mesh_object(name, bm, mat)
    if bone is not None:
        group = obj.vertex_groups.new(name=bone)
        group.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    return obj


def ground_object(obj):
    """Drops the object so its lowest point sits on z = 0."""
    low = min((obj.matrix_world @ v.co).z for v in obj.data.vertices)
    obj.location.z -= low
