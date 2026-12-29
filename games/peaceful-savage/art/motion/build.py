"""Cuts every movement from the recordings and writes them for the game, as small whole numbers.

    git clone --filter=blob:none https://github.com/una-dinosauria/cmu-mocap   # the CMU Graphics Lab motion capture database, as BVH
    CMU=cmu-mocap/data python3 build.py

The recordings are from mocap.cs.cmu.edu, free for any use; the database was created with funding from NSF EIA-0196217."""
import base64, json
import numpy as np
from moves import MOVES
from retarget import BALLS, HINGES

OUT = __file__.rsplit("/", 1)[0] + "/../../src/view/body/data/moves.json"
TURN, BEND, PLACE = 32767, 10000, 8192


def pack(c):
    n = len(c["lift"]); cols = []
    for j in BALLS:
        q = c["turns"][j]; q = np.where(q[:, 3:] < 0, -q, q); cols.append(q[:, :3] * TURN)
    cols += [(c["bends"][j] * BEND)[:, None] for j in HINGES]
    cols += [c["place"] * PLACE, c["lift"][:, None] * PLACE, (c["down"]["L"] * 1 + c["down"]["R"] * 2)[:, None]]
    rows = np.clip(np.round(np.concatenate(cols, 1)), -32768, 32767).astype("<i2")
    return {"fps": round(c["fps"], 3), "frames": n, "loop": c["loop"], "stride": round(c["stride"], 3), "data": base64.b64encode(rows.tobytes()).decode()}


if __name__ == "__main__":
    made = {name: pack(cut()) for name, cut in MOVES.items()}
    json.dump({"balls": list(BALLS), "hinges": list(HINGES), "moves": made}, open(OUT, "w"), separators=(",", ":"))
    print(len(made), "movements,", sum(m["frames"] for m in made.values()), "frames,", round(sum(len(m["data"]) for m in made.values()) / 1000), "KB")
