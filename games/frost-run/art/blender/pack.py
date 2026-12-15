"""Packs the exported models into src/screen/models/packed.ts, the module the game bundles them from.

The game's frame may load no files, so the models travel inside main.js as base64 text. Before they are packed each one is made smaller,
with nothing a player can see lost:

- Normals are dropped. Every model is flat-shaded, so three.js works each face's normal out on the screen (a primitive with no normals
  is drawn flat by its glTF loader), and with them gone the corners of neighbouring faces that share a place and a colour become one.
- Corners that are the same in every way are joined (welded), and the indices point at the joined ones.
- Vertex colours and skin weights are stored as bytes (unsigned and normalised, as glTF allows for both).
- An animation channel that holds a bone at its rest pose all clip long is dropped: three.js eases a bone that no clip moves back to its rest
  anyway. In the rest, a key that a straight line between its neighbours already gives is dropped, and turns are stored as 16-bit numbers.

Run by build_all.py after it exports, or alone: python art/blender/pack.py (any Python 3 with numpy, such as Blender's own).
"""
import base64
import json
import os
import struct
import sys

import numpy as np

from pack_clips import pack_animation
from pack_glb import FLOAT, Writer, read_accessor, read_glb
from pack_meshes import frames_for, pack_primitive

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
EXPORTS = os.path.join(ROOT, "art", "out")
TARGET = os.path.join(ROOT, "src", "screen", "models", "packed.ts")


def pack(path):
    gltf, blob = read_glb(path)
    out = Writer()
    before = after = 0
    frames = frames_for(gltf, blob)
    for mesh_index, mesh in enumerate(gltf.get("meshes", [])):
        frame = frames.get(mesh_index)
        primitives = []
        for primitive in mesh["primitives"]:
            packed, corners, vertices = pack_primitive(gltf, blob, primitive, out, None if frame is None else frame[1:])
            primitives.append(packed)
            before += corners
            after += vertices
        mesh["primitives"] = primitives
        if frame is not None:
            node_index, centre, half = frame
            node = gltf["nodes"][node_index]
            place = np.array(node.get("translation", [0, 0, 0]), dtype=np.float64) + centre
            node["translation"] = [float(v) for v in place]
            node["scale"] = [half, half, half]
    if frames:
        for key in ("extensionsUsed", "extensionsRequired"):
            gltf[key] = sorted(set(gltf.get(key, [])) | {"KHR_mesh_quantization"})
    for skin in gltf.get("skins", []):
        if "inverseBindMatrices" in skin:
            matrices = read_accessor(gltf, blob, skin["inverseBindMatrices"]).astype(np.float32)
            skin["inverseBindMatrices"] = out.add(matrices, FLOAT, "MAT4")
    inputs = {}
    gltf["animations"] = [pack_animation(gltf, blob, a, out, inputs) for a in gltf.get("animations", [])]
    if not gltf["animations"]:
        del gltf["animations"]
    data, views = out.finish()
    gltf["accessors"] = out.accessors
    gltf["bufferViews"] = views
    gltf["buffers"] = [{"byteLength": len(data)}]
    text = json.dumps(gltf, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(data)
    glb = struct.pack("<III", 0x46546C67, 2, total)
    glb += struct.pack("<II", len(text), 0x4E4F534A) + text
    glb += struct.pack("<II", len(data), 0x004E4942) + bytes(data)
    return glb, before, after


def entry(name, text):
    """One model's line of the table, laid out as prettier lays it out, so the file this writes needs no formatting afterwards."""
    key = name if name.isidentifier() else f'"{name}"'
    gap = " " if len(key) <= 4 else "\n    "
    return f'  {key}:{gap}"{text}",'


def main(exports=EXPORTS, target=TARGET):
    names = sorted(name for name in os.listdir(exports) if name.endswith(".glb"))
    if not names:
        raise SystemExit(f"No models in {exports}: run build_all.py first.")
    models = []
    for name in names:
        source = os.path.join(exports, name)
        glb, before, after = pack(source)
        models.append((name[:-4], base64.b64encode(glb).decode()))
        print(f"{name:18} {os.path.getsize(source):8} -> {len(glb):8} bytes, {before} corners -> {after} vertices")
    # The names are a list of their own and the table is typed by them: left to work the type out from text this long, the compiler gives up.
    lines = [
        "// Made by art/blender/pack.py from the models art/blender/build_all.py builds in Blender. Do not edit: build the art again.",
        "export const modelNames = [",
        *[f'  "{name}",' for name, _ in models],
        "] as const;",
        "",
        "export type ModelName = (typeof modelNames)[number];",
        "",
        "export const packed: Readonly<Record<ModelName, string>> = {",
        *[entry(name, text) for name, text in models],
        "};",
        "",
    ]
    os.makedirs(os.path.dirname(target), exist_ok=True)
    with open(target, "w") as file:
        file.write("\n".join(lines))
    print("wrote", target, os.path.getsize(target), "bytes")


if __name__ == "__main__":
    main(*sys.argv[1:3])
