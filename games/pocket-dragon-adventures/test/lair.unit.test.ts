import { describe, expect, it } from "vitest";

import {
  burstHeat,
  coreDelay,
  coresNeed,
  full,
  hatchTicks,
  laserBurn,
  laserGlow,
  laserTrack,
  launchTicks,
  rocketsMost,
  shipAfter,
  shipTicks,
  waveStep,
  waveWarn,
} from "../src/rules/constants.ts";
import {
  beamPhase,
  eyes,
  onBeam,
  stamp,
  waveReach,
} from "../src/rules/defu.ts";
import { burnables, scorch } from "../src/rules/fire.ts";
import { incubator } from "../src/rules/level.ts";
import {
  enterLair,
  knockedOut,
  lairTick,
  mayRise,
  nextStage,
  shipSeen,
} from "../src/rules/lair.ts";
import {
  arriveMoment,
  bossMoment,
  defuMoment,
  launchMoment,
  lostMoment,
  mayCut,
  momentTicks,
  spillMoment,
} from "../src/rules/moments.ts";
import {
  allCores,
  allPumps,
  answerStones,
  cores,
  defuAt,
  lairFinds,
  lifts,
  pumps,
  rocket,
  sockets,
  trailEnd,
} from "../src/rules/places.ts";
import {
  answer,
  pickRiddles,
  riddleAnswers,
  riddleNow,
} from "../src/rules/riddles.ts";
import { scoreOf } from "../src/rules/score.ts";
import { startRun } from "../src/rules/state.ts";
import { advanceTo } from "../src/rules/tick.ts";
import type { Lair, PlayState } from "../src/rules/types.ts";
import {
  acted,
  atTheLair,
  burnableAt,
  chaseOf,
  driving,
  inLair,
  lairOf,
  standing,
} from "./support/second-states.ts";

// Defu's Lair by its rules: how the second quest begins, the three floors one after another, Defu's eyes and her stamp, the rocket, and what
// being knocked out costs.
describe("the way there", () => {
  it("opens once the eggs have hatched and Defu's ship has gone over", () => {
    const out: PlayState = {
      ...startRun(3),
      eggs: 0b111,
      hatchAt: 0,
      health: 900,
      outAt: 10,
      phase: "hatching",
      ...standing(incubator),
    };
    const born = lairTick({ ...out, tick: hatchTicks }, false);
    expect(born).toMatchObject({ bornTick: hatchTicks, phase: "out" });
    expect(shipSeen(born)).toBe(false);
    const later = { ...born, tick: born.tick + shipAfter + shipTicks };
    expect(shipSeen(later)).toBe(true);
    expect(lairTick(later, false).phase).toBe("out");
    const followed = lairTick({ ...later, ...standing(trailEnd) }, false);
    expect(followed).toMatchObject({
      lair: { stage: 0 },
      moment: defuMoment,
      phase: "lair",
    });
  });

  it("goes from Defu to the kart, and from the kart to her door", () => {
    const seen = advanceTo(atTheLair, (momentTicks[defuMoment] ?? 0) + 2);
    expect(seen.phase).toBe("chase");
    const there = lairTick(
      { ...driving(), chase: { ...chaseOf(driving()), s: 1_700_000 } },
      false,
    );
    expect(there).toMatchObject({ moment: arriveMoment, phase: "lair" });
    expect(lairOf(there).guards.length).toBeGreaterThan(5);
  });
});

describe("the engine floor", () => {
  it("asks two of its five riddles, takes the right stone, and stings for a wrong one", () => {
    for (let seed = 1; seed < 40; seed += 1) {
      const { asked } = pickRiddles(seed);
      expect(new Set(asked).size).toBe(2);
      for (const one of asked) expect(one).toBeLessThan(riddleAnswers.length);
    }
    let state = inLair(1, { answered: 0, asked: [2, 4], guards: [] });
    expect(mayRise(lairOf(state))).toBe(false);
    const wrong = answer(state, 0);
    expect(wrong.health).toBeLessThan(state.health);
    expect(lairOf(wrong)).toMatchObject({ answered: 0 });
    expect(lairOf(wrong).guards).toHaveLength(1);
    expect(answer(state, 9).health).toBeLessThan(state.health);
    // By reaching for the stones themselves.
    for (const riddle of [2, 4]) {
      const stone = answerStones[riddleAnswers[riddle] ?? 0] ?? rocket;
      state = acted({ ...state, x: stone.x, z: stone.z + 1_100 });
    }
    expect(riddleNow(lairOf(state))).toBe(-1);
    expect(answer(state, 1)).toBe(state);
    expect(mayRise(lairOf(state))).toBe(true);
    const lift = lifts[0] ?? rocket;
    const up = acted({ ...state, ...standing(lift) });
    expect(lairOf(up).stage).toBe(2);
    expect(lairOf(up).guards).toHaveLength(7);
  });
});

describe("the loading floor", () => {
  it("has three pumps to stop, each letting a banana loose, and then a lift to the top", () => {
    let state = inLair(2, { guards: [], pumps: 0 });
    const heat = [...state.heat];
    for (const pump of pumps) {
      const index = burnableAt(pump);
      expect(burnables[index]?.done(state)).toBe(false);
      for (let hits = 0; hits < 9; hits += 1)
        state = scorch(state, index, heat);
    }
    expect(lairOf(state).pumps).toBe(allPumps);
    expect(lairOf(state).guards).toHaveLength(3);
    // (The coloured stones come first: `stones.unit.test.ts`.)
    expect(mayRise(lairOf(state))).toBe(false);
    state = inLair(2, {
      pumps: allPumps,
      stones: { at: sockets, born: 1, pattern: [0, 1, 2], set: 0b111 },
    });
    expect(mayRise(lairOf(state))).toBe(true);
    const lift = lifts[1] ?? rocket;
    const top = acted({ ...state, ...standing(lift) });
    expect(top).toMatchObject({ lair: { stage: 3 }, moment: bossMoment });
    expect(lairOf(top).launchAt).toBe(top.world + launchTicks);
  });
});

describe("the top floor", () => {
  const top = (more: Partial<Lair> = {}, rest: Partial<PlayState> = {}) =>
    inLair(
      3,
      {
        guards: [],
        laserAt: 1_000_000,
        launchAt: 9_000,
        waveAt: 1_000_000,
        ...more,
      },
      { world: 100, x: 0, z: -160_000, ...rest },
    );

  it("breaks a core with enough heat, which holds the launch back, and then the rocket can be cracked", () => {
    let state = top();
    const heat = [...state.heat];
    const rocketIndex = burnableAt(rocket);
    expect(burnables[rocketIndex]?.done(state)).toBe(true);
    for (const core of cores)
      for (let hits = 0; hits < Math.ceil(coresNeed / burstHeat); hits += 1)
        state = scorch(state, burnableAt(core), heat);
    expect(lairOf(state)).toMatchObject({
      cores: allCores,
      launchAt: 9_000 + 3 * coreDelay,
    });
    for (let hits = 0; hits < 40; hits += 1)
      state = scorch(state, rocketIndex, heat);
    expect(lairOf(state).spilled).toBe(true);
    const spilling = lairTick(state, false);
    expect(spilling.moment).toBe(spillMoment);
    const done = lairTick(
      { ...spilling, tick: spilling.tick + (momentTicks[spillMoment] ?? 0) },
      false,
    );
    expect(done).toMatchObject({ cause: "hatched", ended: true });
    expect(scoreOf(done)).toBeGreaterThan(5_000);
  });

  it("draws a line after the dragon, holds it, and burns along it; a roll goes through", () => {
    const state = top({ laserAt: 100 });
    const aimed = eyes(state, lairOf(state));
    expect(lairOf(aimed).aim).toEqual({ x: state.x, z: state.z });
    const phase = (since: number) => beamPhase(lairOf(aimed), 100 + since);
    expect(phase(-1)).toBeNull();
    expect(phase(0)).toBe("aiming");
    expect(phase(laserTrack)).toBe("set");
    expect(phase(laserGlow)).toBe("burning");
    expect(phase(laserGlow + laserBurn)).toBeNull();
    const later = (world: number, more: Partial<PlayState> = {}) => {
      const now = { ...aimed, world, ...more };
      return eyes(now, lairOf(now));
    };
    expect(later(50).health).toBe(state.health);
    expect(later(100 + laserTrack).health).toBe(state.health);
    expect(later(100 + laserGlow).health).toBeLessThan(state.health);
    expect(later(100 + laserGlow, { rolling: 12 }).health).toBe(state.health);
    expect(later(100 + laserGlow, { x: 14_000 }).health).toBe(state.health);
    const over = later(100 + laserGlow + laserBurn);
    expect(lairOf(over).aim).toBeNull();
    expect(lairOf(over).laserAt).toBeGreaterThan(over.world);
    expect(onBeam({ x: 0, z: -160_000 }, defuAt)).toBe(false);
  });

  it("sends a ring out over the floor, to be hopped", () => {
    const state = top({ waveAt: 100 });
    expect(waveReach(lairOf(state), 99)).toBeNull();
    expect(waveReach(lairOf(state), 100)).toBe(0);
    const far = Math.hypot(state.x - defuAt.x, state.z - defuAt.z);
    const world = 100 + waveWarn + Math.round(far / waveStep);
    const meet = (more: Partial<PlayState>) => {
      const now = { ...state, world, ...more };
      return stamp(now, lairOf(now));
    };
    expect(meet({}).health).toBeLessThan(state.health);
    expect(meet({ airborne: 6 }).health).toBe(state.health);
    expect(meet({ rolling: 12 }).health).toBe(state.health);
    expect(meet({ x: 16_000, z: -156_000 }).health).toBe(state.health);
    const done = stamp({ ...state, world: 100_000 }, lairOf(state));
    expect(lairOf(done).waveAt).toBeGreaterThan(100_000);
  });

  it("has potions and plasma lying about", () => {
    const [potion, , plasma] = lairFinds;
    const drunk = lairTick(top({}, standing(potion ?? rocket)), false);
    expect(drunk.potions).toBe(top().potions + 1);
    const bright = lairTick(top({}, standing(plasma ?? rocket)), false);
    expect(bright.plasma).toBeGreaterThan(top().plasma);
  });

  it("loses a rocket when its time comes or the dragon can go no further, and the quest with the third", () => {
    const flown = lairTick(top({ launchAt: 100 }), false);
    expect(flown).toMatchObject({ lair: { rockets: 1 }, moment: launchMoment });
    const after = (state: PlayState, moment = launchMoment): PlayState =>
      lairTick(
        { ...state, tick: state.tick + (momentTicks[moment] ?? 0) },
        false,
      );
    const again = after(flown);
    expect(again).toMatchObject({ ended: false, health: full, moment: 0 });
    expect(lairOf(again)).toMatchObject({ cores: 0, rockets: 1, stage: 3 });
    const beaten = knockedOut(top({ rockets: rocketsMost - 1 }, { health: 0 }));
    // The last of them has a film of its own, and the run ends with it: no sooner, unless the player has seen enough.
    expect(beaten.moment).toBe(lostMoment);
    expect(after(beaten).ended).toBe(false);
    expect(after(beaten, lostMoment)).toMatchObject({
      cause: "launched",
      ended: true,
    });
    expect(mayCut(beaten)).toBe(false);
    expect(mayCut({ ...beaten, tick: beaten.tick + 90 })).toBe(true);
  });
});

describe("being knocked out", () => {
  it("costs only the way back to the door of that floor, and what was done there stays done", () => {
    const state = inLair(2, { guards: [], pumps: 0b011 }, { health: 0 });
    const woken = knockedOut(state);
    expect(woken).toMatchObject({ ended: false, health: full });
    expect(lairOf(woken)).toMatchObject({ pumps: 0b011, stage: 2, tumbles: 1 });
    expect(knockedOut({ ...driving(), health: 0 }).phase).toBe("chase");
    const depths = startRun(4);
    expect(knockedOut(depths)).toBe(depths);
    expect(nextStage(depths)).toBe(depths);
    expect(lairOf(enterLair(depths)).stage).toBe(0);
  });
});
