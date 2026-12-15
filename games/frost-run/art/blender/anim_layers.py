"""The building blocks of every hero clip: waves and easing, a rig's roles, and the layers (eyes, tails, legs, arms, wings) clips are made of."""
import math


TAU = math.tau


def s(t, phase=0.0):
    return math.sin(TAU * (t + phase))


def c(t, phase=0.0):
    return math.cos(TAU * (t + phase))


def ease(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def bump(t, start, end):
    """0 outside [start, end], rising to 1 and back inside it."""
    if t <= start or t >= end:
        return 0.0
    return math.sin(math.pi * (t - start) / (end - start))


def merge_pose(*poses):
    out = {}
    for pose in poses:
        for bone, spec in pose.items():
            cur = out.setdefault(bone, {})
            for key, val in spec.items():
                if key == "scale":
                    old = cur.get(key, (1, 1, 1))
                    cur[key] = tuple(a * b for a, b in zip(old, val))
                else:
                    old = cur.get(key, (0, 0, 0))
                    cur[key] = tuple(a + b for a, b in zip(old, val))
    return out


class Rig:
    def __init__(self, roles):
        self.roles = roles

    def has(self, role):
        return bool(self.roles.get(role))

    def get(self, role, default=None):
        return self.roles.get(role, default)


def eyes(rig, open_=1.0):
    return {e: {"scale": (1, max(open_, 0.08), 1)} for e in rig.get("eyes", [])}


def tails(rig, swing_x=0.0, swing_z=0.0, phase=0.0, t=0.0, wave=8.0, follow=1.0):
    """Every chain sways; deeper links lag and swing wider, like cloth or a tail."""
    pose = {}
    for chain in rig.get("tails", []):
        for i, bone in enumerate(chain):
            lag = 0.12 * i
            pose[bone] = {"rot": (swing_x * follow + wave * s(t, phase - lag) * (1 + 0.4 * i), 0, swing_z + 0.6 * wave * c(t, phase - lag))}
    return pose


def legs_stride(rig, t, stride=28.0, lift=0.05, knee=30.0):
    """A walk or run cycle for leg chains [(thigh, shin, foot, side)] or stubby feet [(foot, side)]."""
    pose = {}
    for thigh, shin, foot, side in rig.get("legs", []):
        ph = 0.0 if side > 0 else 0.5
        swing = -stride * s(t, ph)
        bend = knee * max(0.0, c(t, ph)) + 6
        pose[thigh] = {"rot": (swing, 0, 0)}
        if shin:
            pose[shin] = {"rot": (bend, 0, 0)}
        if foot:
            pose[foot] = {"rot": (-bend * 0.5 - swing * 0.3, 0, 0)}
    for foot, side in rig.get("feet", []):
        ph = 0.0 if side > 0 else 0.5
        pose[foot] = {"loc": (0, 0.11 * s(t, ph), lift * max(0.0, c(t, ph))), "rot": (12 * c(t, ph), 0, 0)}
    for thigh, shin, foot, side in rig.get("quad_legs", []):
        ph = 0.0 if side > 0 else 0.5
        swing = -stride * s(t, ph)
        pose[thigh] = {"rot": (swing, 0, 0)}
        if shin:
            pose[shin] = {"rot": (knee * max(0.0, c(t, ph)) + 4, 0, 0)}
    return pose


def arms_swing(rig, t, amount=30.0, spread=8.0):
    pose = {}
    for arm, fore, side in rig.get("arms", []):
        ph = 0.5 if side > 0 else 0.0
        pose[arm] = {"rot": (-amount * s(t, ph), 0, -side * spread)}
        if fore:
            pose[fore] = {"rot": (-20 - 10 * max(0.0, s(t, ph)), 0, 0)}
    return pose


def wings(rig, flap=0.0, fold=0.0):
    pose = {}
    for wing, tip, side in rig.get("wings", []):
        pose[wing] = {"rot": (flap, 0, side * fold)}
        if tip:
            pose[tip] = {"rot": (flap * 0.6, 0, side * fold * 0.5)}
    return pose
