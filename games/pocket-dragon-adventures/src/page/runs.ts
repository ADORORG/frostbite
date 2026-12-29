import { type Parts, partsKept, partsOf, pointsOf } from "./grade.ts";
import { countsOf, purseOf } from "./tally.ts";
import { ticksPerSecond } from "../rules/constants.ts";
import { scoreOf } from "../rules/score.ts";
import type { PlayState } from "../rules/types.ts";
import { type DragonId, dragons } from "../view/dragons/catalog.ts";

// The runs worth remembering, for the leaderboard: which dragon played, how far it got and how fast, and what it brought back. A time of
// nothing is a thing not done. Kept with the player's progress: the best hundred of the last year, in very little room.
export interface Run {
  readonly dragon: DragonId;
  // The day it was played (`dayOf`).
  readonly day: number;
  readonly score: number;
  // The final score, out of ten thousand, and the marks it is made of (`grade.ts`).
  readonly overall: number;
  readonly parts: Parts;
  // Seconds to hatch the eggs, to drive to the Lair, and to save the rest from the rocket.
  readonly eggs: number;
  readonly kart: number;
  readonly lair: number;
  // Everything picked up; the $DUN it came to (a tally, only for play); and the milestones earned.
  readonly things: number;
  readonly dun: number;
  readonly stars: number;
}

const seconds = (ticks: number): number =>
  Math.max(0, Math.trunc(ticks / ticksPerSecond));

export function runOf(
  state: PlayState,
  dragon: DragonId,
  // The day, the seconds the drive took and those in the Lair, and the milestones earned.
  { day, kart, lair, stars }: Pick<Run, "day" | "kart" | "lair" | "stars">,
): Run {
  const counts = countsOf(state);
  const eggs = state.bornTick > 0 ? seconds(state.bornAt) : 0;
  const saved = state.lair?.spilled === true ? lair : 0;
  const things =
    counts.shards +
    counts.eggs +
    counts.scrolls +
    counts.relics +
    counts.found +
    counts.gifts +
    counts.keys +
    counts.babies +
    counts.satchel;
  const parts = partsOf(state, { eggs, kart, lair: saved, stars, things });
  return {
    day,
    dragon,
    dun: purseOf(counts),
    eggs,
    kart,
    lair: saved,
    overall: pointsOf(parts),
    parts,
    score: scoreOf(state),
    stars,
    things,
  };
}

// The boards: what each ranks by (more is better, or less), and whether a run has a place on it at all.
type Measure = Exclude<keyof Run, "day" | "dragon" | "parts">;
export interface Board {
  readonly by: Measure;
  readonly fast: boolean;
}
export const boards: readonly Board[] = [
  { by: "overall", fast: false },
  { by: "score", fast: false },
  { by: "eggs", fast: true },
  { by: "kart", fast: true },
  { by: "lair", fast: true },
  { by: "things", fast: false },
  { by: "dun", fast: false },
  { by: "stars", fast: false },
];
// So many runs are kept, for so many days, and no more.
export const places = 100;
export const keptFor = 365;
// Whatever is among this many best at anything is kept before the rest.
const surely = 5;
// The day it is: whole days since 1970, UTC.
export const dayOf = (at: number): number => Math.trunc(at / 86_400_000);

export const ranked = (
  runs: readonly Run[],
  { by, fast }: Board,
): readonly Run[] =>
  runs
    .filter((run) => run[by] > 0)
    .sort((a, b) => (fast ? a[by] - b[by] : b[by] - a[by]))
    .slice(0, places);

// The hundred worth keeping: the few best on every board, and then the best of the rest by their final score; none of them older than a year.
export function worthKeeping(
  runs: readonly Run[],
  today: number,
): readonly Run[] {
  const lately = runs.filter((run) => today - run.day < keptFor);
  const kept = new Set(
    boards.flatMap((board) => ranked(lately, board).slice(0, surely)),
  );
  for (const run of [...lately].sort((a, b) => b.overall - a.overall)) {
    if (kept.size >= places) break;
    if (run.score > 0) kept.add(run);
  }
  return lately.filter((run) => kept.has(run));
}

// The runs as they are saved: a line of letters and digits, thirty-five to a run, so a full board is under four thousand. Each number is
// written in base thirty-six in so many places (the day, the dragon by its place in the catalogue, where new ones go at the end, the five
// marks of the final score, and the rest).
const fields = [
  ["day", 3],
  ["dragon", 1],
  ["quest", 2],
  ["speed", 2],
  ["finds", 2],
  ["marks", 2],
  ["heart", 2],
  ["eggs", 3],
  ["kart", 3],
  ["lair", 3],
  ["score", 4],
  ["dun", 4],
  ["stars", 2],
  ["things", 2],
] as const;
export const runLong = fields.reduce((sum, [, wide]) => sum + wide, 0);

export const packed = (runs: readonly Run[]): string =>
  runs
    .map((run) => {
      const [quest, speed, finds, marks, heart] = run.parts;
      const dragon = Math.max(
        0,
        dragons.findIndex((one) => one.id === run.dragon),
      );
      const all = { ...run, dragon, finds, heart, marks, quest, speed };
      return fields
        .map(([name, wide]) =>
          Math.min(36 ** wide - 1, all[name])
            .toString(36)
            .padStart(wide, "0"),
        )
        .join("");
    })
    .join("");

// What was kept, taken back a run at a time: anything that is not one is left out.
export function runsKept(saved: unknown): readonly Run[] {
  if (typeof saved !== "object" || saved === null || !("runs" in saved))
    return [];
  const { runs } = saved;
  if (typeof runs !== "string" || !/^[0-9a-z]*$/u.test(runs)) return [];
  const listed: Run[] = [];
  for (let at = 0; at + runLong <= runs.length; at += runLong) {
    if (listed.length >= places) break;
    let from = at;
    const read = (wide: number): number =>
      Number.parseInt(runs.slice(from, (from += wide)), 36);
    const [
      day = 0,
      which = 0,
      quest = 0,
      speed = 0,
      finds = 0,
      marks = 0,
      heart = 0,
      eggs = 0,
      kart = 0,
      lair = 0,
      score = 0,
      dun = 0,
      stars = 0,
      things = 0,
    ] = fields.map(([, wide]) => read(wide));
    const parts = partsKept([quest, speed, finds, marks, heart]);
    const dragon = dragons[which]?.id;
    if (parts === null || dragon === undefined) continue;
    const overall = pointsOf(parts);
    listed.push({
      day,
      dragon,
      dun,
      eggs,
      kart,
      lair,
      overall,
      parts,
      score,
      stars,
      things,
    });
  }
  return listed;
}
