"""Puts a recorded person's movement on the game's own skeleton: joint by joint, by how each one is turned in the world, away from the
arms-out pose every recording starts in. Elbows and knees come out as true hinges (one angle each), forearms as a twist."""
import numpy as np

UNIT = 0.056444  # metres to one unit of the recordings
FPS = 120

# The joints that turn every way, in the order they are written, and the recording's joint each is read from.
BALLS = {
    "pelvis": "Hips", "spine": "LowerBack", "spine2": "Spine", "chest": "Spine1", "neck": "Neck", "head": "Head",
    "clavicleL": "LeftShoulder", "clavicleR": "RightShoulder", "shoulderL": None, "shoulderR": None, "wristL": None, "wristR": None,
    "hipL": None, "hipR": None, "ankleL": None, "ankleR": None,
}
HINGES = ["elbowL", "elbowR", "foreL", "foreR", "kneeL", "kneeR", "toesL", "toesR"]
SIDES = (("L", "Left", 1.0), ("R", "Right", -1.0))


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def quat(m):
    """Rotation matrices to quaternions (x, y, z, w), without jumps from one frame to the next."""
    k = np.stack([1 + m[:, 0, 0] - m[:, 1, 1] - m[:, 2, 2], 1 - m[:, 0, 0] + m[:, 1, 1] - m[:, 2, 2],
                  1 - m[:, 0, 0] - m[:, 1, 1] + m[:, 2, 2], 1 + m[:, 0, 0] + m[:, 1, 1] + m[:, 2, 2]], 1)
    a, b, c = m[:, 2, 1] - m[:, 1, 2], m[:, 0, 2] - m[:, 2, 0], m[:, 1, 0] - m[:, 0, 1]
    d, e, f = m[:, 0, 1] + m[:, 1, 0], m[:, 0, 2] + m[:, 2, 0], m[:, 1, 2] + m[:, 2, 1]
    rows = np.stack([np.stack([k[:, 0], d, e, a], 1), np.stack([d, k[:, 1], f, b], 1),
                     np.stack([e, f, k[:, 2], c], 1), np.stack([a, b, c, k[:, 3]], 1)], 1)
    q = unit(rows[np.arange(len(m)), k.argmax(1)])
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0:
            q[i] = -q[i]
    return q


def basis(x, y, z):
    return np.stack([x, y, z], -1)


def turn_x(a):
    c, s, o, i = np.cos(a), np.sin(a), np.zeros_like(a), np.ones_like(a)
    return np.stack([i, o, o, o, c, -s, o, s, c], -1).reshape(-1, 3, 3)


def turn_y(a):
    c, s, o, i = np.cos(a), np.sin(a), np.zeros_like(a), np.ones_like(a)
    return np.stack([c, o, s, o, i, o, -s, o, c], -1).reshape(-1, 3, 3)


def smooth(x, sigma):
    """A gentle low pass along time, for the jitter of the markers."""
    r = int(sigma * 3 + 1); k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    p = np.pad(x, [(r, r)] + [(0, 0)] * (x.ndim - 1), mode="edge")
    return np.apply_along_axis(lambda v: np.convolve(v, k, "valid"), 0, p)


def hinge(upper, lower, near, sign):
    """The frame of a thigh or an upper arm whose joint below is a hinge: -y down the bone, +z the way an elbow bends (a knee bends the
    other way), and how far it is bent. `near` says which way that is while the limb is straight."""
    y = -unit(upper)
    across = sign * (lower - upper * np.sum(lower * upper, -1, keepdims=True))
    near = unit(near - y * np.sum(near * y, -1, keepdims=True))
    bent = np.linalg.norm(across, axis=-1, keepdims=True)
    w = np.clip((bent - 0.12) / 0.3, 0, 1); w = w * w * (3 - 2 * w)
    # Never flipped over by a limb bent a hair past straight.
    side = np.sum(unit(across) * near, -1, keepdims=True); w = w * np.clip((side + 0.2) / 0.5, 0, 1)
    z = unit(unit(across) * w + near * (1 - w))
    flex = np.arctan2(sign * np.sum(lower * z, -1), np.sum(lower * upper, -1))
    return basis(np.cross(y, z), y, z), np.maximum(flex, 0)


def retarget(b):
    """Every joint of the game's skeleton, frame by frame (120 a second), and where the hips and feet are, in lengths of the leg."""
    D = lambda name: b.world[1:, b.index[name]] @ b.world[0, b.index[name]].T
    P = lambda name: b.at[1:, b.index[name]] * UNIT
    world = {ours: D(theirs) for ours, theirs in BALLS.items() if theirs}
    hinges = {}
    forward = np.array([0.0, 0.0, 1.0])
    for s, side, sg in SIDES:
        up, low = unit(P(side + "ForeArm") - P(side + "Arm")), unit(P(side + "Hand") - P(side + "ForeArm"))
        world["shoulder" + s], hinges["elbow" + s] = hinge(up, low, D(side + "Arm") @ forward, 1.0)
        # At rest the arm hangs with the palm to the front; held out sideways, palm down, it is turned by these.
        out = np.array([[0, -sg, 0], [0, 0, -1], [sg, 0, 0]], float)
        palm = D(side + "Hand") @ out
        fore = world["shoulder" + s] @ turn_x(-hinges["elbow" + s])
        rel = quat(np.swapaxes(fore, 1, 2) @ palm); twist = np.unwrap(2 * np.arctan2(rel[:, 1], rel[:, 3]))
        twist -= 2 * np.pi * np.round(np.median(twist + sg * np.pi / 2) / (2 * np.pi))
        # A hand that hangs is turned a little less back than the markers have it, its palm to the thigh.
        hang = np.clip((-up[:, 1] - 0.6) / 0.35, 0, 1) * np.clip(1 - hinges["elbow" + s] / 1.5, 0, 1); twist = twist + sg * 0.4 * hang
        # A wrist cannot turn a forearm further than this.
        twist = np.clip(twist, -sg * np.pi / 2 - 1.5, -sg * np.pi / 2 + 1.5)
        hinges["fore" + s] = twist; world["fore" + s] = fore @ turn_y(twist); world["wrist" + s] = fore @ turn_y(sg * 0.4 * hang) @ np.swapaxes(fore, 1, 2) @ palm
        thigh, shin = unit(P(side + "Leg") - P(side + "UpLeg")), unit(P(side + "Foot") - P(side + "Leg"))
        world["hip" + s], hinges["knee" + s] = hinge(thigh, shin, D(side + "UpLeg") @ forward, -1.0)
        world["knee" + s] = world["hip" + s] @ turn_x(hinges["knee" + s]); world["ankle" + s] = D(side + "Foot")
        toe = quat(np.swapaxes(world["ankle" + s], 1, 2) @ D(side + "ToeBase")); hinges["toes" + s] = np.clip(np.unwrap(2 * np.arctan2(toe[:, 0], toe[:, 3])), -0.7, 0.5)
    over = {"spine": "pelvis", "spine2": "spine", "chest": "spine2", "neck": "chest", "head": "neck", "clavicleL": "chest", "clavicleR": "chest",
            "shoulderL": "clavicleL", "shoulderR": "clavicleR", "wristL": "foreL", "wristR": "foreR", "hipL": "pelvis", "hipR": "pelvis",
            "ankleL": "kneeL", "ankleR": "kneeR"}
    leg = np.linalg.norm(b.offsets[b.index["LeftLeg"]]) * UNIT + np.linalg.norm(b.offsets[b.index["LeftFoot"]]) * UNIT
    feet = {}
    for s, side, _ in SIDES:
        heel, ball = P(side + "Foot"), P(side + "ToeBase")
        feet[s] = (heel, ball)
    return {"feet": feet, "hinges": hinges, "hips": P("Hips"), "leg": leg, "over": over, "world": world}


def contacts(feet, still=0.45):
    """When each foot is on the ground, and how far off it the lower one is."""
    low = {s: np.minimum(h[:, 1] - np.percentile(h[:, 1], 3), t[:, 1] - np.percentile(t[:, 1], 3)) for s, (h, t) in feet.items()}
    down = {}
    for s, (h, t) in feet.items():
        slow = np.minimum(*[np.linalg.norm(np.gradient(smooth(p, 3), axis=0), axis=1) * FPS for p in (h, t)])
        on = (slow < still) & (low[s] < 0.06)
        # A step lasts a twelfth of a second at least, and so does a lift.
        k = np.ones(9) / 9; on = np.convolve(on.astype(float), k, "same") > 0.5
        down[s] = on
    lift = np.minimum(low["L"], low["R"]); lift = np.where(down["L"] | down["R"], 0, np.maximum(0, lift - 0.02))
    return down, smooth(lift, 3)
