import { at } from "../../src/rules/geometry.ts";
import { eggs, incubator, runeStones, traps } from "../../src/rules/level.ts";
import { brazier, go, reach, type Step, trap, vine } from "./plan-steps.ts";

export { quickPlan } from "./plan-quick.ts";
export type { BurnTarget, Step } from "./plan-steps.ts";

// The bots' plans for the Forgotten Depths, step by step: where to walk, what to burn from where, what to reach for. The careful plan
// takes everything (every shard, potion, brazier, vine, laser rune, rune stone and egg) and puts out every laser rune before crossing its
// beam; the quick plan takes only what the shrine needs and runs the gallery's beams with rolls.
const beamHall: readonly Step[] = [
  go(0, 2_000),
  go(-2_000, -3_000),
  go(2_000, -5_000),
  go(0, -9_000),
  go(0, -14_500),
];

const crossing: readonly Step[] = [
  go(-4_500, -15_000),
  brazier(0, -1_700, -16_500),
  go(4_500, -15_000),
  brazier(1, 1_700, -16_500),
  reach(0, -18_800, runeStones[0]),
  go(5_000, -21_000),
  go(4_500, -25_000),
  brazier(3, 1_700, -23_500),
  go(-4_500, -25_000),
  brazier(2, -1_700, -23_500),
];

const westCareful: readonly Step[] = [
  go(-5_000, -19_500),
  trap(0),
  trap(1),
  go(-15_000, -20_600),
  trap(2),
  trap(3),
  go(-22_000, -19_100),
  trap(4),
  trap(5),
  go(-29_000, -20_700),
  go(-34_500, -20_000),
  reach(-36_600, -20_000, eggs[0]),
  go(-35_000, -17_000),
  go(-39_500, -16_800),
  go(-39_000, -23_500),
  reach(-37_000, -22_000, runeStones[1]),
  go(-34_000, -20_000),
  go(-5_000, -20_000),
  go(0, -18_500),
];

const eastCareful: readonly Step[] = [
  vine(0, 7_600, -20_000, at(9_500, -20_000)),
  go(12_000, -19_000),
  go(14_500, -20_000),
  brazier(4, 16_500, -16_700),
  go(15_000, -20_000),
  go(16_000, -26_000),
  brazier(6, 21_750, -23_200),
  go(19_700, -23_800),
  go(19_700, -26_300),
  vine(1, 21_750, -26_200, at(21_750, -27_900)),
  go(21_750, -30_000),
  go(21_750, -26_500),
  go(28_000, -26_000),
  brazier(5, 27_000, -16_800),
  vine(2, 21_750, -14_000, at(21_750, -12_100)),
  go(22_000, -10_000),
  go(21_750, -14_000),
  go(29_000, -20_000),
  go(33_000, -20_000),
  reach(33_300, -20_000, eggs[1]),
  go(36_000, -18_000),
  reach(35_000, -21_000, runeStones[2]),
  go(29_000, -20_000),
  go(5_500, -20_000),
];

const shrine: readonly Step[] = [
  go(0, -24_500),
  go(0, -30_000),
  go(0, -35_000),
  go(-5_500, -36_000),
  go(5_500, -36_000),
  go(2_000, -36_000),
  reach(0, -41_300, eggs[2]),
  { kind: "escape" },
  { kind: "hatch" },
  { kind: "lair" },
];

export const carefulPlan: readonly Step[] = [
  ...beamHall,
  ...crossing,
  ...westCareful,
  ...eastCareful,
  ...shrine,
];

// The Crossing's ring of plasma, walked round from its east point.
const crossingRingWalk: readonly Step[] = [
  go(2_600, -19_500),
  go(1_838, -21_338),
  go(0, -22_100),
  go(-1_838, -21_338),
  go(-2_600, -19_500),
  go(-1_838, -17_662),
  go(0, -16_900),
  go(1_838, -17_662),
  go(2_600, -19_500),
];

// Steps with more walked in after the step that goes to (x, z).
function after(
  steps: readonly Step[],
  x: number,
  z: number,
  more: readonly Step[],
): readonly Step[] {
  const index = steps.findIndex(
    (step) => step.kind === "go" && step.to.x === x && step.to.z === z,
  );
  if (index < 0) throw new Error(`no step to ${String(x)},${String(z)}`);
  return [...steps.slice(0, index + 1), ...more, ...steps.slice(index + 1)];
}

// The whole plan: the careful one, but first walking the Crossing's ring of plasma and rolling through the gallery's first beam and back
// while it fires, before putting it out; it unleashes a plasma nova in the middle of the crypt (lighting all three braziers at once) and
// another in the shrine. On the way it picks up every relic not behind a cracked wall (ten of the thirteen, the whole flute among them:
// the Ember Key lights the Crossing and the Root Key burns the vines as it nears them), takes the satchel of $DUN by the Heart Egg's nest,
// and in the escape it plays the flute.
const firstBeam = traps[0] ?? 0;
const [shrineWalk, ...shrineRest] = shrine;
// Down the Beam Hall by its shards and its trail of plasma, turning aside for the flute's mouthpiece and, in the neck, the Feather Charm.
const hallRelics: readonly Step[] = [
  go(0, 2_000),
  go(0, -171),
  go(2_400, -1_500),
  go(0, -1_628),
  go(-2_000, -3_000),
  go(0, -3_085),
  go(0, -4_542),
  go(2_000, -5_000),
  go(0, -6_000),
  go(0, -11_000),
  go(-1_000, -12_000),
  go(0, -12_500),
  go(0, -14_500),
];
const crossingRelics = after(crossing, 5_000, -21_000, [
  go(6_500, -21_400),
  go(5_000, -21_000),
]);
const westRelics = after(westCareful, -34_000, -20_000, [
  go(-34_000, -16_200),
  go(-34_000, -19_500),
  go(-30_500, -18_500),
  go(-29_000, -20_000),
  go(-17_000, -20_000),
  go(-16_000, -18_600),
  go(-15_000, -20_000),
]);
const eastRelics = after(
  after(
    after(eastCareful, 16_000, -26_000, [go(14_500, -27_500)]),
    22_000,
    -10_000,
    [go(23_000, -9_400)],
  ),
  29_000,
  -20_000,
  [go(32_000, -17_500)],
);
export const wholePlan: readonly Step[] = [
  ...hallRelics,
  ...crossingRelics,
  go(-5_300, -25_300),
  ...crossingRingWalk,
  go(-5_000, -19_500),
  { kind: "roll-through", to: at(firstBeam - 900, -20_000) },
  { kind: "roll-through", to: at(firstBeam + 900, -20_000) },
  ...westRelics,
  vine(0, 7_600, -20_000, at(9_500, -20_000)),
  go(12_000, -19_000),
  go(14_500, -20_000),
  { from: at(21_750, -19_000), kind: "nova" },
  ...eastRelics,
  ...(shrineWalk === undefined ? [] : [shrineWalk]),
  go(0, -30_000),
  { from: at(0, -36_500), kind: "nova" },
  ...after(shrineRest, 5_500, -36_000, [
    // Every shard the Depths have before the escape: back to the Crossing with the flute, up the vines and down again.
    go(2_000, -36_000),
    go(0, -34_000),
    go(0, -24_800),
    { kind: "climb" },
    go(1_500, -17_500),
    go(1_500, -23_500),
    go(0, -24_800),
    go(0, -34_000),
    go(2_000, -36_000),
    go(5_500, -43_000),
    go(4_600, -44_600),
  ]),
];

// The second quest alone, from the door of Defu's Lair.
export const lairPlan: readonly Step[] = [{ kind: "lair" }];

export const incubatorSpot = at(incubator.x + 1_700, incubator.z);
