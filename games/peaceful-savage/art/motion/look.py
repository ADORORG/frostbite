"""Draws cut pieces on the game's own skeletons, from the front and the side, to look at."""
import json, sys
import cv2, numpy as np
from retarget import turn_x, turn_y

HERE = __file__.rsplit("/", 1)[0]
PARENTS = {"spine": "pelvis", "spine2": "spine", "chest": "spine2", "neck": "chest", "head": "neck"}
for s in "LR":
    PARENTS |= {f"clavicle{s}": "chest", f"shoulder{s}": f"clavicle{s}", f"elbow{s}": f"shoulder{s}", f"fore{s}": f"elbow{s}", f"wrist{s}": f"fore{s}",
                f"middle{s}1": f"wrist{s}", f"thumb{s}2": f"wrist{s}", f"hip{s}": "pelvis", f"knee{s}": f"hip{s}", f"ankle{s}": f"knee{s}", f"toes{s}": f"ankle{s}"}


def mat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def stand(hero, clip, k):
    o = {n: np.array(v) for n, v in hero["offsets"].items()}; leg = hero["legs"]; W = {"pelvis": mat(clip["turns"]["pelvis"][k])}
    P = {"pelvis": np.array([clip["place"][k][0] * leg, 0, clip["place"][k][1] * leg])}
    for j, p in PARENTS.items():
        if j in clip["turns"]: r = mat(clip["turns"][j][k])
        elif j in clip["bends"]:
            a = np.array([clip["bends"][j][k]]); r = turn_x(-a)[0] if j[:5] == "elbow" else turn_y(a)[0] if j[:4] == "fore" else turn_x(a)[0]
        else: r = np.eye(3)
        off = o[j] + (o[j[:-1] + "1"] if j.startswith("thumb") else 0); P[j] = P[p] + W[p] @ off; W[j] = W[p] @ r
    low = []
    for s in "LR":
        sole = o["ankle" + s][1] + o["knee" + s][1] + o["hip" + s][1] + leg
        low += [(P["ankle" + s] + W["ankle" + s] @ [0, -sole, -sole * .6])[1], (P["toes" + s] + W["toes" + s] @ [0, -(sole + o["toes" + s][1]), 0])[1]]
    up = clip["lift"][k] * leg - min(low)
    for j in P: P[j] = P[j] + [0, up, 0]
    return P, W


def draw(hero, clip, ks, W=130, H=210, yaw=0.0):
    out = []
    s = (H - 24) / 2.35
    for k in ks:
        img = np.full((H, W * 2, 3), 24, np.uint8); P, R = stand(hero, clip, k); cv2.line(img, (0, H - 10), (2 * W, H - 10), (60, 60, 60), 1)
        for v, t in enumerate((yaw, yaw - np.pi / 2)):
            c, d = np.cos(t), np.sin(t); q = lambda p: (int(W * v + W / 2 + (p[0] * c + p[2] * d) * s), int(H - 10 - p[1] * s))
            for j, p in PARENTS.items():
                col = (90, 200, 255) if j[-1] == "L" or j[-2:-1] == "L" else (255, 170, 90) if j[-1] == "R" or j[-2:-1] == "R" else (220, 220, 220)
                cv2.line(img, q(P[p]), q(P[j]), col, 1 if j[:5] in ("thumb",) else 2, cv2.LINE_AA)
            top = P["head"] + R["head"] @ [0, .16, 0]; cv2.circle(img, q(P["head"] + R["head"] @ [0, .09, .0]), int(.1 * s), (220, 220, 220), 1, cv2.LINE_AA); cv2.line(img, q(P["head"] + R["head"] @ [0, .08, .09]), q(P["head"] + R["head"] @ [0, .08, .15]), (120, 255, 160), 1)
            for f in "LR":
                if clip["down"][f][k]: cv2.circle(img, q(P["toes" + f]), 3, (80, 80, 255), -1)
        cv2.putText(img, f"{k / clip['fps']:.2f}", (3, 12), 0, .36, (160, 160, 160), 1); out.append(img)
    return np.concatenate(out, 1)


def sheet(path, rows, columns=10):
    pics = []
    for name, hero, clip in rows:
        n = len(clip["lift"]); r = draw(json.load(open(f"{HERE}/../../src/view/body/data/{hero}.json")), clip, np.linspace(0, n - 1, columns).round().astype(int))
        cv2.putText(r, f"{name} ({hero}) {clip['seconds']:.2f}s stride {clip['stride']:.2f}", (30, 206), 0, .42, (120, 255, 160), 1); pics.append(r)
    i = np.concatenate(pics, 0); cv2.imwrite(path, i); print(path, i.shape)
