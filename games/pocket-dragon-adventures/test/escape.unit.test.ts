import { describe, expect, it } from "vitest";

import {
  collapseHurt,
  collapseStep,
  hatchTicks,
  maxTicks,
  pickReach,
  rockWarning,
} from "../src/rules/constants.ts";
import { act, candidates, gather, reachable } from "../src/rules/act.ts";
import {
  collapse,
  collapseStart,
  getOut,
  rocksFall,
} from "../src/rules/escape.ts";
import { harder } from "../src/rules/harm.ts";
import {
  crossingBraziers,
  eggs,
  exitLine,
  incubator,
  potions,
  rooms,
  runeStones,
  runMiddle,
  shards,
} from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import { advanceTo, stepTick } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";

// Reaching, gathering, and the escape: the eggs, rune stones, the nest and the incubator are reached for; shards and potions are picked
// up by walking over them; the Heart Egg brings the shrine down behind the dragon, rocks fall in the Fire Run, and out on the savanna the
// eggs hatch in the incubator.
const standing = (
  point: { x: number; z: number },
  more: Partial<PlayState> = {},
): PlayState => ({
  ...startRun(8),
  x: point.x,
  z: point.z + 600,
  ...more,
});
// The shrine ready, and its seal burned open (the sixth moment played).
const ready: Partial<PlayState> = {
  eggs: 0b011,
  lit: crossingBraziers,
  played: 0b100000,
  read: 0b111,
};
const acted = (state: PlayState): PlayState => {
  const stepped = act(state);
  if (!stepped.ok) throw new Error(stepped.reason);
  return stepped.state;
};

describe("reaching", () => {
  it("lifts an egg and reads a rune stone in reach, nearest first", () => {
    const egg = eggs[0] ?? { x: 0, z: 0 };
    expect(reachable(standing(egg))).toEqual({ index: 0, kind: "egg" });
    expect(acted(standing(egg)).eggs).toBe(0b001);
    const stone = runeStones[1] ?? { x: 0, z: 0 };
    expect(acted(standing(stone)).read).toBe(0b010);
    expect(reachable(startRun(1))).toBeNull();
    expect(act(startRun(1)).ok).toBe(false);
  });

  it("offers the nest only once the shrine is ready, and the incubator only once outside", () => {
    const nest = eggs[2] ?? { x: 0, z: 0 };
    expect(reachable(standing(nest))).toBeNull();
    expect(reachable(standing(nest, ready))).toEqual({ kind: "nest" });
    expect(candidates({ ...startRun(1), phase: "out" })).toHaveLength(1);
    expect(candidates({ ...startRun(1), phase: "escape" })).toEqual([]);
  });

  it("picks up shards and potions by walking over them", () => {
    const shard = shards[0] ?? { x: 0, z: 0 };
    expect(
      gather({ ...startRun(1), x: shard.x, z: shard.z + pickReach - 10 })
        .shards,
    ).toBe(1);
    const potion = potions[0] ?? { x: 0, z: 0 };
    expect(gather({ ...startRun(1), x: potion.x, z: potion.z })).toMatchObject({
      found: 1,
      potions: 2,
    });
  });
});

describe("the escape", () => {
  const heart = (): PlayState =>
    acted(standing(eggs[2] ?? { x: 0, z: 0 }, ready));

  it("begins when the Heart Egg is taken: the collapse starts at the shrine's east wall", () => {
    const state = heart();
    expect(state).toMatchObject({
      eggs: 0b111,
      escapeAt: state.tick,
      front: collapseStart,
      phase: "escape",
    });
  });

  it("sweeps the collapse west, hurting and throwing a dragon it catches", () => {
    const state = heart();
    expect(collapse(state).front).toBe(collapseStart - collapseStep);
    const caught = collapse({ ...state, front: state.x + collapseStep / 2 });
    expect(caught.caught).toBe(1);
    // Carrying all three eggs, every hit takes three eighths more.
    expect(caught.health).toBe(1000 - harder(collapseHurt, state));
    expect(harder(collapseHurt, state)).toBe(
      collapseHurt + Math.trunc((collapseHurt * 3) / 8),
    );
    expect(caught.x).toBeLessThan(state.x);
    expect(collapse(startRun(1))).toEqual(startRun(1));
    expect(collapse({ ...state, front: exitLine }).front).toBe(exitLine);
  });

  it("drops rocks in the Fire Run ahead of the dragon, by the run's own dice", () => {
    const state = { ...heart(), nextRock: 0, x: -30_000, z: runMiddle };
    const fallen = rocksFall(state);
    expect(fallen.rocks).toHaveLength(1);
    const rock = fallen.rocks[0];
    expect(rock?.lands).toBe(state.tick + rockWarning);
    expect(rock?.x ?? 0).toBeLessThan(state.x);
    expect(rocksFall(state)).toEqual(fallen);
    expect(rocksFall({ ...state, x: rooms.fireRun.x0 }).rocks).toEqual([]);
    expect(rocksFall({ ...state, nextRock: state.tick + 5 })).toEqual({
      ...state,
      nextRock: state.tick + 5,
    });
  });

  it("is over once the dragon is past the end of the Fire Run", () => {
    const out = getOut({ ...heart(), x: exitLine - 10 });
    expect(out).toMatchObject({ phase: "out", rocks: [] });
    expect(getOut({ ...heart(), x: exitLine + 10 }).phase).toBe("escape");
  });
});

describe("the hatching", () => {
  it("sets the eggs in the incubator, and they hatch a while later: the first quest is won, and the run goes on", () => {
    const out: PlayState = {
      ...startRun(3),
      eggs: 0b111,
      outAt: 10,
      phase: "out",
      x: incubator.x + 900,
      z: incubator.z,
    };
    const placed = acted(out);
    expect(placed).toMatchObject({
      hatchAt: placed.tick,
      phase: "hatching",
      way: -1,
    });
    const nearly = advanceTo(placed, placed.tick + hatchTicks - 1);
    expect(nearly).toMatchObject({ bornAt: -1, ended: false });
    const born = advanceTo(nearly, nearly.tick + 1);
    expect(born).toMatchObject({
      bornDry: true,
      bornTick: placed.tick + hatchTicks,
      ended: false,
      phase: "out",
    });
    expect(born.bornAt).toBeGreaterThan(0);
  });

  it("ends a run whose dragon faints, or whose time runs out", () => {
    expect(stepTick({ ...startRun(1), health: 0 })).toMatchObject({
      cause: "fainted",
      ended: true,
    });
    expect(
      advanceTo({ ...startRun(1), tick: maxTicks - 1 }, maxTicks),
    ).toMatchObject({ cause: "time", ended: true });
  });
});
