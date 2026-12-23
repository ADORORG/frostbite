import { describe, expect, it } from "vitest";

import { factsOf } from "../src/card/facts.ts";
import { gradeOf, marksOf } from "../src/card/grade.ts";
import { masteryCap, topLevel } from "../src/rules/growth.ts";
import type { PlayState } from "../src/rules/types.ts";
import { showCard } from "../src/script/cards.ts";
import { rankNames } from "../src/script/ranks.ts";
import { led } from "./support/states.ts";
import { timelineOf } from "./support/timeline.ts";

const every = (list: readonly boolean[]) => list.map(() => true);
const best = (): PlayState => {
  const state = led();
  return {
    ...state,
    beatsPerfect: 60,
    cause: "lit",
    cluesTaken: every(state.cluesTaken),
    deck: true,
    drawer: true,
    garden: [2, 2, 2],
    greys: state.greys.map((grey) => ({ ...grey, healed: true })),
    jackets: true,
    level: topLevel,
    made: ["kai", "zora", "heerah", "ali"],
    mastery: state.mastery.map(() => masteryCap),
    pancakes: true,
    party: ["zora", "heerah", "ali"],
    plasma: 60,
    relicsTaken: every(state.relicsTaken),
    sparky: true,
    thingsTouched: every(state.thingsTouched),
    threads: 6,
    tick: 30 * 60 * 11,
    touchedTree: true,
    tower: true,
  };
};

describe("the final score, out of ten thousand", () => {
  it("is all of it for a run that did everything, and next to nothing for one that only began", () => {
    expect(gradeOf(best())).toEqual({
      name: rankNames.S,
      points: 10_000,
      rank: "S",
    });
    const began = gradeOf(led());
    expect(began.rank).toBe("E");
    expect(began.points).toBeLessThan(1_000);
    // A run nobody has pressed a beat in is not marked for them.
    expect(
      Object.values(marksOf(led())).every((mark) => mark >= 0 && mark <= 1),
    ).toBe(true);
  });

  it("takes something off for each way of playing left out, and for time, and never for more than its share", () => {
    const whole = gradeOf(best()).points;
    const less = (over: Partial<PlayState>) =>
      whole - gradeOf({ ...best(), ...over }).points;
    expect(less({ relicsTaken: led().relicsTaken })).toBeGreaterThan(200);
    expect(less({ tricks: 3 })).toBeGreaterThan(200);
    expect(less({ mastery: led().mastery })).toBeGreaterThan(400);
    expect(less({ tick: 30 * 60 * 22 })).toBeCloseTo(750, -1);
    expect(less({ tick: 30 * 60 * 39 })).toBe(1_500);
    // The tree not lit: its share of the story, and there is no swiftness to speak of.
    expect(less({ cause: "left" })).toBe(1_200 + 1_500);
  });

  it("is worked out from a played run, and goes on the cards of the lit tree only", () => {
    const run = timelineOf("kai", 300);
    const end = run.at(-1);
    const [start] = run;
    if (end === undefined || start === undefined) throw new Error("no run");
    const grade = gradeOf(end);
    expect(["S", "A", "B"]).toContain(grade.rank);
    expect(factsOf(end, showCard).grade).toEqual(grade);
    expect(factsOf(start, showCard).grade).toBeNull();
  });
});
