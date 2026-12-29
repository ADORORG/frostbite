"""Rigid rigging and keyframed actions shared by every Floe Run model."""
import math

import bpy  # noqa: I001  (bpy first: it makes mathutils importable outside Blender)
from mathutils import Euler, Quaternion, Vector


def armature(name, bones):
    """`bones`: list of (name, head, tail, parent or None). Returns the armature object."""
    data = bpy.data.armatures.new(name)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    for bname, head, tail, parent in bones:
        eb = data.edit_bones.new(bname)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        eb.roll = 0.0
        if parent is not None:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def skin(mesh_obj, arm_obj):
    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    return mesh_obj


def _quat(deg):
    return Euler([math.radians(a) for a in deg], "XYZ").to_quaternion()


def action(arm_obj, name, frames, pose, step=2):
    """Keys `pose(t)` (t from 0 to 1 over `frames` frames) on every bone it names.
    `pose` returns {bone: {"rot": (x, y, z) degrees, "loc": (x, y, z), "scale": (x, y, z)}}."""
    full = f"{arm_obj.name}|{name}"
    stale = bpy.data.actions.get(full)
    if stale is not None:
        bpy.data.actions.remove(stale)
    act = bpy.data.actions.new(full)
    act.use_fake_user = True
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act
    pbones = arm_obj.pose.bones
    for pb in pbones:
        pb.rotation_mode = "QUATERNION"
    keyed = set()
    frame_list = list(range(0, frames + 1, step))
    if frame_list[-1] != frames:
        frame_list.append(frames)
    for f in frame_list:
        t = f / frames
        posed = pose(t)
        for pb in pbones:
            spec = posed.get(pb.name, {})
            pb.rotation_quaternion = _quat(spec.get("rot", (0, 0, 0)))
            pb.location = Vector(spec.get("loc", (0, 0, 0)))
            pb.scale = Vector(spec.get("scale", (1, 1, 1)))
            if spec or pb.name in keyed:
                pb.keyframe_insert("rotation_quaternion", frame=f)
                pb.keyframe_insert("location", frame=f)
                pb.keyframe_insert("scale", frame=f)
                keyed.add(pb.name)
    for pb in pbones:
        pb.rotation_quaternion = Quaternion()
        pb.location = Vector()
        pb.scale = Vector((1, 1, 1))
    return act


def push_actions_to_nla(arm_obj, actions):
    """Each action on a muted NLA track of its own, so the file shows them all and the exporter sends each as a clip."""
    ad = arm_obj.animation_data
    for act in actions:
        clip = act.name.split("|")[-1]
        track = ad.nla_tracks.new()
        track.name = clip
        strip = track.strips.new(clip, 0, act)
        strip.name = clip
        track.mute = True
    ad.action = None
    # Playing a clip leaves its last pose on the bones; the file and the export keep the rest pose.
    for pb in arm_obj.pose.bones:
        pb.rotation_quaternion = Quaternion()
        pb.location = Vector()
        pb.scale = Vector((1, 1, 1))
