import { at } from "../../src/rules/geometry.ts";
import { eggs, runeStones, traps } from "../../src/rules/level.ts";
import { brazier, go, reach, type Step, vine } from "./plan-steps.ts";

// The quick plan: through the gallery's live beams with a roll at each, and only what the shrine asks for.
const westQuick: readonly Step[] = [
  go(-5_000, -19_500),
  ...traps.map((x): Step => ({
    kind: "roll-through",
    to: at(x - 900, -20_000),
  })),
  go(-34_500, -20_000),
  reach(-36_600, -20_000, eggs[0]),
  reach(-37_000, -22_000, runeStones[1]),
  go(-34_000, -20_000),
  ...[...traps]
    .reverse()
    .map((x): Step => ({ kind: "roll-through", to: at(x + 900, -20_000) })),
  go(-5_000, -20_000),
  go(0, -18_500),
];

const eastQuick: readonly Step[] = [
  vine(0, 7_600, -20_000, at(9_500, -20_000)),
  go(14_500, -20_000),
  brazier(4, 16_500, -16_700),
  brazier(6, 21_750, -23_200),
  brazier(5, 27_000, -16_800),
  go(29_000, -20_000),
  reach(33_300, -20_000, eggs[1]),
  reach(35_000, -21_000, runeStones[2]),
  go(29_000, -20_000),
  go(5_500, -20_000),
];

export const quickPlan: readonly Step[] = [
  go(0, -14_500),
  brazier(0, -1_700, -16_500),
  brazier(1, 1_700, -16_500),
  reach(0, -18_800, runeStones[0]),
  brazier(3, 1_700, -23_500),
  brazier(2, -1_700, -23_500),
  ...westQuick,
  ...eastQuick,
  go(0, -24_500),
  go(0, -35_000),
  reach(0, -41_300, eggs[2]),
  { kind: "escape" },
  { kind: "hatch" },
  { kind: "lair" },
];
