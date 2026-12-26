import { describe, expect, it } from "vitest";

import { act } from "../src/rules/act.ts";
import { full, poolTicks } from "../src/rules/constants.ts";
import { burnables } from "../src/rules/fire.ts";
import { headingTo, type Point } from "../src/rules/geometry.ts";
import {
  about,
  blastGuards,
  breatheOnGuards,
  crew,
  guardsTick,
  loose,
  mustered,
  solidNow,
  worthOf,
} from "../src/rules/guards.ts";
import { allKeys, lairTick } from "../src/rules/lair.ts";
import { doorMoment } from "../src/rules/moments.ts";
import { lairGate, lamps, rocket } from "../src/rules/places.ts";
import { lampOrder, lampsLit, lightLamp } from "../src/rules/riddles.ts";
import { scoreOf } from "../src/rules/score.ts";
import { startRun } from "../src/rules/state.ts";
import {
  acted,
  burnableAt,
  inLair,
  lairOf,
  standing,
} from "./support/second-states.ts";

// Defu's guards and the riddle outside her Lair, by their rules: how each is freed and what it drops, what they do to a dragon that lets them
// near, and the lamps, the keys and the door.
describe("her guards", () => {
  it("shake off the spell in the dragon's fire, a ghost only while it can be seen, and the last of a kind drops a key", () => {
    let state = inLair(0, { guards: mustered(0) });
    const ghosts = lairOf(state).guards.filter(({ kind }) => kind === "ghost");
    expect(ghosts).toHaveLength(3);
    const [ghost] = ghosts;
    if (ghost === undefined) throw new Error("no ghosts");
    const seen = Array.from({ length: 400 }, (_, world) =>
      solidNow({ ...state, world }, ghost, 0),
    );
    expect(new Set(seen)).toEqual(new Set([true, false]));
    state = { ...state, vision: 10 };
    for (let hits = 0; hits < 40; hits += 1)
      state = blastGuards(state, { x: 0, z: -315_000 }, 60_000);
    const { guards, keyAt } = lairOf(state);
    expect(guards.some(about)).toBe(false);
    expect(keyAt[0]).not.toBeNull();
    expect(keyAt[1]).not.toBeNull();
    expect(keyAt[2]).toBeNull();
    expect(worthOf(guards)).toBeGreaterThanOrEqual(600);
    expect(scoreOf(state)).toBeGreaterThanOrEqual(worthOf(guards));
    // Walked over, a key is picked up.
    const picked = lairTick({ ...state, ...keyAt[0] }, false);
    expect(lairOf(picked).keys).toBe(1);
  });

  it("are warmed by its breath, twice as fast with star fire", () => {
    const [ghost] = mustered(0);
    if (ghost === undefined) throw new Error("no guards");
    const at: Point = { x: ghost.x, z: ghost.z + 1_800 };
    const state = inLair(
      0,
      { guards: [ghost] },
      { ...standing(at), facing: headingTo(at, ghost), vision: 5 },
    );
    expect(lairOf(breatheOnGuards(state)).guards[0]?.heat).toBe(1);
    expect(
      lairOf(breatheOnGuards({ ...state, gifts: 0b10 })).guards[0]?.heat,
    ).toBe(2);
    const away = { ...state, facing: (state.facing + 8) % 16 };
    expect(breatheOnGuards(away)).toBe(away);
  });

  it("come at the dragon: ghosts and bananas nip, and acid dragons spit where it stands", () => {
    let state = inLair(
      0,
      { guards: mustered(0) },
      { health: full, vision: 0, x: 0, z: -318_600 },
    );
    let globs = 0;
    let lowest = full;
    for (let t = 0; t < 900; t += 1) {
      state = guardsTick({ ...state, world: state.world + 1 });
      globs = Math.max(globs, lairOf(state).globs.length);
      lowest = Math.min(lowest, state.health);
      if (state.health < 400) state = { ...state, health: full };
      state = { ...state, hurt: 0 };
    }
    expect(globs).toBeGreaterThan(0);
    expect(lowest).toBeLessThan(full);
    // In the air it is out of their reach, and the acid dries up.
    const pool = inLair(
      0,
      { globs: [{ lands: 100, x: 0, z: -318_600 }], guards: [] },
      { airborne: 9, world: 130, x: 0, z: -318_600 },
    );
    expect(guardsTick(pool).health).toBe(pool.health);
    expect(
      lairOf(guardsTick({ ...pool, world: 100 + poolTicks })).globs,
    ).toEqual([]);
    const lands = guardsTick({ ...pool, airborne: 0, world: 100 });
    expect(lands.health).toBeLessThan(pool.health);
  });

  it("are not there where there is no Lair", () => {
    const depths = startRun(1);
    expect(loose(depths, { x: 0, z: 0 })).toBe(depths);
    expect(guardsTick(depths)).toBe(depths);
    expect(breatheOnGuards(depths)).toBe(depths);
    expect(crew(0)).toHaveLength(7);
  });
});

describe("outside", () => {
  it("lights the lamps only in the riddle's order; a wrong one puts them out and lets a banana loose", () => {
    let state = inLair(0, { guards: [] });
    for (const lamp of lampOrder.slice(0, 2)) state = lightLamp(state, lamp);
    expect(lairOf(state).lamps).not.toBe(0);
    const wrong = lightLamp(state, 0);
    expect(lairOf(wrong).lamps).toBe(0);
    expect(lairOf(wrong).guards).toHaveLength(1);
    const lit = lightLamp(state, lampOrder[2]);
    expect(lairOf(lit).lamps).toBe(lampsLit);
    expect(lairOf(lit).keyAt[2]).not.toBeNull();
    const none = startRun(1);
    expect(lightLamp(none, 2)).toBe(none);
    // By fire: a lamp of the riddle, burnt long enough.
    const lamp = burnables[burnableAt(lamps[lampOrder[0]] ?? rocket)];
    const fresh = inLair(0, { guards: [] });
    expect(lamp?.done(fresh)).toBe(false);
    expect(lairOf(lamp?.finish(fresh) ?? fresh).lamps).toBe(1 << lampOrder[0]);
  });

  it("opens the door only to all three keys", () => {
    const at = { x: lairGate.x, z: lairGate.z + 1_200 };
    const shut = inLair(0, { guards: [], keys: 0b011 }, standing(at));
    expect(act(shut).ok).toBe(false);
    const open = acted({
      ...shut,
      lair: { ...lairOf(shut), keys: allKeys },
    });
    expect(open).toMatchObject({ lair: { stage: 1 }, moment: doorMoment });
  });
});
