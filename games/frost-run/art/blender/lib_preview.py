"""Viewport-style preview renders of a Floe Run model, written as one contact sheet."""
import math
import os
import struct
import zlib

import bpy  # noqa: I001  (bpy first: it makes mathutils importable outside Blender)
from mathutils import Vector

import lib_scene


def _write_png(path, width, height, rgba_rows):
    raw = b"".join(b"\x00" + bytes(row) for row in rgba_rows)
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b"")
    with open(path, "wb") as fh:
        fh.write(png)


def preview(objs, filename, views=((35, -25), (35, 65), (15, 160), (70, -25)), size=360, engine="WORKBENCH",
            distance=None, target=None, frame=None, colors="MATERIAL"):
    """Renders the objects from several angles (like orbiting the viewport) and writes one contact sheet."""
    import numpy as np
    os.makedirs(lib_scene.PREVIEWS, exist_ok=True)
    scene = bpy.context.scene
    if frame is not None:
        scene.frame_set(frame)
    hidden = []
    for o in scene.objects:
        if o not in objs and o.type in {"MESH", "CURVE"} and not any(o in p.children_recursive for p in objs):
            if not o.hide_render:
                o.hide_render = True
                hidden.append(o)
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        for each in [o, *o.children_recursive]:
            if each.type != "MESH":
                continue
            ev = each.evaluated_get(depsgraph)
            for v in ev.data.vertices:
                w = ev.matrix_world @ v.co
                lo = Vector((min(lo.x, w.x), min(lo.y, w.y), min(lo.z, w.z)))
                hi = Vector((max(hi.x, w.x), max(hi.y, w.y), max(hi.z, w.z)))
    center = Vector(target) if target is not None else (lo + hi) / 2
    radius = distance or max((hi - lo).length * 1.25, 0.5)
    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 50
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = "BLENDER_WORKBENCH" if engine == "WORKBENCH" else "CYCLES"
    if engine == "WORKBENCH":
        shading = scene.display.shading
        shading.light = "STUDIO"
        shading.color_type = colors
        shading.show_cavity = True
        shading.cavity_type = "BOTH"
        shading.show_object_outline = True
        shading.show_shadows = True
        scene.display.shadow_focus = 0.4
        scene.render.film_transparent = False
        world = scene.world or bpy.data.worlds.new("World")
        scene.world = world
        world.color = (0.035, 0.034, 0.03)
    else:
        scene.cycles.samples = 24
        scene.cycles.device = "CPU"
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    tiles = []
    for elev, azim in views:
        e, a = math.radians(elev), math.radians(azim)
        offset = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * radius * 1.6
        cam.location = center + offset
        cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
        path = os.path.join(lib_scene.PREVIEWS, "_tile.png")
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(path)
        px = np.array(img.pixels[:]).reshape(size, size, 4)
        tiles.append(np.flipud((np.clip(px, 0, 1) * 255).astype(np.uint8)))
        bpy.data.images.remove(img)
    cols = 2 if len(tiles) > 1 else 1
    rows = (len(tiles) + cols - 1) // cols
    sheet = np.zeros((rows * size, cols * size, 4), dtype=np.uint8)
    for i, t in enumerate(tiles):
        r, c = divmod(i, cols)
        sheet[r * size:(r + 1) * size, c * size:(c + 1) * size] = t
    out = os.path.join(lib_scene.PREVIEWS, filename)
    _write_png(out, cols * size, rows * size, [sheet[y].tobytes() for y in range(rows * size)])
    bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.cameras.remove(cam_data)
    for o in hidden:
        o.hide_render = False
    return out
