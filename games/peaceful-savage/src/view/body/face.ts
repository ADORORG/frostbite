import type { Object3D, SkinnedMesh } from "three";

import type { Tone } from "../palette.ts";
import { eyesOf } from "./eyes.ts";
import type { PackedPerson } from "./people.ts";

// A face that moves: the shape of each feeling (sculpted on the person, `art/people/family.py`) eased into, lids that blink, brows that
// lift, and eyes that turn to what the head turns to.
export type Expression = "calm" | "open" | "smile" | "smirk" | "worry";
export const expressions: readonly Expression[] = [
  "calm",
  "open",
  "smile",
  "smirk",
  "worry",
];

export interface Face {
  blink(closed: number): void;
  brows(lift: number): void;
  look(yaw: number, pitch: number): void;
  // Eases into what has been asked.
  settle(dt: number): void;
  show(expression: Expression): void;
}

export const lookNames = [
  "blink",
  "brows",
  "frown",
  "grin",
  "open",
  "smile",
  "smirk",
  "wide",
  "worry",
] as const;
type LookName = (typeof lookNames)[number];

const feeling: Readonly<
  Record<Expression, Readonly<Partial<Record<LookName, number>>>>
> = {
  calm: { smile: 0.12 },
  open: { open: 0.55, smile: 0.25, wide: 0.75 },
  smile: { grin: 0.55, smile: 0.6 },
  smirk: { brows: 0.15, smirk: 0.95 },
  worry: { worry: 1 },
};

export function faceOf(
  meshes: readonly SkinnedMesh[],
  head: Object3D,
  person: PackedPerson,
  tone: Tone,
  young: boolean,
  fine: number,
): Face {
  const eyes = eyesOf(head, person.eyes, tone, young, fine);
  const now = new Map<LookName, number>(lookNames.map((name) => [name, 0]));
  let expression: Expression = "calm";
  let shut = 0;
  let lift = 0;
  let begun = false;
  return {
    blink(closed) {
      shut = Math.min(1, Math.max(0, closed));
    },
    brows(value) {
      lift = value;
    },
    look(yaw, pitch) {
      eyes.look(yaw, -pitch);
    },
    settle(dt) {
      const share = begun ? 1 - Math.exp(-dt * 8) : 1;
      begun = true;
      for (const name of lookNames) {
        const asked =
          (feeling[expression][name] ?? 0) +
          (name === "brows" ? Math.max(0, lift) * 0.5 : 0) +
          (name === "frown" && expression !== "worry"
            ? Math.max(0, -lift) * 0.4
            : 0);
        const before = now.get(name) ?? 0;
        const value =
          name === "blink" ? shut : before + (asked - before) * share;
        now.set(name, value);
        for (const mesh of meshes) {
          const at = mesh.morphTargetDictionary?.[name];
          if (at !== undefined && mesh.morphTargetInfluences !== undefined)
            mesh.morphTargetInfluences[at] = value;
        }
      }
    },
    show(next) {
      expression = next;
    },
  };
}
