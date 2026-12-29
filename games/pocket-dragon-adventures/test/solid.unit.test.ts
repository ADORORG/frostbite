import { describe, expect, it } from "vitest";

import { acidEdge, acidPits, inAcid } from "../src/rules/acid.ts";
import { full } from "../src/rules/constants.ts";
import type { Point } from "../src/rules/geometry.ts";
import { incubator } from "../src/rules/level.ts";
import { gifts, pumps } from "../src/rules/places.ts";
import { lockOn } from "../src/rules/powers.ts";
import { satchelSpot } from "../src/rules/satchel.ts";
import { boulders, savannaTrees, tanks } from "../src/rules/scenery.ts";
import { startRun } from "../src/rules/state.ts";
import { stepTick } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";
import { solids, standable } from "../src/rules/world.ts";
import { inLair } from "./support/second-states.ts";

// Nothing that looks solid can be walked into; the acid outside the Lair burns whoever stands in it; and before a pump the charge locks on
// to the pump.
const start = startRun(2);
const canStand = (state: PlayState, at: Point): boolean =>
  standable(at, solids(state));

describe("what stands about", () => {
  it("cannot be walked into on the savanna", () => {
    const out: PlayState = { ...start, eggs: 7, phase: "out" };
    for (const at of [
      incubator,
      { x: incubator.x + 1_300, z: incubator.z },
      { x: incubator.x, z: incubator.z - 1_500 },
      ...boulders.map((rock) => rock.at),
      ...savannaTrees,
      { x: -61_600, z: -46_000 },
    ])
      expect(canStand(out, at), JSON.stringify(at)).toBe(false);
    expect(canStand(out, { x: incubator.x + 1_700, z: incubator.z })).toBe(
      true,
    );
  });

  it("cannot be walked into in the shrine, the garden or the Lair", () => {
    expect(canStand(start, satchelSpot)).toBe(false);
    expect(canStand({ ...start, satchel: true }, satchelSpot)).toBe(true);
    const garden: PlayState = { ...start, aloft: true };
    for (const { where } of gifts) expect(canStand(garden, where)).toBe(false);
    // Its corners, past the parapet.
    for (const x of [-7_600, 7_600])
      for (const z of [192_400, 207_600])
        expect(canStand(garden, { x, z })).toBe(false);
    for (const tank of tanks) expect(canStand(inLair(1), tank)).toBe(false);
  });
});

describe("the acid pits", () => {
  const [pit] = acidPits;
  const where = pit?.at ?? { x: 0, z: 0 };
  const by = (more: Partial<PlayState> = {}): PlayState =>
    inLair(0, { guards: [] }, { ...where, health: full, ...more });

  it("burn whoever stands in one, and nobody who hops it or stands at its edge", () => {
    expect(inAcid(by())).toBe(true);
    expect(stepTick(by()).health).toBeLessThan(full);
    expect(stepTick(by({ airborne: 8 })).health).toBe(full);
    const edge = where.x + (pit?.wide ?? 0) - acidEdge + 60;
    expect(stepTick(by({ x: edge })).health).toBe(full);
    expect(inAcid({ ...by(), phase: "explore" })).toBe(false);
  });
});

describe("the lock", () => {
  it("takes the pump before a guard a little nearer, a little off to its side, and only when it is aimed at", () => {
    const pump = pumps[0] ?? { x: 0, z: 0 };
    const guard = {
      gone: -1,
      heat: 0,
      kind: "banana",
      rest: 0,
      x: pump.x + 2_600,
      z: pump.z + 900,
    } as const;
    const facing = (way: number, x = 5_500): PlayState =>
      inLair(2, { guards: [guard] }, { facing: way, x: pump.x + x, z: pump.z });
    expect(lockOn(facing(12))?.where).toEqual(pump);
    expect(lockOn(facing(12))?.wide).toBeGreaterThan(1_000);
    expect(lockOn(facing(13, 4_000))?.where).toEqual(pump);
    // Turned away from it, nothing is locked on to: it has to be aimed at.
    expect(lockOn(facing(15, 4_000))).toBeNull();
    expect(lockOn(facing(4))).toBeNull();
  });
});
