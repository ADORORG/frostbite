import { Vector3 } from "three";

import type { Candidate } from "../rules/act.ts";
import { heroIds } from "../rules/constants.ts";
import { groundAt } from "./world/ground.ts";

// How high over the floor the prompt for a thing hangs, in metres: over somebody's head, over what lies on the ground, by the hand that
// would be laid on the tree, and over whatever stands about as high as a table.
const low = new Set(["bed", "clue", "thread"]);
const heads = { ali: 2.15, heerah: 2, kai: 1.3, zora: 1.75 } as const;

export function hangingOver({ at, target }: Candidate): Vector3 {
  const hero = heroIds.find((id) => "id" in target && target.id === id);
  const high =
    hero !== undefined
      ? heads[hero]
      : low.has(target.kind)
        ? 0.7
        : target.kind === "grey"
          ? 1.8
          : "id" in target && target.id === "tree"
            ? 1.75
            : "id" in target && target.id === "deck"
              ? 1.3
              : 1.5;
  const [x, z] = [at.x / 1000, at.z / 1000];
  return new Vector3(x, groundAt(x, z) + high, z);
}
