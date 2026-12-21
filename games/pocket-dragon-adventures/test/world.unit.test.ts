import { describe, expect, it } from "vitest";

import {
  bodyRadius,
  full,
  rollStep,
  runCost,
  runStep,
  walkStep,
} from "../src/rules/constants.ts";
import {
  at,
  box,
  distanceSquared,
  headingCount,
  headingTo,
  inCone,
  inside,
  stepFrom,
  touches,
  within,
} from "../src/rules/geometry.ts";
import {
  crossingBraziers,
  cryptBraziers,
  eggs,
  exitRubble,
  fireRunWall,
  portcullis,
  rooms,
  shrineGate,
  spawn,
} from "../src/rules/level.ts";
import { moveDragon, slide } from "../src/rules/move.ts";
import { countOf, has, startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import {
  roomAt,
  sanctumOpen,
  shrineOpen,
  shrineReady,
  solids,
  standable,
} from "../src/rules/world.ts";

// The Depths' shape: the floor plan in whole millimetres, what blocks the way and when, and how the dragon moves over it.
const fresh = (): PlayState => startRun(3);

describe("the geometry", () => {
  it("has sixteen ways, north first, round clockwise, and a step along each", () => {
    expect(headingCount).toBe(16);
    expect(stepFrom(at(0, 0), 0, 1000).z).toBeLessThan(0);
    expect(stepFrom(at(0, 0), 4, 1000).x).toBeGreaterThan(0);
    expect(headingTo(at(0, 0), at(0, -5_000))).toBe(0);
    expect(headingTo(at(0, 0), at(5_000, 0))).toBe(4);
    expect(headingTo(at(0, 0), at(0, 5_000))).toBe(8);
    expect(headingTo(at(0, 0), at(-5_000, 0))).toBe(12);
  });

  it("knows what is inside, touching, within reach and in a cone", () => {
    const room = box(0, 0, 4_000, 4_000);
    expect(inside(at(2_000, 2_000), room)).toBe(true);
    expect(inside(at(100, 2_000), room)).toBe(false);
    expect(inside(at(100, 2_000), room, 0)).toBe(true);
    expect(
      touches(at(2_000, 2_000), box(2_100, 1_900, 2_300, 2_100), bodyRadius),
    ).toBe(true);
    expect(touches(at(0, 0), box(2_100, 1_900, 2_300, 2_100), bodyRadius)).toBe(
      false,
    );
    expect(distanceSquared(at(0, 0), at(3, 4))).toBe(25);
    expect(within(at(0, 0), at(3, 4), 5)).toBe(true);
    expect(within(at(0, 0), at(3, 4), 4)).toBe(false);
    expect(inCone(at(0, 0), 0, at(0, -2_000), 3_000, 819)).toBe(true);
    expect(inCone(at(0, 0), 0, at(0, 2_000), 3_000, 819)).toBe(false);
    expect(inCone(at(0, 0), 0, at(0, -4_000), 3_000, 819)).toBe(false);
    expect(inCone(at(0, 0), 0, at(2_000, -200), 3_000, 819)).toBe(false);
  });
});

describe("the floor plan", () => {
  it("puts every place in its room, and the dragon's arrival in the Beam Hall", () => {
    expect(roomAt(spawn)).toBe("beamHall");
    expect(roomAt(at(0, -20_000))).toBe("crossing");
    expect(roomAt(at(-71_000, -40_000))).toBe("outside");
    expect(roomAt(at(500_000, 0))).toBeNull();
    for (const egg of eggs) expect(roomAt(egg)).not.toBeNull();
  });

  it("opens the sanctum once the crypt is lit, and the shrine once the Crossing, the runes and two eggs are done", () => {
    const state = fresh();
    expect(sanctumOpen(state)).toBe(false);
    expect(sanctumOpen({ ...state, lit: cryptBraziers })).toBe(true);
    const ready = { ...state, eggs: 0b011, lit: crossingBraziers, read: 0b111 };
    expect(shrineReady(ready)).toBe(true);
    // Ready, it still waits for its seal to burn open.
    expect(shrineOpen(ready)).toBe(false);
    expect(shrineOpen({ ...ready, played: 0b100000 })).toBe(true);
    expect(shrineReady({ ...ready, read: 0b011 })).toBe(false);
    expect(shrineOpen({ ...ready, phase: "escape", played: 0b100000 })).toBe(
      false,
    );
  });

  it("blocks the gates while shut, the Fire Run while exploring and the way back once out", () => {
    const has_ = (
      list: readonly { x0: number }[],
      thing: { x0: number },
    ): boolean => list.includes(thing);
    const exploring = solids(fresh());
    expect(has_(exploring, portcullis)).toBe(true);
    expect(has_(exploring, shrineGate)).toBe(true);
    expect(has_(exploring, fireRunWall)).toBe(true);
    expect(has_(exploring, exitRubble)).toBe(false);
    const open = solids({
      ...fresh(),
      eggs: 0b011,
      lit: crossingBraziers | cryptBraziers,
      played: 0b100000,
      read: 0b111,
    });
    expect(has_(open, portcullis)).toBe(false);
    expect(has_(open, shrineGate)).toBe(false);
    const out = solids({ ...fresh(), phase: "out" });
    expect(has_(out, fireRunWall)).toBe(false);
    expect(has_(out, exitRubble)).toBe(true);
    expect(standable(spawn, exploring)).toBe(true);
    expect(standable(at(rooms.beamHall.x0 - 5_000, 0), exploring)).toBe(false);
  });
});

describe("moving", () => {
  it("walks, runs on all fours at a cost, and gets its breath back standing", () => {
    const walking = moveDragon({ ...fresh(), way: 0 });
    expect(spawn.z - walking.z).toBe(walkStep);
    const running = moveDragon({ ...fresh(), running: true, way: 0 });
    expect(spawn.z - running.z).toBe(runStep);
    expect(running.stamina).toBe(full - runCost);
    const spent = moveDragon({
      ...fresh(),
      running: true,
      stamina: runCost - 1,
      way: 0,
    });
    expect(spawn.z - spent.z).toBe(walkStep);
    const resting = moveDragon({ ...fresh(), stamina: 500 });
    expect(resting.stamina).toBeGreaterThan(500);
    expect(moveDragon({ ...fresh(), phase: "hatching", way: 0 }).z).toBe(
      spawn.z,
    );
  });

  it("rolls fast the way it faces, and slides along a wall it walks into", () => {
    const rolling = moveDragon({ ...fresh(), facing: 4, rolling: 6 });
    expect(rolling.x - spawn.x).toBe(rollStep);
    const wall = rooms.beamHall.x1 - bodyRadius - 10;
    const along = slide(
      { ...fresh(), x: wall, z: 4_000 },
      3,
      walkStep,
      solids(fresh()),
    );
    expect(along.x).toBeLessThanOrEqual(rooms.beamHall.x1 - bodyRadius);
    expect(along.z).toBeLessThan(4_000);
    const corner = {
      ...fresh(),
      x: wall,
      z: rooms.beamHall.z1 - bodyRadius - 5,
    };
    expect(slide(corner, 6, walkStep, solids(fresh()))).toMatchObject({
      x: corner.x,
      z: corner.z,
    });
  });
});

describe("the bit sets", () => {
  it("count and test their bits", () => {
    expect(countOf(0b1011)).toBe(3);
    expect(countOf(0)).toBe(0);
    expect(has(0b100, 2)).toBe(true);
    expect(has(0b100, 1)).toBe(false);
  });
});
