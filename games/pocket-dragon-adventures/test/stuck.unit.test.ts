import { describe, expect, it } from "vitest";

import { full } from "../src/rules/constants.ts";
import { collapseStart } from "../src/rules/escape.ts";
import { at, type Point } from "../src/rules/geometry.ts";
import { dragonRules } from "../src/rules/index.ts";
import { type RoomId, roomIds, rooms, spawn } from "../src/rules/level.ts";
import { unstick } from "../src/rules/move.ts";
import { startRun } from "../src/rules/state.ts";
import { advanceTo } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";
import { roomAt, solids, standable } from "../src/rules/world.ts";

// The dragon can never be shut in. Whatever the gates, vines and rubble are doing, every place it can stand joins up with the rest of the
// part of the Depths it is meant to be in, and no input, however wild, leaves it standing anywhere it could not have walked to.

const cell = 200;

// Every grid point (every `cell` millimetres) inside some room where the dragon can stand, as "x,z" keys.
function floorOf(state: PlayState): Set<string> {
  const blocking = solids(state);
  const cells = new Set<string>();
  for (const id of roomIds) {
    const room = rooms[id];
    for (let x = Math.ceil(room.x0 / cell) * cell; x <= room.x1; x += cell)
      for (let z = Math.ceil(room.z0 / cell) * cell; z <= room.z1; z += cell)
        if (standable(at(x, z), blocking)) cells.add(`${x},${z}`);
  }
  return cells;
}

// The cells joined to `from` by steps of one cell, north, south, east or west.
function reach(floor: ReadonlySet<string>, from: Point): Set<string> {
  const start = `${Math.round(from.x / cell) * cell},${Math.round(from.z / cell) * cell}`;
  const seen = new Set<string>([start]);
  const queue = [start];
  for (let key = queue.pop(); key !== undefined; key = queue.pop()) {
    const [x = 0, z = 0] = key.split(",").map(Number);
    for (const [dx, dz] of [
      [cell, 0],
      [-cell, 0],
      [0, cell],
      [0, -cell],
    ] as const) {
      const next = `${x + dx},${z + dz}`;
      if (floor.has(next) && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

// The rooms of the standing cells that cannot be reached, each once.
function cutOff(floor: ReadonlySet<string>, reached: ReadonlySet<string>) {
  const rooms = new Set<RoomId | null>();
  for (const key of floor)
    if (!reached.has(key)) {
      const [x = 0, z = 0] = key.split(",").map(Number);
      rooms.add(roomAt(at(x, z)));
    }
  return [...rooms].sort();
}

const opened = (state: PlayState): PlayState => ({
  ...state,
  broken: 0b111,
  burnt: 0b111,
  eggs: 0b011,
  lit: 0b1111111,
  played: 0b100000,
  read: 0b111,
});

const escaping = (state: PlayState): PlayState => ({
  ...opened(state),
  eggs: 0b111,
  front: collapseStart,
  phase: "escape",
  x: 0,
  z: -41_000,
});

describe("the dragon is never shut in", () => {
  it("can walk from its beam to every room the opening gates allow", () => {
    const start = startRun(1);
    const floor = floorOf(start);
    expect(floor.has("0,6000")).toBe(true);
    // At the start only what is behind a gate, a cracked wall or a vine curtain is out of reach: the three nooks, the sanctum, the
    // shrine, the crypt's alcoves, the crypt itself and the far half of its corridor (behind the corridor's vines), and the Fire Run and
    // the evening beyond.
    expect(cutOff(floor, reach(floor, spawn))).toEqual(
      [
        "beamNook",
        "cryptNook",
        "shrineNook",
        "crypt",
        "cryptHall",
        "cryptNorth",
        "cryptSouth",
        "fireRun",
        "outside",
        "sanctum",
        "shrine",
        "shrineNeck",
      ].sort(),
    );
  });

  it("can reach every room once every gate, vine, wall and brazier is done, except the sealed Fire Run", () => {
    const open = opened(startRun(1));
    const floor = floorOf(open);
    expect(cutOff(floor, reach(floor, spawn))).toEqual(["fireRun", "outside"]);
  });

  it("can run from the nest all the way out once the shrine comes down, with no pocket left behind", () => {
    const escape = escaping(startRun(1));
    const floor = floorOf(escape);
    const reached = reach(floor, escape);
    // The shrine gate has come down behind it: everything south of it is out of reach, and nothing else is.
    const lost = cutOff(floor, reached);
    expect(lost).not.toContain("shrine");
    expect(lost).not.toContain("fireRun");
    expect(lost).not.toContain("outside");
    expect(reached.has("-70000,-40000")).toBe(true);
  });

  it("is never put down where it cannot stand, whatever comes to stand on it", () => {
    const start = startRun(1);
    // A gate closing over it, and the dragon somewhere between rooms: it is moved to the nearest place it can stand.
    for (const where of [
      at(0, -26_000),
      at(29_800, -20_000),
      at(9_500, -20_000),
      at(-60_200, -40_000),
      at(5_000, 9_000),
    ]) {
      const state = { ...start, phase: "out" as const, ...where };
      const moved = unstick(state);
      expect(standable(moved, solids(moved))).toBe(true);
    }
    const fine = { ...start, x: 0, z: 0 };
    expect(unstick(fine)).toBe(fine);
  });
});

// A small seeded generator for the fuzz, so a failure always comes back the same.
function dice(seed: number): (sides: number) => number {
  let value = seed >>> 0;
  return (sides) => {
    value = (Math.imul(value, 1_664_525) + 1_013_904_223) >>> 0;
    return value % sides;
  };
}

// Plays `ticks` ticks from `state` with wild inputs (any way, running, hopping, rolling, breathing fire, charging and throwing blasts,
// dragon vision, drinking, novas), checking after every tick that the dragon stands where it can.
function fuzz(state: PlayState, seed: number, ticks: number): PlayState {
  const roll = dice(seed);
  let now = { ...state, fire: full, health: full, stamina: full };
  const kinds = ["move", "move", "move", "run", "hop", "roll", "fire"];
  const extra = ["blast", "vision", "drink", "super", "act"];
  for (let i = 0; i < ticks && !now.ended; i += 1) {
    if (roll(4) === 0) {
      const pick = roll(10);
      const type =
        pick < kinds.length ? kinds[pick] : extra[roll(extra.length)];
      const data: Record<string, number> = { tick: now.tick };
      if (type === "move") data["way"] = roll(17) - 1;
      if (type === "run" || type === "fire" || type === "blast")
        data["on"] = roll(2);
      const stepped = dragonRules.step(now, { data, type: type ?? "act" });
      if (stepped.ok) now = stepped.state;
    }
    // Hurt is kept off so the fuzz keeps walking about rather than fainting.
    now = { ...advanceTo(now, now.tick + 1), health: full };
    if (!standable(now, solids(now)))
      throw new Error(
        `shut in at ${now.x},${now.z} on tick ${now.tick} (${now.phase})`,
      );
  }
  return now;
}

describe("no input leaves the dragon shut in", () => {
  it("wanders the opening Depths for a long while and is always somewhere it can stand", () => {
    for (const seed of [1, 2, 3]) {
      const after = fuzz(startRun(seed), seed * 7, 6_000);
      expect(after.tick).toBeGreaterThan(5_000);
    }
  });

  it("wanders the open Depths and is always somewhere it can stand", () => {
    for (const seed of [4, 5]) {
      const after = fuzz(opened(startRun(seed)), seed * 11, 6_000);
      expect(after.tick).toBeGreaterThan(5_000);
    }
  });

  it("runs from the collapse with wild inputs and is always somewhere it can stand", () => {
    for (const seed of [6, 7, 8]) {
      const after = fuzz(escaping(startRun(seed)), seed * 13, 4_000);
      expect(after.tick).toBeGreaterThan(100);
    }
  });
});
