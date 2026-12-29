import { describe, expect, it } from "vitest";

import { studio } from "../src/rules/road/dance.ts";
import {
  cueEvery,
  cueOpen,
  drillPress,
  drillTick,
  liftAt,
  liftHalfWidth,
  reward,
  starsFor,
  startDrill,
} from "../src/rules/road/drills.ts";
import { choose, startRoad } from "../src/rules/road/road.ts";
import { idOf } from "../src/rules/fighters.ts";

// The gyms' drills by hand: a lift in the gold zone and out of it, a parry the right way, the wrong way and too late, a code pressed in
// order and broken, the stars each score earns, and what the stars add to the wrestler.

describe("the drills", () => {
  it("count a lift in the gold zone and miss one out of it", () => {
    const drill = startDrill(0, 3);
    while (
      Math.abs(liftAt(drill.tick) - drill.zone) > liftHalfWidth(drill.score)
    )
      drill.tick += 1;
    drillPress(drill, 0, 8);
    expect(drill.score).toBe(1);
    while (
      Math.abs(liftAt(drill.tick) - drill.zone) <=
      liftHalfWidth(drill.score) + 50
    )
      drill.tick += 1;
    drillPress(drill, 0, 8);
    expect(drill.misses).toBe(1);
  });

  it("parry the cue's way with Grapple while it is open, and miss the rest", () => {
    const drill = startDrill(1, 3);
    drill.tick = drill.cueAt;
    drillPress(drill, 0, drill.cue);
    expect(drill.misses).toBe(1);
    drillPress(drill, 1, (drill.cue + 4) % 8);
    expect(drill.misses).toBe(2);
    drillPress(drill, 1, drill.cue);
    expect(drill.score).toBe(1);
    drillPress(drill, 1, 0);
    expect(drill.misses).toBe(3);
    const opened = drill.cueAt;
    while (drill.cueAt === opened) drillTick(drill);
    expect(drill.cueAt).toBe(opened + cueEvery);
    expect(drill.cue).toBeGreaterThanOrEqual(0);
    drill.tick = drill.cueAt + cueOpen;
    while (drill.tick < drill.cueAt + cueEvery - 1) drillTick(drill);
    const misses = drill.misses;
    drillTick(drill);
    expect(drill.misses).toBe(misses + 1);
  });

  it("compile a code pressed in order, and start again on a wrong press", () => {
    const drill = startDrill(2, 3);
    const code = [...drill.code];
    for (const press of code) drillPress(drill, press, 8);
    expect(drill.score).toBe(1);
    const next = drill.code[0] ?? 0;
    drillPress(drill, (next + 1) % 3, 8);
    expect(drill.misses).toBe(1);
    expect(drill.at).toBe(0);
    drillTick(drill);
  });

  it("give stars by the score, and train each gym's stats up to the cap", () => {
    const road = startRoad(8);
    choose(road, idOf("sia-stables"));
    const lines = [
      [0, 4, 8, 12],
      [0, 5, 9, 13],
      [0, 2, 5, 8],
      [0, 14, 24, 32],
    ];
    for (const gym of [0, 1, 2, studio]) {
      const drill = startDrill(gym, 5);
      const stars = (lines[gym] ?? []).map((score) => {
        drill.score = score;
        return starsFor(drill);
      });
      expect(stars).toEqual([0, 1, 2, 3]);
      for (let round = 0; round < 6; round += 1) reward(road, drill, 3);
    }
    expect(road.boost.every((boost) => boost <= 4)).toBe(true);
    expect(road.gyms).toBe(0b1111);
    expect(starsFor(startDrill(7, 1))).toBe(0);
  });
});
