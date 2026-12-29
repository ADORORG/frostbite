import { describe, expect, it } from "vitest";

import { act } from "../src/rules/act.ts";
import { climbTurn, full, wellPlasma } from "../src/rules/constants.ts";
import { callInput } from "../src/rules/flute.ts";
import { climb, loftTick, openVault, starred } from "../src/rules/loft.ts";
import { depthsShards, vaultDue } from "../src/rules/omen.ts";
import { climbMoment, vaultMoment } from "../src/rules/moments.ts";
import { gifts, loftHole, loftTop, vaultSpot } from "../src/rules/places.ts";
import { flutePieces } from "../src/rules/relics.ts";
import { startRun } from "../src/rules/state.ts";
import { stepTick } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";

// The secret above the Depths: what it takes, how the flute opens it, the climb up and down, and the garden's seven gifts.
const base = startRun(5);
const due: PlayState = {
  ...base,
  bananas: Array.from({ length: 16 }, () => ({
    fled: false,
    gone: 4,
    out: 0,
    rest: 0,
    x: 0,
    z: 0,
  })),
  relics: flutePieces,
  shards: depthsShards,
};
const aloft = (more: Partial<PlayState> = {}): PlayState => ({
  ...due,
  aloft: true,
  vault: true,
  x: loftTop.x,
  z: loftTop.z,
  ...more,
});

describe("the way up", () => {
  it("is due only with every shard, every banana and the whole flute, and only in the Depths", () => {
    expect(vaultDue(due)).toBe(true);
    expect(vaultDue({ ...due, shards: depthsShards - 1 })).toBe(false);
    expect(vaultDue({ ...due, relics: 0b0111 })).toBe(false);
    expect(vaultDue({ ...due, bananas: due.bananas.slice(1) })).toBe(false);
    expect(vaultDue({ ...due, phase: "escape" })).toBe(false);
    expect(vaultDue({ ...due, vault: true })).toBe(false);
  });

  it("opens to the flute, played anywhere, and is climbed from the Crossing", () => {
    const played = callInput(due);
    expect(played).toMatchObject({
      ok: true,
      state: { moment: vaultMoment, vault: true },
    });
    expect(openVault(due).momentAt).toBe(due.tick);
    const under = {
      ...openVault(due),
      moment: 0,
      x: vaultSpot.x,
      z: vaultSpot.z,
    };
    const held = act(under);
    expect(held).toMatchObject({
      ok: true,
      state: { climbing: 1, climbs: 1, moment: climbMoment },
    });
    const climbing = climb(under);
    expect(loftTick(climbing).aloft).toBe(false);
    const up = loftTick({ ...climbing, tick: climbing.tick + climbTurn });
    expect(up).toMatchObject({ aloft: true, climbing: 0, ...loftTop });
    const down = act({
      ...up,
      moment: 0,
      x: loftHole.x,
      z: loftHole.z - 1_400,
    });
    expect(down).toMatchObject({ ok: true, state: { climbing: 2 } });
    if (!down.ok) return;
    const back = loftTick({ ...down.state, tick: down.state.tick + climbTurn });
    expect(back).toMatchObject({ aloft: false, x: vaultSpot.x });
  });
});

describe("the gifts", () => {
  it("are each picked up once: a life, star fire, three potions, plasma, and a chest", () => {
    let state = aloft();
    for (const { where } of [...gifts, ...gifts])
      state = loftTick({ ...state, x: where.x, z: where.z });
    expect(state).toMatchObject({
      gifts: 0b1111111,
      lives: 1,
      plasma: due.plasma + wellPlasma,
      potions: due.potions + 3,
    });
    expect(starred(state)).toBe(true);
    expect(starred(due)).toBe(false);
  });

  it("bring the dragon back once, with the life to spare", () => {
    const spent = stepTick({ ...base, health: 0, lives: 1 });
    expect(spent).toMatchObject({ ended: false, health: full / 2, lives: 0 });
    expect(stepTick({ ...spent, health: 0 }).ended).toBe(true);
  });
});
