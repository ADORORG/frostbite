"""glTF export of a Floe Run model."""
import os

import bpy  # noqa: I001  (bpy first: it makes mathutils importable outside Blender)
from mathutils import Quaternion, Vector

import lib_scene


def export_glb(objs, filename, animations=False):
    os.makedirs(lib_scene.MODELS, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        for child in o.children_recursive:
            child.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    path = os.path.join(lib_scene.MODELS, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        use_active_scene=True,
        export_yup=True,
        export_apply=False,
        export_extras=True,
        export_vertex_color="ACTIVE",
        export_animations=animations,
        export_animation_mode="NLA_TRACKS" if animations else "ACTIONS",
        export_optimize_animation_size=True,
        export_skins=animations,
        export_morph=False,
        export_lights=False,
        export_cameras=False,
    )
    # Sampling the clips leaves the bones posed; put every rig back at rest for the file.
    for o in objs:
        if o.type == "ARMATURE":
            for pb in o.pose.bones:
                pb.rotation_quaternion = Quaternion()
                pb.location = Vector()
                pb.scale = Vector((1, 1, 1))
    return path
