"""Reads a BVH file: its skeleton, and every joint's rotation and the hips' place, frame by frame."""
import numpy as np

def rot(axis, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a); z, o = np.zeros_like(a), np.ones_like(a)
    m = {"X": [o, z, z, z, c, -s, z, s, c], "Y": [c, z, s, z, o, z, -s, z, c], "Z": [c, -s, z, s, c, z, z, z, o]}[axis]
    return np.stack(m, -1).reshape(*np.shape(a), 3, 3)

class Bvh:
    def __init__(self, path):
        names, parents, offsets, chans, stack = [], [], [], [], []
        lines = open(path).read().replace("\r", "").split("\n"); k = 0
        while not lines[k].startswith("MOTION"):
            w = lines[k].split()
            if not w: k += 1; continue
            if w[0] in ("ROOT", "JOINT"): names.append(w[1]); parents.append(stack[-1] if stack else -1); offsets.append(None); chans.append([]); cur = len(names) - 1
            elif w[0] == "End": names.append(names[stack[-1]] + "_End"); parents.append(stack[-1]); offsets.append(None); chans.append([]); cur = len(names) - 1
            elif w[0] == "{": stack.append(cur)
            elif w[0] == "}": stack.pop()
            elif w[0] == "OFFSET": offsets[stack[-1]] = [float(x) for x in w[1:4]]
            elif w[0] == "CHANNELS": chans[stack[-1]] = w[2:]
            k += 1
        n = int(lines[k + 1].split()[1]); self.dt = float(lines[k + 2].split()[2])
        data = np.array([[float(x) for x in l.split()] for l in lines[k + 3 : k + 3 + n] if l.strip()])
        self.names, self.parents, self.offsets = names, parents, np.array(offsets)
        F = len(data); J = len(names); self.local = np.tile(np.eye(3), (F, J, 1, 1)); self.root = np.zeros((F, 3)); at = 0
        for j, cs in enumerate(chans):
            m = np.tile(np.eye(3), (F, 1, 1))
            for c in cs:
                v = data[:, at]; at += 1
                if c.endswith("position"): self.root[:, "XYZ".index(c[0])] = v
                else: m = m @ rot(c[0], v)
            self.local[:, j] = m
        self.index = {n: i for i, n in enumerate(names)}
        self.world, self.at = self.fk()

    def fk(self):
        F, J = self.local.shape[:2]; w = np.zeros((F, J, 3, 3)); p = np.zeros((F, J, 3))
        for j in range(J):
            q = self.parents[j]
            if q < 0: w[:, j] = self.local[:, j]; p[:, j] = self.root
            else: w[:, j] = w[:, q] @ self.local[:, j]; p[:, j] = p[:, q] + np.einsum("fab,b->fa", w[:, q], self.offsets[j])
        return w, p
