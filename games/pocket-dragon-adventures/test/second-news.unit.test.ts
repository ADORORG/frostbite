import { describe, expect, it } from "vitest";

import { drawMinimap } from "../src/page/minimap.ts";
import { secondNews } from "../src/page/second-news.ts";
import { mustered } from "../src/rules/guards.ts";
import { gifts } from "../src/rules/places.ts";
import type { Item } from "../src/rules/road.ts";
import { startRun } from "../src/rules/state.ts";
import type { Chase } from "../src/rules/types.ts";
import { chartOf } from "../src/screen/chart.ts";
import { recorder } from "./support/dom.ts";
import { chaseOf, driving, inLair } from "./support/second-states.ts";

// What the page makes of the second quest a moment at a time: the news of what has just happened, and the charts of its places.
describe("what has just happened", () => {
  const items = (...kinds: readonly Item[]): Chase["course"] => ({
    items: kinds.map((kind, k) => ({ kind, s: k * 10, x: 0 })),
    weathers: ["dry", "rain", "snow", "sleet", "hail", "clear"],
  });
  it("on the road: what was run over or burnt, a slide, a spin, a crash, and thunder in the rain", () => {
    const course = items("diesel", "coin", "banana", "heart", "box", "rock");
    const before = driving({ course, gone: [0, 0, 0, 0, 0, 0], speed: 600 });
    const after = driving({
      course,
      gone: [5, 5, -5, 5, 5, 5],
      spins: 1,
      slip: 9,
      speed: 230,
    });
    expect(secondNews(before, after)).toEqual([
      "can",
      "coin",
      "burnt",
      "mend",
      "box",
      "spin",
      "skid",
      "crash",
    ]);
    const boosted = driving({ boost: 40, course, gone: [0, 0, 0, 0, 0, 0] });
    expect(
      secondNews(before, {
        ...boosted,
        chase: { ...chaseOf(before), boost: 40 },
      }),
    ).toEqual(["boost"]);
    const wet = driving({ course, s: 300_000 });
    expect(secondNews(wet, { ...wet, tick: 300 })).toEqual(["thunder"]);
    expect(
      secondNews(before, driving({ ...before.chase, spin: 12, speed: 600 })),
    ).toEqual(["crash"]);
  });

  it("in the garden and in the Lair", () => {
    const start = startRun(2);
    expect(
      secondNews(start, { ...start, aloft: true, gifts: 0b1111111 }),
    ).toEqual([
      "life",
      "star",
      "gift",
      "gift",
      "gift",
      "gift",
      "gift",
      "garden",
    ]);
    const quiet = inLair(0, { guards: mustered(0) });
    const freed = inLair(0, {
      guards: mustered(0).map((guard) => ({ ...guard, gone: 5 })),
      keys: 0b1,
      lamps: 0b100,
    });
    expect(secondNews(quiet, freed)).toEqual(["freed", "key", "lamp"]);
    expect(
      secondNews(freed, inLair(0, { guards: [], keys: 1, lamps: 0 })),
    ).toContain("lampsOut");
    const asked = inLair(1, { guards: [] });
    expect(secondNews(asked, inLair(1, { answered: 1, guards: [] }))).toEqual([
      "answer",
    ]);
    expect(
      secondNews(asked, inLair(1, { guards: mustered(0).slice(0, 1) })),
    ).toEqual(["wrong"]);
    const pad = inLair(
      3,
      { at: 0, guards: [], launchAt: 1_000 },
      { world: 749 },
    );
    expect(
      secondNews(
        pad,
        inLair(
          3,
          { at: 0, cores: 1, guards: [], launchAt: 1_000, rockets: 1 },
          { world: 750 },
        ),
      ),
    ).toEqual(["core", "rocketOut", "roof"]);
  });
});

describe("the charts", () => {
  it("show each of the places apart, and nothing where there is only the Depths", () => {
    expect(chartOf(startRun(1))).toBeNull();
    const garden = chartOf({ ...startRun(1), aloft: true, gifts: 0b1 });
    expect(garden?.dots).toHaveLength(gifts.length);
    for (const stage of [0, 1, 2, 3] as const) {
      const chart = chartOf(
        inLair(stage, {
          aim: { x: 0, z: 0 },
          cores: 1,
          globs: [{ lands: 4, x: 0, z: 0 }],
          keyAt: [{ x: 1, z: 1 }, null, null],
          lamps: 0b100,
          laserAt: 0,
          pumps: 1,
        }),
      );
      expect(chart?.floors).toHaveLength(1);
      expect(chart?.solids.length).toBeGreaterThan(0);
      expect(chart?.dots.length).toBeGreaterThan(3);
    }
    const road = chartOf(
      driving({ hail: [{ lands: 5, x: 0, z: 9_000 }], s: 60_000 }),
    );
    expect(road?.wide).toBeGreaterThan(1);
    expect(road?.floors.length).toBeGreaterThan(20);
    const round = recorder();
    drawMinimap(round.context, driving({ s: 60_000 }), 120);
    expect(round.fills.length).toBeGreaterThan(20);
  });
});
