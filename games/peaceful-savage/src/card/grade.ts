import { ticksPerSecond } from "../rules/constants.ts";
import { masteryCap, topLevel } from "../rules/growth.ts";
import { healedCount, touchedCount } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { rankNames } from "../script/ranks.ts";

// The final score, out of ten thousand, so that every way of playing counts: thirty parts in a hundred for how much of the story was told,
// twenty-five for what was found and made on the way, fifteen for how soon the tree was lit, fifteen for how true the answers and the
// beats were, and fifteen for how much the family grew. It is worked out from the run as the rules hold it, and it is the page's own sum:
// the platform reads the score, which a replay checks.
export type Rank = keyof typeof rankNames;

export interface Grade {
  readonly name: string;
  readonly points: number;
  readonly rank: Rank;
}

const whole = 10_000;
const shares = {
  found: 25,
  grown: 15,
  story: 30,
  swift: 15,
  true: 15,
} as const;
// The tree lit within so many minutes is as swift as can be; after so many there is nothing more to lose.
const swiftest = 12;
const slowest = 32;
// How many of the house's things a hand must touch to have been round it all.
const curious = 25;

const part = (have: number, of: number): number =>
  Math.max(0, Math.min(1, have / Math.max(1, of)));
const mean = (parts: readonly number[]): number =>
  parts.reduce((sum, one) => sum + one, 0) / Math.max(1, parts.length);
const yes = (done: boolean): number => (done ? 1 : 0);
const share = (list: readonly boolean[]): number =>
  part(list.filter(Boolean).length, list.length);

export function marksOf(
  state: PlayState,
): Readonly<Record<keyof typeof shares, number>> {
  const lit = state.cause === "lit";
  const minutes = state.tick / ticksPerSecond / 60;
  const beats = state.beatsGood + state.beatsPerfect + state.beatsMissed;
  return {
    found: mean([
      share(state.relicsTaken),
      share(state.cluesTaken),
      part(state.made.length, 4),
      part(state.garden.filter((stage) => stage === 2).length, 3),
      part(touchedCount(state), curious),
      part(state.plasma, state.plasmaTaken.length / 2),
      mean([
        yes(state.deck),
        yes(state.pancakes),
        yes(state.drawer),
        yes(state.tower),
      ]),
    ]),
    grown: mean([
      part(state.level, topLevel),
      mean(state.mastery.map((points) => part(points, masteryCap))),
    ]),
    story:
      0.6 *
        mean([
          yes(state.touchedTree),
          yes(state.sparky),
          part(state.party.length, 3),
          part(healedCount(state), 6),
          yes(state.jackets),
        ]) +
      0.4 * yes(lit),
    swift: lit ? part(slowest - minutes, slowest - swiftest) : 0,
    true:
      0.5 * part(state.beatsPerfect + state.beatsGood * 0.6, beats) +
      0.5 * part(6 - state.tricks, 6) * part(healedCount(state), 6),
  };
}

const ranks: readonly (readonly [Rank, number])[] = [
  ["S", 9_000],
  ["A", 7_800],
  ["B", 6_200],
  ["C", 4_400],
  ["D", 2_200],
  ["E", 0],
];

export function gradeOf(state: PlayState): Grade {
  const marks = marksOf(state);
  const points = Math.round(
    (whole / 100) *
      (shares.found * marks.found +
        shares.grown * marks.grown +
        shares.story * marks.story +
        shares.swift * marks.swift +
        shares.true * marks.true),
  );
  const [rank] = ranks.find(([, least]) => points >= least) ?? ["E"];
  return { name: rankNames[rank], points, rank };
}
