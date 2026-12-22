import { describe, expect, it } from "vitest";

import {
  escapeScene,
  fallTicks,
  full,
  snareDelay,
  snareFall,
} from "../src/rules/constants.ts";
import { collapseStart } from "../src/rules/escape.ts";
import { guideOf } from "../src/rules/guide.ts";
import { pits, portcullis, runMiddle } from "../src/rules/level.ts";
import {
  goneFor,
  mustFly,
  pitAt,
  pitfall,
  pitOpen,
} from "../src/rules/pits.ts";
import { hopInput } from "../src/rules/powers.ts";
import {
  clearOf,
  gateHeight,
  gateShut,
  gateSpot,
  smashGate,
  snared,
  spring,
} from "../src/rules/snare.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { sanctumOpen } from "../src/rules/world.ts";

// The sanctum's snare (the gate that comes down once the cyan egg is lifted, and the floor that goes with it) and the holes the escape
// opens: hopped, flown, fallen into and climbed out of.
const start: PlayState = {
  ...startRun(5),
  lit: 0b1111111,
  tick: 900,
  world: 900,
  x: 34_000,
  z: -20_000,
};
const after = (ticks: number): PlayState => ({
  ...spring(start),
  tick: 900 + snareDelay + ticks,
  world: 900 + snareDelay + ticks,
});

describe("the sanctum's gate", () => {
  it("holds a moment once the egg is lifted, then comes down in jerks and slams", () => {
    expect(gateHeight(start)).toBe(1_000);
    expect(gateHeight(spring(start))).toBe(1_000);
    expect(spring(spring(start))).toEqual(spring(start));
    let last = 1_000;
    for (let t = 0; t <= snareFall; t += 1) {
      const high = gateHeight(after(t));
      expect(high).toBeLessThanOrEqual(last);
      last = high;
    }
    expect(last).toBe(0);
    expect(gateShut(after(5))).toBe(false);
    expect(gateShut(after(snareFall))).toBe(true);
    expect(sanctumOpen(after(snareFall))).toBe(false);
    expect(sanctumOpen(after(5))).toBe(true);
  });

  it("is smashed for good by a blast near it, and only near it, and only once it is down", () => {
    const shut = after(snareFall);
    expect(smashGate(after(5), gateSpot, 1_000).gateBlown).toBe(false);
    expect(smashGate(shut, { x: 0, z: -20_000 }, 1_000).gateBlown).toBe(false);
    const blown = smashGate(shut, gateSpot, 1_000);
    expect(blown.gateBlown).toBe(true);
    expect(gateHeight(blown)).toBe(1_000);
    expect(sanctumOpen(blown)).toBe(true);
  });

  it("holds the dragon until it is clear of the drop beyond, and shows it the way", () => {
    expect(snared(start)).toBe(false);
    const inside = after(10);
    expect(snared(inside)).toBe(true);
    expect(guideOf(inside)?.cue).toBeDefined();
    expect(clearOf(inside).unsnared).toBe(false);
    const west = { ...inside, x: (pits[3]?.x0 ?? 0) - 400 };
    expect(clearOf(west).unsnared).toBe(true);
    expect(snared(clearOf(west))).toBe(false);
    const shut = { ...after(snareFall), x: portcullis.x1 + 900 };
    expect(guideOf(shut)?.cue).toBe("blast");
  });
});

describe("the holes in the floor", () => {
  const hop = pits[2];
  const fly = pits[3];
  if (hop === undefined || fly === undefined) throw new Error("no pits");
  const middle = (pit: typeof hop) => Math.trunc((pit.x0 + pit.x1) / 2);

  it("are there only while they matter, one to hop and one to fly in each place", () => {
    expect([0, 1, 2, 3].map(mustFly)).toEqual([false, true, false, true]);
    expect(pitOpen(start, 2)).toBe(false);
    expect(pitOpen(after(1), 2)).toBe(true);
    expect(pitOpen(after(1), 0)).toBe(false);
    const run: PlayState = { ...start, escapeAt: 900, phase: "escape" };
    expect(pitOpen(run, 1)).toBe(false);
    expect(pitOpen({ ...run, tick: 900 + escapeScene }, 1)).toBe(true);
    expect(pitAt(after(1), middle(hop), -20_000)).toBe(2);
    expect(pitAt(after(1), middle(hop), -90_000)).toBe(-1);
  });

  it("swallow a dragon on foot, not one on the wing, and it climbs out on the side it came from", () => {
    const over = { ...after(1), facing: 12, x: middle(hop) };
    expect(pitfall({ ...over, airborne: 5 }).falling).toBe(0);
    let down = pitfall(over);
    expect(down.falling).toBe(fallTicks);
    expect(down.falls).toBe(1);
    expect(down.health).toBeLessThan(full);
    expect(hopInput(down).ok).toBe(false);
    for (let k = 0; k < fallTicks; k += 1) down = pitfall(down);
    expect(down.falling).toBe(0);
    expect(down.x).toBeGreaterThan(hop.x1);
    let east = pitfall({ ...over, facing: 4 });
    for (let k = 0; k < fallTicks; k += 1) east = pitfall(east);
    expect(east.x).toBeLessThan(hop.x0);
  });

  it("put it across in the escape when the collapse is close behind", () => {
    const drop = pits[1];
    if (drop === undefined) throw new Error("no drop");
    const run = (front: number): PlayState => ({
      ...start,
      escapeAt: 0,
      facing: 12,
      front,
      phase: "escape",
      tick: 900,
      x: middle(drop),
      z: runMiddle,
    });
    const climb = (from: PlayState): PlayState => {
      let state = pitfall(from);
      expect(state.scratched).toBe(true);
      for (let k = 0; k < fallTicks; k += 1) state = pitfall(state);
      return state;
    };
    expect(climb(run(collapseStart + 30_000)).x).toBeGreaterThan(drop.x1);
    expect(climb(run(drop.x1 + 1_000)).x).toBeLessThan(drop.x0);
  });

  it("are drawn going, then gone", () => {
    expect(goneFor(start, 0)).toBeLessThan(0);
    expect(goneFor(start, 2)).toBeLessThan(0);
    expect(goneFor(after(60), 2)).toBeGreaterThan(1);
    const run: PlayState = { ...after(60), escapeAt: 900, phase: "escape" };
    expect(goneFor({ ...run, tick: 900 }, 1)).toBeLessThan(0);
    expect(goneFor({ ...run, tick: 900 + escapeScene }, 1)).toBeGreaterThan(0);
    expect(goneFor({ ...run, phase: "out" }, 1)).toBe(99);
    expect(goneFor(run, 2)).toBe(99);
  });
});
