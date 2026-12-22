import { Quaternion, Vector3 } from "three";

import { holdWorld, reach } from "./ik.ts";
import type { BeastRig, BoneName } from "./rig.ts";

// Keeping the paws where a pose put them while the body above them moves: remember where each paw is and which way its knee bends, let
// the body sway, breathe and follow through, then bend the legs to put every paw back exactly where it was.
const legs: readonly (readonly [BoneName, BoneName, BoneName])[] = [
  ["frontTopL", "frontMiddleL", "frontLowL"],
  ["frontTopR", "frontMiddleR", "frontLowR"],
  ["hindTopL", "hindMiddleL", "hindLowL"],
  ["hindTopR", "hindMiddleR", "hindLowR"],
];

export interface Planted {
  // Remembers the paws as they are now (the bones' world places must be up to date).
  note(rig: BeastRig): void;
  // Puts them back.
  hold(rig: BeastRig): void;
}

export function createPlanted(): Planted {
  const kept = legs.map(() => ({
    at: new Vector3(),
    bend: new Vector3(),
    turn: new Quaternion(),
  }));
  const top = new Vector3();
  const middle = new Vector3();
  return {
    hold(rig) {
      legs.forEach(([topName, middleName, lowName], i) => {
        const paw = kept[i];
        if (paw === undefined) return;
        const { bones } = rig;
        const limb = {
          end: bones[lowName],
          middle: bones[middleName],
          top: bones[topName],
        };
        reach(limb, paw.at, paw.bend);
        holdWorld(limb.end, paw.turn);
      });
    },
    note(rig) {
      legs.forEach(([topName, middleName, lowName], i) => {
        const paw = kept[i];
        if (paw === undefined) return;
        const { bones } = rig;
        bones[lowName].getWorldPosition(paw.at);
        bones[lowName].getWorldQuaternion(paw.turn);
        bones[topName].getWorldPosition(top);
        bones[middleName].getWorldPosition(middle);
        // The way the knee stands out from the straight line between hip and paw.
        const line = paw.bend.subVectors(paw.at, top).normalize();
        const out = middle.sub(top);
        out.addScaledVector(line, -out.dot(line));
        paw.bend.copy(out).normalize();
      });
    },
  };
}
