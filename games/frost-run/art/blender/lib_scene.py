"""Scenes for every Floe Run model: reset, one scene per model, collections, and the folders models are written to."""
import os

import bpy


ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MODELS = os.path.join(ROOT, "art", "out")
PREVIEWS = os.path.join(ROOT, "art", "previews")
FPS = 24


def reset_scene():
    """Start from nothing: the default cube, camera and light go first."""
    for name in ("Cube", "Camera", "Light"):
        obj = bpy.data.objects.get(name)
        if obj is not None:
            bpy.data.objects.remove(obj, do_unlink=True)
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.actions,
                  bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for item in list(block):
            if item.users == 0 or block is bpy.data.actions:
                block.remove(item)
    for coll in list(bpy.data.collections):
        bpy.data.collections.remove(coll)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.unit_settings.system = "METRIC"
    return scene


def purge():
    """Drops data no object uses any more (a rebuilt model leaves its old meshes and materials behind)."""
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def use_scene(name):
    """Each model is built in a scene of its own, so one .blend holds them all, each at the origin for export.
    Rebuilding a model first empties its scene."""
    window = bpy.context.window
    if window is None:
        scene = bpy.context.scene
        scene.name = name
    else:
        scene = bpy.data.scenes.get(name) or bpy.data.scenes.new(name)
        window.scene = scene
    for obj in list(scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    purge()
    scene.render.fps = FPS
    return scene


def in_scene(scene):
    """Makes `scene` the current one (operators act on the current scene) and returns a no-op context."""
    import contextlib
    window = bpy.context.window
    if window is not None and window.scene != scene:
        window.scene = scene
    return contextlib.nullcontext()


def collection(name):
    coll = bpy.data.collections.get(name)
    if coll is None:
        coll = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(coll)
    return coll


def link(obj, coll):
    for other in list(obj.users_collection):
        other.objects.unlink(obj)
    coll.objects.link(obj)
    return obj
