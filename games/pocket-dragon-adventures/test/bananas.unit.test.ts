import { describe, expect, it } from "vitest";

import {
  alive,
  bananaCount,
  bananasBlasted,
  bananasLeft,
  bananasOut,
  bananasTick,
  bite,
  blastBananas,
  breatheOnBananas,
  makeBunch,
} from "../src/rules/bananas.ts";
import {
  full,
  gateOpensAt,
  novaSlam,
  sealReach,
} from "../src/rules/constants.ts";
import { allRunes, crossingBraziers, rooms } from "../src/rules/level.ts";
import { momentOf, momentTicks, ringMoment } from "../src/rules/moments.ts";
import { novaTick } from "../src/rules/plasma.ts";
import { burst, lockOn } from "../src/rules/powers.ts";
import { gatherSatchel, satchelSpot } from "../src/rules/satchel.ts";
import { scoreOf } from "../src/rules/score.ts";
import { startRun } from "../src/rules/state.ts";
import { stepTick } from "../src/rules/tick.ts";
import type { Banana, PlayState } from "../src/rules/types.ts";
import { inside } from "../src/rules/geometry.ts";
import { sealMoment, shrineOpen, shrineReady } from "../src/rules/world.ts";

// The shrine's seal and the banana bunch behind it: the seal burns open only when the dragon comes near with the shrine ready, the gate
// opens partway through that moment, sixteen bananas pour out and swarm, fire sends them flying, and a satchel of $DUN waits inside.

const ready: PlayState = {
  ...startRun(4),
  eggs: 0b011,
  lit: crossingBraziers,
  // The Crossing's own moment has played, and both rings of the relic core have turned.
  played: 0b10 | (0b11 << ringMoment),
  read: allRunes,
  tick: 500,
  world: 500,
  x: 0,
  z: -21_000,
};
const sealed = (at: number): PlayState => ({
  ...ready,
  bananas: makeBunch(at),
  moment: sealMoment,
  momentAt: at,
  played: (1 << sealMoment) | (0b11 << ringMoment),
});
const outAll = (state: PlayState, at: Partial<Banana>): PlayState => ({
  ...state,
  bananas: state.bananas.map((banana) => ({ ...banana, out: 0, ...at })),
});

describe("the shrine's seal", () => {
  it("burns open only as the dragon comes near with the shrine ready", () => {
    expect(shrineReady(ready)).toBe(true);
    expect(shrineOpen(ready)).toBe(false);
    const far = stepTick({ ...ready, z: -26_000 + sealReach + 2_000 });
    expect(momentOf(far)).toBe("none");
    const near = stepTick(ready);
    expect(momentOf(near)).toBe("seal");
    expect(near.bananas).toHaveLength(bananaCount);
    expect(stepTick({ ...ready, eggs: 0b001 }).moment).toBe(0);
  });

  it("opens the gate partway through its moment, and the collapse shuts it again", () => {
    expect(shrineOpen({ ...sealed(500), tick: 500 + gateOpensAt - 1 })).toBe(
      false,
    );
    expect(shrineOpen({ ...sealed(500), tick: 500 + gateOpensAt })).toBe(true);
    const later = { ...sealed(500), tick: 500 + (momentTicks[5] ?? 0) + 30 };
    expect(shrineOpen(later)).toBe(true);
    expect(shrineOpen({ ...later, phase: "escape" })).toBe(false);
  });
});

describe("the banana bunch", () => {
  it("waits behind the gate, then runs out one after another", () => {
    const bunch = makeBunch(500);
    expect(bunch.every(alive)).toBe(true);
    expect(bunch[0]?.out).toBe(500 + bananasOut);
    expect((bunch[1]?.out ?? 0) - (bunch[0]?.out ?? 0)).toBeGreaterThan(0);
    for (const banana of bunch)
      expect(inside(banana, rooms.shrineNeck)).toBe(true);
    const waiting = bananasTick(sealed(500), true);
    expect(waiting.bananas).toEqual(sealed(500).bananas);
  });

  it("swarms the dragon, keeping to the Crossing, the shrine's neck and the shrine", () => {
    let state = outAll({ ...sealed(0), moment: 0, tick: 600 }, {});
    for (let tick = 0; tick < 300; tick += 1)
      state = bananasTick({ ...state, hurt: 30, tick: 600 + tick }, false);
    const near = state.bananas.filter(
      (banana) => Math.hypot(banana.x - state.x, banana.z - state.z) < 4_000,
    );
    expect(near.length).toBeGreaterThan(8);
    for (const banana of state.bananas)
      expect(
        [rooms.crossing, rooms.shrineNeck, rooms.shrine].some((room) =>
          inside(banana, room, 200),
        ),
      ).toBe(true);
  });

  it("nibbles the dragon that it reaches, then backs off; but not while a moment plays", () => {
    const close = outAll({ ...sealed(0), moment: 0, tick: 600 }, {});
    const bitten = {
      ...close,
      bananas: close.bananas.map((banana, index) =>
        index === 0 ? { ...banana, x: close.x + 200, z: close.z } : banana,
      ),
    };
    const after = bananasTick(bitten, false);
    expect(after.health).toBe(full - bite - Math.trunc((bite * 2) / 8));
    expect(after.bananas[0]?.rest).toBeGreaterThan(600);
    expect(bananasTick(bitten, true).health).toBe(full);
  });

  it("runs off once the escape begins", () => {
    const fleeing = bananasTick({ ...sealed(0), phase: "escape" }, false);
    expect(fleeing.bananas.every((banana) => banana.fled)).toBe(true);
    expect(bananasBlasted(fleeing)).toBe(0);
    expect(bananasLeft(fleeing)).toBe(0);
    expect(bananasTick(fleeing, false)).toBe(fleeing);
    expect(bananasTick(ready, false)).toBe(ready);
  });

  it("is sent flying by the breath in its cone, the burst, and the nova", () => {
    const facing = outAll(
      { ...sealed(0), facing: 8, moment: 0, tick: 700 },
      { x: 0, z: -19_500 },
    );
    expect(bananasBlasted(breatheOnBananas(facing))).toBe(bananaCount);
    expect(breatheOnBananas({ ...facing, facing: 0 })).toEqual({
      ...facing,
      facing: 0,
    });
    const burst16 = burst(facing, {
      lands: 700,
      reach: 1_000,
      x: 0,
      z: -19_500,
    });
    expect(bananasBlasted(burst16)).toBe(bananaCount);
    expect(blastBananas(facing, { x: 30_000, z: 0 }, 500)).toBe(facing);
    const nova = novaTick({ ...facing, nova: novaSlam });
    expect(bananasBlasted(nova)).toBe(bananaCount);
    expect(lockOn(facing)?.kind).toBe("banana");
  });

  it("scores forty a banana, and more for the whole bunch", () => {
    const blasted = (count: number): PlayState => ({
      ...ready,
      bananas: makeBunch(0).map((banana, index) =>
        index < count ? { ...banana, gone: 1 } : banana,
      ),
    });
    expect(scoreOf(blasted(3)) - scoreOf(ready)).toBe(120);
    expect(scoreOf(blasted(16)) - scoreOf(ready)).toBe(16 * 40 + 150);
  });
});

describe("the satchel of $DUN", () => {
  it("is picked up by walking over it, once, and not once the eggs hatch", () => {
    const there = { ...ready, x: satchelSpot.x + 300, z: satchelSpot.z };
    const taken = gatherSatchel(there);
    expect(taken.satchel).toBe(true);
    expect(gatherSatchel(taken)).toBe(taken);
    expect(gatherSatchel(ready)).toBe(ready);
    expect(gatherSatchel({ ...there, phase: "hatching" }).satchel).toBe(false);
    expect(scoreOf(taken) - scoreOf(there)).toBe(250);
  });
});
