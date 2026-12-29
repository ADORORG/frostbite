import type { LeadId } from "../../rules/leads.ts";
import type { SkinLook } from "../body/skin.ts";
import type { DangleSpec } from "./springs.ts";

// Who each hero is, in the way it moves. Cover the picture and it should still be told from how it runs: Pip scampers and bounces, Nib flaps,
// Lumen trots with his lamp swinging, Hrimm rolls from side to side, Volt gallops.
export interface Character {
  readonly look: SkinLook;
  readonly lid: string;
  // The legs, and where in the stride each foot comes down.
  readonly legs: readonly (readonly [
    thigh: string,
    shin: string,
    foot: string,
    beat: number,
  ])[];
  readonly dangles: readonly DangleSpec[];
  // How far it springs up at each step, rolls from side to side, and leans into a run.
  readonly bounce: number;
  readonly roll: number;
  readonly lean: number;
  readonly swing: number;
  // How far the elbows stay bent on the run.
  readonly elbow: number;
  // How quickly it comes round and settles: light things are quick, heavy ones are not.
  readonly weight: number;
  readonly quad: boolean;
}

const two = [
  ["leg.L", "shin.L", "foot.L", 0],
  ["leg.R", "shin.R", "foot.R", 0.5],
] as const;
const chain = (
  name: string,
  many: number,
  from: Omit<DangleSpec, "bone">,
): readonly DangleSpec[] =>
  Array.from({ length: many }, (_, k) => ({
    ...from,
    bone: `${name}.${String(k + 1)}`,
    loose: from.loose * (1 + k * 0.25),
    stiff: from.stiff / (1 + k * 0.45),
  }));
const pair = (from: DangleSpec): readonly DangleSpec[] => [
  { ...from, bone: `${from.bone}.L` },
  { ...from, bone: `${from.bone}.R` },
];

export const characters: Readonly<Record<LeadId, Character>> = {
  hrimm: {
    bounce: 0.05,
    dangles: [{ bone: "beard", hang: "down", loose: 0.05, stiff: 90 }],
    lean: 0.16,
    legs: two,
    lid: "#456fb4",
    look: { edge: "#8fe9ff", fuzz: 0.05, rough: 0.6 },
    quad: false,
    roll: 0.13,
    elbow: 0.15,
    swing: 0.75,
    weight: 1.7,
  },
  lumen: {
    bounce: 0.05,
    dangles: [
      { bone: "beard", hang: "down", loose: 0.06, stiff: 110 },
      { bone: "lamp", hang: "down", loose: 0.1, stiff: 45 },
      ...pair({ bone: "coat", hang: "down", loose: 0.09, stiff: 90 }),
      ...chain("wisp", 3, {
        flutter: 0.18,
        hang: "back",
        loose: 0.05,
        stiff: 60,
      }),
    ],
    lean: 0.2,
    legs: two,
    lid: "#7fcdf2",
    look: { edge: "#c9f4ff", fuzz: 0.1, spirit: 1 },
    quad: false,
    roll: 0.05,
    elbow: 0.7,
    swing: 0.55,
    weight: 1,
  },
  nib: {
    bounce: 0.07,
    dangles: [
      ...pair({ bone: "ear", hang: "up", loose: 0.09, stiff: 120 }),
      ...chain("tail", 4, {
        flutter: 0.05,
        hang: "back",
        loose: 0.05,
        stiff: 95,
      }),
    ],
    lean: 0.26,
    legs: two,
    lid: "#3a9fd4",
    look: { edge: "#c9f4ff", fuzz: 0.12 },
    quad: false,
    roll: 0.07,
    elbow: 0.7,
    swing: 0.5,
    weight: 0.9,
  },
  pip: {
    bounce: 0.085,
    dangles: [
      ...pair({ bone: "ear", hang: "up", loose: 0.13, stiff: 105 }),
      { bone: "tuft", hang: "up", loose: 0.12, stiff: 150 },
      ...chain("scarf", 4, {
        flutter: 0.3,
        hang: "back",
        loose: 0.055,
        stiff: 70,
      }),
    ],
    lean: 0.2,
    legs: two,
    lid: "#dcecff",
    look: { edge: "#d6ecff", fuzz: 0.45 },
    quad: false,
    roll: 0.12,
    elbow: 0.4,
    swing: 0.8,
    weight: 0.8,
  },
  volt: {
    bounce: 0.06,
    dangles: [
      ...pair({ bone: "ear", hang: "up", loose: 0.09, stiff: 130 }),
      ...chain("tail", 1, { hang: "back", loose: 0.1, stiff: 140 }),
    ],
    lean: 0.05,
    legs: [
      ["fleg.L", "fshin.L", "ffoot.L", 0],
      ["fleg.R", "fshin.R", "ffoot.R", 0.14],
      ["bleg.L", "bshin.L", "bfoot.L", 0.52],
      ["bleg.R", "bshin.R", "bfoot.R", 0.66],
    ],
    lid: "#23b9d8",
    look: { edge: "#8af4ff", fuzz: 0.15, holo: 1 },
    quad: true,
    roll: 0.03,
    elbow: 0,
    swing: 0,
    weight: 1,
  },
};
