import { Vector3 } from "three";

import { roster } from "../roster/index.ts";
import type { Act } from "./body/animate.ts";
import type { Shot } from "./camera.ts";
import { tallOf } from "./chase.ts";
import type { Local } from "./locals.ts";
import type { Credits } from "./scenes/credits.ts";

// The opening, cut like the titles of a spy film, down in the cave by firelight and searchlight: who presents it; six of the show's top
// wrestlers, each in a light of their own that throws them ten metres high on the painted rock behind; then the dark, for the spark that
// leads the way to the Fate Gate.

// Who is in it, in the order they are billed (numbers in the roster). The last is never lit from the front: nobody has seen their face.
export const billed = [0, 126, 3, 1, 239, 232] as const;
export const presentsFor = 3.4;
export const cardFor = 2.9;
const darkFor = 1.3;
// When the last of the wrestlers has been seen.
export const creditsOver = presentsFor + cardFor * billed.length;
export const openingLength = presentsFor + cardFor * billed.length + darkFor;

// Which card is up at `t` seconds: 0 who presents it, 1 to 6 the wrestlers, 7 the dark.
export const openingStage = (t: number): number =>
  t < presentsFor
    ? 0
    : Math.min(billed.length + 1, 1 + Math.floor((t - presentsFor) / cardFor));

export const billedKey = (at: number): string =>
  `credit:${String(at)}:${String(billed[at] ?? 0)}`;

const ease = (t: number): number => {
  const f = Math.max(0, Math.min(1, t));
  return f * f * (3 - 2 * f);
};

// What each does in their few seconds: how they stand, and what they go into.
const acts: readonly (readonly [Act["pose"], Act["pose"], number])[] = [
  ["stand", "belt", 0.5],
  ["stand", "point", -0.4],
  ["stance", "cheer", 0.35],
  ["stand", "discoUp", -0.45],
  ["stance", "shout", 0.25],
  ["stand", "stance", Math.PI * 0.82],
];

const dais = 0.42;

export function openingShot(
  t: number,
  time: number,
  credits: Credits,
  local: Local,
): Shot {
  const stage = openingStage(t);
  const [, , z] = credits.at;
  if (stage === 0 || stage > billed.length) {
    credits.update(time, {
      colours: ["#ffd9a0", "#ff8a3a"],
      front: 0,
      into: stage === 0 ? t / presentsFor : 1,
      side: 1,
      sweep: stage === 0 ? 1 : 0,
      tall: 1.75,
    });
    return {
      fov: 46,
      from: new Vector3(-1.5 + t * 0.5, 1.5, z + 9),
      kind: "fly",
      look: new Vector3(0, 3.6, z - 7),
      rate: 1_000,
    };
  }
  const at = stage - 1;
  const fighter = billed[at] ?? 0;
  // Everybody not up now waits out of sight.
  billed.forEach((who, index) => {
    if (index !== at)
      local(billedKey(index), who, { ground: -60, pose: "stand" }, 0, z, 0);
  });
  const into = (t - presentsFor - at * cardFor) / cardFor;
  const side = at % 2 === 0 ? 1 : -1;
  const tall = tallOf(fighter);
  const [first, then, yaw] = acts[at] ?? ["stand", "flex", 0];
  // The light comes on a moment after they are there: a shape against the rock, then who it is.
  const shy = at === billed.length - 1;
  credits.update(time, {
    colours: roster[fighter]?.look.colours ?? ["#ffd9a0", "#ff8a3a"],
    front: shy ? 0.16 * ease((into - 0.72) / 0.2) : ease((into - 0.14) / 0.05),
    into,
    side,
    sweep: 0.35,
    tall,
  });
  local(
    billedKey(at),
    fighter,
    {
      face: at === 4 ? "yell" : "fierce",
      ground: dais,
      mix: ease((into - 0.3) / 0.22),
      next: then,
      pose: first,
    },
    0,
    z,
    yaw + side * 0.25 * ease(into),
  );
  const near = 2.5 + tall * 0.95 - into * 0.45;
  const middle = dais + tall * 0.58;
  return {
    fov: 38,
    from: new Vector3(
      side * (0.9 - into * 0.7),
      dais + 0.25 + tall * 0.12,
      z + near,
    ),
    kind: "fly",
    look: new Vector3(-side * (0.55 + tall * 0.28), middle + 0.12, z),
    rate: 1_000,
  };
}
