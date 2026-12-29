import { replayRecord } from "@frostbite/game-sdk/replay";
import { describe, expect, it } from "vitest";

import {
  bowlBoss,
  catWalk,
  roadMilestones,
  showstopper,
} from "../src/rules/road/flags.ts";
import { ww3Rules } from "../src/rules/index.ts";
import { manias, ninthMania } from "../src/rules/road/manias.ts";
import { playRoad, type RoadPlan } from "./support/road-bot.ts";

// Bots play whole Roads with different plans: between them they earn every Road milestone, every run replays to the same claims, and
// a weak player still reaches the end.

const plans: readonly RoadPlan[] = [
  {
    bets: [2, 3, 3, 3, 3],
    bookings: [0, 0, 0, 0],
    fighter: "freddy-frost",
    gyms: [2, 2, 2, 2],
    meditateDays: 6,
    picks: 0,
    shop: [[], [], [], [], [2, 2, 2]],
  },
  {
    allPractice: true,
    bets: [2, 3, 3, 3, 3],
    bookings: [0, 1, 0, 0],
    fighter: "sia-stables",
    gyms: [2, 2, 2, 2],
    picks: 1,
    shop: [[], [], [], [], [1, 1, 1, 1, 1]],
  },
  {
    bets: [2, 7, 7, 7, 7],
    bookings: [1, 0, 1, 0],
    fighter: "brotha-bynance",
    gyms: [2, 2, 2, 2],
    picks: 2,
    shop: [[5], [5], [5], [5], [5]],
  },
  {
    bets: [2, 7, 7, 7, 7],
    bookings: [0, 0, 0, 0],
    flyer: true,
    fighter: "freddy-frost",
    gyms: [3, 3, 3, 0],
    picks: 0,
  },
  {
    bets: [2, 3, 3, 3, 3],
    bookings: [1, 1, 0, 0],
    fighter: "sia-stables",
    gyms: [0, 1, 2, 3],
    picks: 1,
    shop: [[], [1, 2], [2, 1], [2, 1], [1, 2]],
  },
  {
    bets: [2, 16, 16, 16, 16],
    bookings: [0, 0, 0, 0],
    fighter: "brotha-bynance",
    gyms: [0, 0, 0, 0],
    picks: 2,
    weakWeeks: [1, 2, 3],
  },
  {
    bets: [2, 7, 7, 7, 7],
    bookings: [1, 0, 1, 0],
    flyer: true,
    fighter: "ethan-reum",
    gyms: [3, 3, 3, 3],
    picks: 3,
    shop: [[5], [5, 3], [5, 3], [5, 3], [5]],
  },
];

const every = [...roadMilestones, catWalk, showstopper, bowlBoss, ninthMania];

// Going on through all nine Genesis Manias: each main event is a real fight against a tougher roster, so most Roads end sooner; this
// seed is one where the bot wins all nine (searched for, and checked below like every other run).
const nineManias: RoadPlan = {
  bets: [2, 3, 3, 3, 3],
  bookings: [0, 0, 0, 0],
  fighter: "brotha-bynance",
  gyms: [0, 0, 0, 0],
  manias: 9,
  meditateDays: 6,
  picks: 0,
  shop: [[1], [1], [1], [1], [1, 1]],
  stopAt: 400_000,
};
const nineSeed = 9211;
// (Seed, then plan, the last being the nine Manias.) Put here by hand from the runs below that earned something new.
const knownRuns: readonly (readonly [number, number])[] = [
  [nineSeed, plans.length],
  [1, 0],
  [2, 0],
  [6, 0],
  [101, 1],
  [201, 2],
  [301, 3],
  [401, 4],
  [502, 5],
  [506, 5],
];

describe("the Road, played through by bots", () => {
  it("earns every Road milestone between the plans, each run replaying to the same claims", () => {
    const earned = new Set<string>();
    const log: string[] = [];
    // The runs known to earn them all between them; then, should a change in the rules spoil one, each plan with a few seeds of its own,
    // until every milestone has been earned.
    const runs = [
      ...knownRuns,
      ...plans.flatMap((_, at) =>
        Array.from(
          { length: 16 },
          (_, attempt) => [at * 100 + attempt + 1, at] as const,
        ),
      ),
    ];
    for (const [seed, at] of runs) {
      const plan = at === plans.length ? nineManias : plans[at];
      if (plan === undefined || every.every((id) => earned.has(id))) continue;
      const played = playRoad(seed, plan);
      expect(played.state.ended).toBe(true);
      const replayed = replayRecord(ww3Rules, played.record);
      expect(replayed).toMatchObject({ ok: true });
      if (replayed.ok)
        expect([...replayed.earned].sort()).toEqual(
          [...played.record.claims].sort(),
        );
      for (const id of played.record.claims) earned.add(id);
      log.push(
        `${String(seed)}/${String(at)}: ${played.record.claims.join(",")}`,
      );
    }
    const missing = every.filter((id) => !earned.has(id));
    expect(missing, log.join("\n")).toEqual([]);
  }, 600_000);

  it("goes on through all nine Genesis Manias when every main event is won", () => {
    const played = playRoad(nineSeed, nineManias);
    expect(played.state.mania).toBe(manias - 1);
    expect(played.state.ninth).toBe(true);
    expect(played.state.ended).toBe(true);
    expect(played.record.claims).toContain(ninthMania);
  }, 600_000);

  it("lets a weak player reach the end of the Road", () => {
    const played = playRoad(9, {
      bets: [16],
      bookings: [0, 0, 0, 0],
      fighter: "freddy-frost",
      gyms: [0, 1, 2, 3],
      picks: 0,
      weak: true,
    });
    expect(played.state.ended).toBe(true);
    expect(played.state.week).toBeGreaterThanOrEqual(4);
  }, 120_000);
});
