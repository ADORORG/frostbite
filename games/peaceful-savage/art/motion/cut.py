"""Cuts a piece out of a recording: faced to the front, brought back to where it began, its end led into its start when it goes round."""
import glob, os
import numpy as np
from bvh import Bvh
from retarget import BALLS, FPS, HINGES, contacts, quat, retarget, smooth, turn_y

DATA = os.environ.get("CMU", "/tmp/mocap-try/cmu/data")
_read = {}


def load(name):
    if name not in _read:
        _read[name] = retarget(Bvh(glob.glob(f"{DATA}/*/{name}.bvh")[0]))
        m = _read[name]; pace = np.linalg.norm(m["hips"][-1] - m["hips"][0]) / len(m["hips"]) * FPS
        # A runner's foot is on the ground so short a time that it never comes quite to rest.
        m["down"], m["lift"] = contacts(m["feet"], 1.1 if pace > 2.4 else 0.45)
    return _read[name]


def heading(m):
    """Which way the body faces, frame by frame (0 is toward +z): between the hips and the chest."""
    z = m["world"]["pelvis"][:, :, 2] + m["world"]["chest"][:, :, 2]
    return np.unwrap(np.arctan2(z[:, 0], z[:, 2]))


def features(m, a, b, yaw):
    r = turn_y(np.full(b - a, -yaw)); out = []
    for j in ("pelvis", "chest", "shoulderL", "shoulderR", "foreL", "foreR", "hipL", "hipR", "kneeL", "kneeR"):
        out.append((r @ m["world"][j][a:b])[:, :, 1])
    p = np.concatenate(out, 1)
    return np.concatenate([p, np.gradient(p, axis=0) * 12], 1)


def seam(m, a, b, slack):
    """The end near `b` that is most like the start."""
    yaw = np.median(heading(m)[a:b]); reach = int(slack * FPS); n = len(m["hips"])
    f = features(m, max(0, a), min(n, b + reach + 8), yaw); first = f[0:6].mean(0)
    lo = b - reach - a; hi = min(b + reach - a, len(f) - 6)
    best = min(range(lo, hi), key=lambda k: np.linalg.norm(f[k:k + 6].mean(0) - first))
    return a + best


def slerp(p, q, t):
    d = np.sum(p * q, -1, keepdims=True); q = np.where(d < 0, -q, q); d = np.clip(np.abs(d), 0, 1); th = np.arccos(d); s = np.sin(th)
    near = s < 1e-4; s = np.where(near, 1, s)
    r = np.where(near, p + (q - p) * t, (np.sin((1 - t) * th) * p + np.sin(t * th) * q) / s)
    return r / np.linalg.norm(r, axis=-1, keepdims=True)


def at(x, t, turning=False):
    """`x` at whole and part frames `t`."""
    i = np.clip(np.floor(t).astype(int), 0, len(x) - 2); f = np.clip(t - i, 0, 1)
    if turning: return slerp(x[i], x[i + 1], f[:, None])
    return x[i] * (1 - f.reshape(-1, *[1] * (x.ndim - 1))) + x[i + 1] * f.reshape(-1, *[1] * (x.ndim - 1))


def cut(name, a, b, fps, loop=False, slack=0.0, face="hips", lead=0.25):
    """Seconds `a` to `b` of a recording at `fps` frames a second."""
    m = load(name); n = len(m["hips"]); a = int(a * FPS); b = min(n - 1, int(b * FPS))
    if loop and slack: b = seam(m, a, b, slack)
    h = heading(m); trend = (h[b] - h[a]) / (b - a) if loop else 0.0
    # The way they face, less any turn made from start to end; the hips' own steps are laid along it again.
    yaw = np.median(h[a:b] - trend * (np.arange(a, b) - a)) if face == "hips" else h[a] + face
    count = max(2, round((b - a) / FPS * fps)); t = a + np.arange(count + (0 if loop else 1)) * (b - a) / count
    R = turn_y(-(yaw + trend * (np.arange(n) - a)))
    turns = {}
    for j in BALLS:
        w = m["world"][j]
        q = quat(R @ w) if j == "pelvis" else quat(np.swapaxes(m["world"][m["over"][j]], 1, 2) @ w)
        turns[j] = smooth(q, 2.5); turns[j] /= np.linalg.norm(turns[j], axis=1, keepdims=True)
    bends = {j: smooth(m["hinges"][j], 2.5) for j in HINGES}
    steps = np.einsum("fab,fb->fa", R, np.gradient(smooth(m["hips"], 2.5), axis=0)); hips = np.cumsum(steps, 0)[:, [0, 2]] / m["leg"]
    drift = (hips[b] - hips[a]) if loop else np.zeros(2)
    line = lambda k: (k - a)[:, None] / (b - a) * drift
    out = {"turns": {j: at(q, t, True) for j, q in turns.items()}, "bends": {j: at(x, t) for j, x in bends.items()}}
    out["place"] = at(hips, t) - line(t); out["lift"] = at(m["lift"], t) / m["leg"]
    out["down"] = {s: m["down"][s][np.clip(np.round(t).astype(int), 0, n - 1)] for s in "LR"}
    if loop and lead:
        # The last stretch turns, little by little, into the stretch before the start.
        k = int(lead * fps); k = min(k, int(a / FPS * fps), count // 3)
        if k > 0:
            tail = np.arange(count - k, count); u = (np.arange(k) + 1) / (k + 1); u = (u * u * (3 - 2 * u))[:, None]; before = a - (count - tail) * (b - a) / count
            for j, q in turns.items(): out["turns"][j][tail] = slerp(out["turns"][j][tail], at(q, before, True), u)
            for j, x in bends.items(): out["bends"][j][tail] = out["bends"][j][tail] * (1 - u[:, 0]) + at(x, before) * u[:, 0]
            out["place"][tail] = out["place"][tail] * (1 - u) + (at(hips, before) - line(before)) * u
    out["place"] -= out["place"].mean(0) if loop else out["place"][0]
    out.update(fps=count / ((b - a) / FPS), loop=loop, seconds=(b - a) / FPS, stride=float(np.linalg.norm(hips[b] - hips[a])))
    return out


def strikes(name, side="Left"):
    """When a foot comes down, in seconds."""
    m = load(name); d = m["down"][side[0]]
    return (np.where(d[1:] & ~d[:-1])[0] + 1) / FPS


UPPER = ("spine", "spine2", "chest", "neck", "head", "clavicleL", "clavicleR", "shoulderL", "shoulderR", "wristL", "wristR", "elbowL", "elbowR", "foreL", "foreR")


def carry(legs, top, much=1.0):
    """One person's stride under another's shoulders: the arms, back and head of `top`, step for step with the legs of `legs`."""
    n = len(legs["lift"]); k = np.arange(n) * len(top["lift"]) / n
    for kind, turning in (("turns", True), ("bends", False)):
        for j in legs[kind]:
            if j in UPPER:
                x = np.concatenate([top[kind][j], top[kind][j][:1]]); y = at(x, k, turning)
                legs[kind][j] = slerp(legs[kind][j], y, much) if turning else legs[kind][j] * (1 - much) + y * much
    return legs


def times(p, q):
    """One turn after another (x, y, z, w): `q` first, inside `p`."""
    a, b, c, d = np.moveaxis(p, -1, 0); x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z], -1)


def about_x(degrees):
    """A nod: forward and down is more than nothing."""
    a = np.radians(np.asarray(degrees, float)) / 2
    return np.stack([np.sin(a), a * 0, a * 0, np.cos(a)], -1)


back = lambda q: q * [-1, -1, -1, 1]
none = np.array([0, 0, 0, 1.0])
other = lambda j: j[:-1] + {"L": "R", "R": "L"}[j[-1]] if j[-1] in "LR" else j


def even(c):
    """A stride made regular: half its own, half its own in the looking glass a step on, so the left arm swings as the right one does."""
    n = len(c["lift"]); k = (np.arange(n) + n / 2) % n
    round_ = lambda x: np.concatenate([x, x[:1]])
    glass = lambda j, x: x * [1, -1, -1, 1]
    turns = {j: slerp(q, at(round_(glass(j, c["turns"][other(j)])), k, True), 0.5) for j, q in c["turns"].items()}
    # In the glass a forearm twists the other way; what bends, bends the same.
    bends = {j: (x + at(round_(c["bends"][other(j)] * (-1 if j.startswith("fore") else 1)), k)) / 2 for j, x in c["bends"].items()}
    c.update(turns=turns, bends=bends, place=(c["place"] + at(round_(c["place"] * [-1, 1]), k)) / 2, lift=(c["lift"] + at(round_(c["lift"]), k)) / 2)
    left, right = c["down"]["L"], c["down"]["R"]; h = np.round(k).astype(int) % n
    c["down"] = {"L": left, "R": left[h]}
    return c


def poised(c, lean=1.0, sway=0.6, look=0.25):
    """Carries them well: the back `lean` degrees forward and no more, the neck held up over it, and the head level, looking where they go.
    `sway` and `look` are how much of the back's and the head's own movement is kept: a recorded actor watches the floor for the markers."""
    t = c["turns"]; tall = ("spine", "spine2", "chest")
    trunk = lambda: times(times(times(t["pelvis"], t["spine"]), t["spine2"]), t["chest"])
    ahead = lambda q: np.stack([2 * (q[:, 0] * q[:, 2] + q[:, 1] * q[:, 3]), 2 * (q[:, 1] * q[:, 2] - q[:, 0] * q[:, 3]), 1 - 2 * (q[:, 0] ** 2 + q[:, 1] ** 2)], -1)
    # (Bent evenly over the three joints of the back; once round again for what the first time leaves.)
    for _ in range(2):
        now = -np.degrees(np.arcsin(np.clip(ahead(trunk())[:, 1], -1, 1))); want = lean + (now - now.mean()) * sway
        for j in tall: t[j] = times(t[j], about_x((want - now) / 3))
    chest = trunk(); n = len(chest)
    t["neck"] = times(np.tile(about_x(-0.6 * lean), (n, 1)), slerp(np.tile(none, (n, 1)), t["neck"], 0.2))
    neck = times(chest, t["neck"]); seen = times(neck, t["head"])
    mean = seen.mean(0) / np.linalg.norm(seen.mean(0))
    level = slerp(np.tile(none, (n, 1)), times(np.tile(back(mean), (n, 1)), seen), look)
    t["head"] = times(back(neck), level); t["head"] /= np.linalg.norm(t["head"], axis=1, keepdims=True)
    return c


def eased(c, much=0.6):
    """Lets the arms hang longer as they swing: an elbow bends that much of what it did, over how straight it gets."""
    for j in ("elbowL", "elbowR"):
        low = c["bends"][j].min(); c["bends"][j] = low + (c["bends"][j] - low) * much
    return c


def closer(c, much):
    """Dances nearer one spot than the dancer did."""
    c["place"] = c["place"] * much
    return c
