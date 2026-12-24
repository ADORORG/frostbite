import type { Object3D, SkinnedMesh } from "three";

import type { HeroId } from "../../rules/constants.ts";
import type { Tone } from "../palette.ts";
import { eyesOf } from "./eyes.ts";
import { darting, mouthing, restless } from "./mouthing.ts";
import type { PackedPerson } from "./people.ts";

// A face that moves: the shape of each feeling (sculpted on the person, `art/people/family.py`) eased into, lips that breathe and talk, lids
// that blink and follow the eyes down, brows that lift, and eyes that turn to what the head turns to and never quite rest.
export type Expression = "calm" | "open" | "smile" | "smirk" | "worry";
export const expressions: readonly Expression[] = [
  "calm",
  "open",
  "smile",
  "smirk",
  "worry",
];

// A mouth at a meal: how far it is open for a bite, and how much it is chewing (0 to 1).
export interface Eating {
  readonly chews: number;
  readonly opens: number;
}
const fasting: Eating = { chews: 0, opens: 0 };

export interface Face {
  blink(closed: number): void;
  brows(lift: number): void;
  eat(eating?: Eating): void;
  look(yaw: number, pitch: number): void;
  // Eases into what has been asked.
  settle(dt: number): void;
  show(expression: Expression): void;
  // How much they are talking (0 to 1): the lips shape words while it is above nothing.
  talk(much: number): void;
}

export const lookNames = [
  "ah",
  "blink",
  "brows",
  "ee",
  "frown",
  "grin",
  "oo",
  "open",
  "smile",
  "smirk",
  "wide",
  "worry",
] as const;
type LookName = (typeof lookNames)[number];
type Looks = Readonly<Partial<Record<LookName, number>>>;

const feeling: Readonly<Record<Expression, Looks>> = {
  calm: { smile: 0.22 },
  open: { open: 0.6, smile: 0.3, wide: 0.7 },
  smile: { grin: 0.72, smile: 0.35 },
  smirk: { smile: 0.2, smirk: 0.8 },
  worry: { worry: 1 },
};

// A feeling is quick to arrive in the brows and lids, slower in the lips; speech is quicker than either.
const quick: Readonly<Partial<Record<LookName, number>>> = {
  ah: 26,
  brows: 11,
  ee: 26,
  frown: 11,
  oo: 26,
  wide: 13,
};

export function faceOf(
  meshes: readonly SkinnedMesh[],
  head: Object3D,
  person: PackedPerson,
  tone: Tone,
  hero: HeroId,
  fine: number,
): Face {
  const eyes = eyesOf(head, person.eyes, tone, hero, fine);
  const now = new Map<LookName, number>(lookNames.map((name) => [name, 0]));
  let expression: Expression = "calm";
  let shut = 0;
  let lift = 0;
  let talking = 0;
  let meal = fasting;
  let begun = false;
  // Its own time, set off differently for each of them so no two faces keep step.
  let time = person.height * 97;
  const gaze = { down: 0, yaw: 0 };
  // What is asked of each part of the face this moment.
  const asked = (): Looks => {
    const felt = feeling[expression];
    const said = mouthing(time);
    const rest = restless(time);
    const worried = expression === "worry";
    // Words need the lips: a grin or an open mouth gives way to them.
    const free = 1 - Math.max(talking, meal.opens, meal.chews * 0.6) * 0.65;
    // Chewing: the jaw goes round, the lips shut.
    const chew = meal.chews * (0.5 + 0.5 * Math.sin(time * 10.4));
    return {
      ...felt,
      ah:
        said.ah * talking +
        meal.opens * 0.95 +
        chew * 0.2 +
        Math.max(0, rest.breath) * 0.05,
      brows:
        (felt.brows ?? 0) +
        Math.max(0, lift) * 0.5 +
        Math.max(0, rest.brow) * 0.16 +
        (said.ah + said.ee) * talking * 0.12,
      ee: said.ee * talking,
      frown: worried
        ? 0
        : Math.max(0, -lift) * 0.4 + Math.max(0, -rest.brow) * 0.05,
      grin: (felt.grin ?? 0) * free,
      oo: said.oo * talking + meal.chews * 0.22 * (1 - chew * 0.6),
      open: (felt.open ?? 0) * free,
      smile: (felt.smile ?? 0) + rest.corner * (worried ? 0 : 0.07),
      smirk: (felt.smirk ?? 0) + Math.max(0, rest.corner) * 0.06,
    };
  };
  return {
    blink(closed) {
      shut = Math.min(1, Math.max(0, closed));
    },
    brows(value) {
      lift = value;
    },
    eat(eating = fasting) {
      meal = eating;
    },
    look(yaw, pitch) {
      gaze.yaw = yaw;
      gaze.down = -pitch;
    },
    settle(dt) {
      time += dt;
      const dart = darting(time);
      eyes.look(gaze.yaw + dart.aside, gaze.down + dart.down);
      const looks = asked();
      for (const name of lookNames) {
        const before = now.get(name) ?? 0;
        const share = begun ? 1 - Math.exp(-dt * (quick[name] ?? 7)) : 1;
        // The lids go down with the eyes.
        const value =
          name === "blink"
            ? Math.max(shut, Math.min(0.4, Math.max(0, gaze.down) * 0.55))
            : before + ((looks[name] ?? 0) - before) * share;
        now.set(name, value);
        for (const mesh of meshes) {
          const at = mesh.morphTargetDictionary?.[name];
          if (at !== undefined && mesh.morphTargetInfluences !== undefined)
            mesh.morphTargetInfluences[at] = value;
        }
      }
      begun = true;
    },
    show(next) {
      expression = next;
    },
    talk(much) {
      talking = Math.min(1, Math.max(0, much));
    },
  };
}
