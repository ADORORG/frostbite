"""The game's skeleton, found in a person: where each joint is, which way it lies in the shape as modelled, and what moves with it."""

import numpy as np

from human import joint

FINGERS = ("thumb", "index", "middle", "ring", "pinky")
SPINE = {"spine05": "pelvis", "spine04": "spine", "spine03": "spine", "spine02": "spine2", "spine01": "chest"}


def named(bone):
    """The game's joint (or joints, shared) that one of the base's bones becomes."""
    side = {"L": "L", "R": "R"}.get(bone[-1], "") if "." in bone else ""
    name = bone.split(".")[0]
    if name in SPINE:
        return {SPINE[name]: 1}
    if name.startswith(("root", "pelvis")):
        return {"pelvis": 1}
    if name.startswith("breast"):
        return {"chest": 1}
    if name.startswith("neck01"):
        return {"neck": 0.8, "chest": 0.2}
    if name.startswith("neck02"):
        return {"neck": 1}
    if name.startswith("neck03"):
        return {"neck": 0.6, "head": 0.4}
    if name in ("jaw",) or name.startswith(("tongue", "special04", "oris04", "oris03", "oris06.", "oris07")):
        return {"jaw": 1} if name == "jaw" or name.startswith("tongue") else {"head": 0.5, "jaw": 0.5}
    whole = {"clavicle": {f"clavicle{side}": 1}, "shoulder01": {f"clavicle{side}": 0.5, f"shoulder{side}": 0.5}}
    if name in whole:
        return whole[name]
    starts = {
        "upperarm": f"shoulder{side}", "lowerarm01": f"elbow{side}", "lowerarm02": f"fore{side}", "wrist": f"wrist{side}",
        "metacarpal": f"wrist{side}", "upperleg": f"hip{side}", "lowerleg": f"knee{side}", "foot": f"ankle{side}", "toe": f"toes{side}",
    }
    for start, to in starts.items():
        if name.startswith(start):
            return {to: 1}
    if name.startswith("finger"):
        finger, part = name[6:].split("-")
        return {f"{FINGERS[int(finger) - 1]}{side}{part}": 1}
    return {"head": 1}


def unit(v):
    return v / np.linalg.norm(v)


def facing(down, ahead):
    """The turn of a joint whose limb goes `down` and whose front is `ahead`."""
    y = -unit(down)
    z = unit(ahead - y * (ahead @ y))
    return np.stack([np.cross(y, z), y, z], -1)


class Skeleton:
    def __init__(self, base, verts):
        j = lambda name: joint(base, verts, name)
        same = np.eye(3)
        ahead = np.array([0, 0, 1.0])
        self.frames, self.up = {}, {}

        def add(name, up, at, turn=same):
            at = at.copy()
            if name in ("pelvis", "spine", "spine2", "chest", "neck", "head", "jaw"):
                at[0] = 0
            self.frames[name] = (turn, at)
            self.up[name] = up

        add("pelvis", None, (j("l-upper-leg") + j("r-upper-leg")) / 2 + [0, 0.02, 0])
        add("spine", "pelvis", j("spine-4"))
        add("spine2", "spine", j("spine-3"))
        add("chest", "spine2", j("spine-2"))
        add("neck", "chest", j("neck"))
        add("head", "neck", j("head"))
        add("jaw", "head", (j("jaw") + j("head")) / 2)
        for side, s in (("L", 1), ("R", -1)):
            k = side.lower()
            shoulder, elbow, hand = j(f"{k}-shoulder"), j(f"{k}-elbow"), j(f"{k}-hand")
            add(f"clavicle{side}", "chest", j(f"{k}-clavicle"))
            # Hanging, an arm stands a little off the body.
            lean = np.array([[np.cos(0.02), -s * np.sin(0.02), 0], [s * np.sin(0.02), np.cos(0.02), 0], [0, 0, 1]])
            add(f"shoulder{side}", f"clavicle{side}", shoulder, facing(lean.T @ (elbow - shoulder), ahead))
            add(f"elbow{side}", f"shoulder{side}", elbow, facing(hand - elbow, ahead))
            across = s * (j(f"{k}-finger-2-1") - j(f"{k}-finger-5-1"))
            y = -unit(hand - elbow)
            x = unit(across - y * (across @ y))
            palm = np.stack([x, y, np.cross(x, y)], -1)
            add(f"fore{side}", f"elbow{side}", (elbow + hand) / 2, palm)
            add(f"wrist{side}", f"fore{side}", hand, palm)
            for f, finger in enumerate(FINGERS):
                a = s * 0.5 if f == 0 else 0
                turn = palm @ np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
                for part in (1, 2, 3):
                    up = f"wrist{side}" if part == 1 else f"{finger}{side}{part - 1}"
                    add(f"{finger}{side}{part}", up, j(f"{k}-finger-{f + 1}-{part}"), turn)
            hip, knee, ankle, toe = (j(f"{k}-{n}") for n in ("upper-leg", "knee", "ankle", "toe-2-1"))
            add(f"hip{side}", "pelvis", hip, facing(knee - hip, ahead))
            add(f"knee{side}", f"hip{side}", knee, facing(ankle - knee, ahead))
            foot = unit((toe - ankle) * [1, 0, 1])
            foot = unit(foot * 0.6 + ahead * 0.4)
            add(f"ankle{side}", f"knee{side}", ankle, facing(np.array([0, -1.0, 0]), foot))
            add(f"toes{side}", f"ankle{side}", np.array([toe[0], toe[1] * 0.7, toe[2]]), facing(np.array([0, -1.0, 0]), foot))
        self.names = list(self.frames)
        self.offsets = {}
        for name, up in self.up.items():
            turn, at = self.frames[up] if up else (same, np.zeros(3))
            self.offsets[name] = turn.T @ (self.frames[name][1] - at)
        # Standing straight, how high the pelvis is.
        far = lambda a, b: np.linalg.norm(self.frames[a][1] - self.frames[b][1])
        thigh, shin = far("hipL", "kneeL"), far("kneeL", "ankleL")
        self.legs = thigh + shin + self.frames["ankleL"][1][1] - self.offsets["hipL"][1]
        self.offsets["pelvis"] = np.array([0, self.legs, 0])
        top = verts[: base.ranges["body"][0][1] + 1, 1].max()
        chest = self.frames["neck"][1][1] - self.frames["pelvis"][1][1]
        self.build = {
            "foot": far("ankleL", "toesL") * 1.45, "forearm": far("elbowL", "wristL"), "hand": far("wristL", "middleL1") * 1.9,
            "head": (top - self.frames["head"][1][1]) / 2.1, "hip": self.offsets["hipL"][0] / 0.62, "limb": 0.027 * top,
            "neck": far("neck", "head"), "shin": shin, "shoulder": abs(self.frames["shoulderL"][1][0]), "thigh": thigh, "torso": chest,
            "upperArm": far("shoulderL", "elbowL"),
        }
        self.height = self.legs + top - self.frames["pelvis"][1][1]
        self.share = np.zeros((len(base.bones), len(self.names)))
        for b, bone in enumerate(base.bones):
            for name, part in named(bone).items():
                self.share[b, self.names.index(name)] += part

    def weights(self, on_base):
        """The four joints each vertex hangs from most, and how much from each (adding to 255)."""
        full = on_base @ self.share
        full /= np.maximum(full.sum(1), 1e-9)[:, None]
        order = np.argsort(-full, axis=1)[:, :4]
        picked = np.take_along_axis(full, order, 1)
        picked /= picked.sum(1)[:, None]
        whole = np.floor(picked * 255 + 0.5).astype(int)
        whole[:, 0] += 255 - whole.sum(1)
        return order.astype(np.uint8), np.clip(whole, 0, 255).astype(np.uint8)
