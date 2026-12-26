import { countOf } from "../rules/state.ts";
import { full } from "../rules/constants.ts";
import { milestoneIds } from "../rules/milestones.ts";
import type { PlayState } from "../rules/types.ts";

// The final score: how well the whole adventure was played, out of ten thousand. Five things make it up, each marked out of a hundred: how
// far through the two quests the dragon got, how fast, how much of all there is to find it found, how many milestones it earned, and how
// much health it had left. Full marks need both quests, played in one go.
export const partNames = ["quest", "speed", "finds", "stars", "heart"] as const;
export type PartName = (typeof partNames)[number];
export type Parts = readonly [number, number, number, number, number];
// What each is worth, in points for every mark: a hundred altogether.
export const worth: Parts = [30, 20, 20, 15, 15];
export const mostPoints = 10_000;

// The times of a run (seconds; nothing for what was not done), the things found in it, and the milestones earned.
export interface Doings {
  readonly eggs: number;
  readonly kart: number;
  readonly lair: number;
  readonly things: number;
  readonly stars: number;
}
// Everything there is to find: 24 shards, 3 eggs, 6 scrolls, 13 relics, 3 hidden potions, 7 gifts, 3 keys and 2 riddles, 3 hatchlings, and the satchel.
export const allThings = 65;

const mark = (share: number): number =>
  Math.max(0, Math.min(100, Math.round(share * 100)));
// Full marks at this many seconds or fewer, none at that many.
const paces = {
  eggs: [300, 1_200],
  kart: [150, 420],
  lair: [240, 900],
} as const;
const pace = (name: keyof typeof paces, seconds: number): number => {
  const [fast, slow] = paces[name];
  return seconds <= 0
    ? 0
    : Math.max(0, Math.min(1, (slow - seconds) / (slow - fast)));
};

export function partsOf(state: PlayState, doings: Doings): Parts {
  const { lair } = state;
  const born = state.bornTick >= 0;
  const saved = lair?.spilled === true;
  const far =
    countOf(state.eggs) * 0.08 +
    (state.outAt >= 0 ? 0.06 : 0) +
    (born ? 0.2 : 0) +
    (lair === null ? 0 : 0.1 * lair.stage) +
    (saved ? 0.2 : 0);
  return [
    mark(far),
    mark(
      (pace("eggs", doings.eggs) +
        pace("kart", doings.kart) +
        pace("lair", doings.lair)) /
        3,
    ),
    mark(doings.things / allThings),
    mark(doings.stars / milestoneIds.length),
    mark(
      (born ? state.bornHealth / full / 2 : 0) +
        (saved ? state.health / full / 2 : 0),
    ),
  ];
}

export const pointsOf = (parts: Parts): number =>
  parts.reduce((sum, part, k) => sum + part * (worth[k] ?? 0), 0);

// What the points make the dragon.
export const ranks = [
  ["S", 8_500],
  ["A", 7_000],
  ["B", 5_500],
  ["C", 4_000],
  ["D", 2_500],
  ["E", 0],
] as const;
export type Rank = (typeof ranks)[number][0];
export const rankOf = (points: number): Rank =>
  ranks.find(([, least]) => points >= least)?.[0] ?? "E";

// Marks that were kept, taken back: five whole numbers from nothing to a hundred, or none at all.
export function partsKept(saved: unknown): Parts | null {
  if (!Array.isArray(saved)) return null;
  const listed: readonly unknown[] = saved;
  const [quest, speed, finds, stars, heart] = listed.map((one) =>
    typeof one === "number" && Number.isInteger(one) && one >= 0 && one <= 100
      ? one
      : null,
  );
  return typeof quest !== "number" ||
    typeof speed !== "number" ||
    typeof finds !== "number" ||
    typeof stars !== "number" ||
    typeof heart !== "number"
    ? null
    : [quest, speed, finds, stars, heart];
}
