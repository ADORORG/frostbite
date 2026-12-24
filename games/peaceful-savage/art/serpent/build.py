"""Builds the great snake: MPFB_DATA=.../mpfb/data python3 build.py, writing src/view/world/data/serpent.json (see README, "How the snake was
made"). Needs Blender as a module (bpy), numpy, scipy and scikit-image, and MakeHuman's CC0 base mesh and targets."""

import base64
import json
import os

import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)

from coil import LENGTHS, LONG, WIDE, length  # noqa: E402
from crown import EYE, EYE_ROUND, crown  # noqa: E402
from folk import Folk  # noqa: E402
from coil import thinned  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../src/view/world/data/serpent.json")


def text(array):
    return base64.b64encode(np.ascontiguousarray(array).tobytes()).decode()


def packed(at, to, open_, marks, faces):
    """Whole numbers: where each corner is, its way, and three things about it (how open to the light, what it is, whose)."""
    assert len(at) < 65536
    # A corner with no way of its own (its triangles cancel out) faces away from the middle.
    long = np.linalg.norm(to, axis=1)
    out = at * [1, 1, 0] + [0, 1e-3, 0]
    to = np.where((long < 0.5)[:, None], out / np.linalg.norm(out, axis=1)[:, None], to / np.maximum(long, 1e-9)[:, None])
    low = at.min(0) - 1e-4
    span = float((at.max(0) - low).max()) + 1e-4
    about = np.stack([np.clip(open_ * 1.12, 0, 1), marks[:, 0], marks[:, 1]], 1)
    # In the order they are first used, so what is used together lies together.
    order = np.unique(faces.ravel(), return_index=True)
    seen = order[0][np.argsort(order[1])]
    back = np.zeros(len(at), int)
    back[seen] = np.arange(len(seen))
    return {
        "about": text(np.round(about[seen] * 255).astype(np.uint8)), "at": text(np.round((at[seen] - low) / span * 65535).astype("<u2")),
        "index": text(back[faces].astype("<u2")), "low": [round(float(x), 5) for x in low], "span": round(span, 6),
        "to": text(np.round(np.clip(to[seen], -1, 1) * 127).astype(np.int8)),
    }


def sleeper():
    """One of them alone, small and plain, for the lights they become when they are let go."""
    folk = Folk("elder", "curled", ())
    head = folk.head > 0.5
    pieces = [thinned(folk.at, folk.quads[head[folk.quads].all(1)], np.zeros(len(folk.at)), 130), thinned(folk.robe, folk.robe_quads, np.zeros(len(folk.robe)), 210)]
    at = np.concatenate([p[0] for p in pieces])
    faces = np.concatenate([pieces[0][1], pieces[1][1] + len(pieces[0][0])])
    flat = np.cross(at[faces[:, 1]] - at[faces[:, 0]], at[faces[:, 2]] - at[faces[:, 0]])
    to = np.zeros_like(at)
    for k in range(3):
        np.add.at(to, faces[:, k], flat)
    to /= np.maximum(np.linalg.norm(to, axis=1), 1e-12)[:, None]
    return at - at.mean(0), to, np.ones(len(at)), np.ones((len(at), 2)), faces


made = {}
for name in LENGTHS:
    made[name] = packed(*length(name, 1.0))
    made[f"{name}-far"] = packed(*length(name, 0.2))
made["head"] = packed(*crown(7600))
made["head-far"] = packed(*crown(1500))
made["sleeper"] = packed(*sleeper())
facts = {"eye": [float(x) for x in EYE], "eyeRound": EYE_ROUND, "long": LONG, "wide": WIDE}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump({"facts": facts, "shapes": made}, open(OUT, "w"))
for name, shape in made.items():
    print(name, len(shape["index"]) * 3 // 4 // 6, "triangles")
print(os.path.getsize(OUT) // 1024, "KB")
