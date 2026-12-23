// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { createCue } from "../src/page/cue.ts";
import {
  carried,
  carryStep,
  mayCarry,
  turnedOut,
  visionInput,
  wayOut,
} from "../src/rules/carry.ts";
import { hoseAhead, hoses, toHose, tripped } from "../src/rules/hoses.ts";
import { dragonRules } from "../src/rules/index.ts";
import { cracks, exitLine, pits, runMiddle } from "../src/rules/level.ts";
import { flutePieces, helperTicks } from "../src/rules/relics.ts";
import { startRun } from "../src/rules/state.ts";
import { escapeScene } from "../src/rules/constants.ts";
import { lostWords } from "../src/script/lines.ts";
import { byId, loadPage } from "./support/dom.ts";
import { stepTick } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";
import { inLair, standing } from "./support/second-states.ts";

// Getting past things: the fat hoses across the engine floor, which must be hopped; and the tunnel on the way out, where dragon vision turns
// the dragon the right way and the flute brings a friend to carry it over.
const [, hose] = hoses;
const [from, to] = [hose?.[3], hose?.[4]];
if (from === undefined || to === undefined) throw new Error("no hose");
const middle = {
  x: Math.round((from.x + to.x) / 2),
  z: Math.round((from.z + to.z) / 2),
};
const engine = (more: Partial<PlayState> = {}): PlayState =>
  inLair(
    1,
    { guards: [] },
    {
      ...standing({ x: middle.x, z: middle.z - 1_500 }),
      facing: 8,
      health: 1_000,
      way: 8,
      ...more,
    },
  );

describe("the hoses", () => {
  it("stop a dragon on foot, and let it off again", () => {
    let state = engine();
    for (let k = 0; k < 60; k += 1) state = stepTick(state);
    expect(state.z).toBeLessThan(middle.z);
    expect(toHose(state)).toBeGreaterThan(300 ** 2);
    // Straight back the way it came, there is nothing to stop it.
    const was = state.z;
    state = { ...state, way: 0 };
    for (let k = 0; k < 10; k += 1) state = stepTick(state);
    expect(state.z).toBeLessThan(was);
    const on = engine(standing(middle));
    expect(tripped(on, { x: middle.x, z: middle.z + 200 })).toBe(false);
  });

  it("are hopped over", () => {
    let state = engine();
    for (let k = 0; k < 90; k += 1) {
      if (state.airborne === 0 && hoseAhead(state, 900)) {
        const hop = dragonRules.step(state, {
          data: { tick: state.tick },
          type: "hop",
        });
        if (hop.ok) state = hop.state;
      }
      state = stepTick(state);
    }
    expect(state.z).toBeGreaterThan(middle.z + 400);
  });

  it("are there on the engine floor and nowhere else", () => {
    expect(hoseAhead(engine(), 1_600)).toBe(true);
    expect(hoseAhead(engine({ way: 0 }), 1_600)).toBe(false);
    expect(hoseAhead(engine({ facing: 8, way: -1 }), 1_600)).toBe(true);
    const above = inLair(2, {}, standing(middle));
    expect(hoseAhead(above, 1_600)).toBe(false);
    expect(tripped(above, middle)).toBe(false);
    expect(tripped(engine({ airborne: 3 }), middle)).toBe(false);
  });
});

const escaping = (more: Partial<PlayState> = {}): PlayState => ({
  ...startRun(5),
  callRest: 0,
  eggs: 0b111,
  escapeAt: 0,
  facing: 4,
  phase: "escape",
  // (Every little film of the way here has been seen.)
  played: 2 ** 30 - 1,
  relics: flutePieces,
  tick: 600,
  way: 4,
  world: 600,
  x: -15_000,
  z: runMiddle,
  ...more,
});

describe("lost on the way out", () => {
  it("is turned to face the way out by dragon vision, and runs that way if it was running", () => {
    expect(wayOut(escaping())).toBe(12);
    const seen = visionInput(escaping());
    expect(seen.ok).toBe(true);
    if (seen.ok)
      expect(seen.state).toMatchObject({ facing: 12, visions: 1, way: 12 });
    expect(turnedOut(escaping({ way: -1 }))).toEqual({ facing: 12, way: -1 });
    // Anywhere else it looks where it likes.
    expect(turnedOut(startRun(5))).toEqual({});
    expect(visionInput(escaping({ vision: 9 })).ok).toBe(false);
    expect(visionInput(escaping({ visionRest: 9 })).ok).toBe(false);
    expect(visionInput(escaping({ phase: "hatching" })).ok).toBe(false);
  });

  it("calls a friend that carries it over what is in the way, and sets it down on good floor", () => {
    const lost = escaping({ x: -16_000 });
    expect(mayCarry(lost)).toBe(true);
    expect(mayCarry({ ...lost, relics: 0 })).toBe(false);
    expect(mayCarry({ ...lost, callRest: 5 })).toBe(false);
    expect(mayCarry({ ...lost, phase: "explore" })).toBe(false);
    const called = dragonRules.step(lost, {
      data: { tick: lost.tick },
      type: "call",
    });
    if (!called.ok) throw new Error(called.reason);
    let state = called.state;
    expect(carried(state)).toBe(true);
    let ticks = 0;
    for (; carried(state) && ticks < 600; ticks += 1) state = stepTick(state);
    expect(ticks).toBeGreaterThanOrEqual(helperTicks - 40);
    expect(ticks).toBeLessThan(600);
    // Over the first crack at least, and not into the next, nor a pit.
    expect(state.x).toBeLessThan((cracks[0]?.[0] ?? 0) - carryStep);
    expect(state.x).toBeGreaterThan(exitLine);
    for (const [a, b] of cracks) expect(state.x > a && state.x < b).toBe(false);
    for (const pit of pits.slice(0, 2))
      expect(state.x > pit.x0 && state.x < pit.x1).toBe(false);
    expect(state.health).toBe(called.state.health);
    expect(state.hurt).toBeGreaterThan(0);
  });

  it("is told so by the page, with the key that turns it, while its back is to the way out", () => {
    loadPage();
    const cue = createCue();
    const words = (): string | null => byId("cue-word").textContent;
    const west = { x: -1, z: 0 };
    const east = { x: 1, z: 0 };
    const running = escaping({ tick: escapeScene + 600 });
    cue.show(running, east);
    expect(byId("cue").hidden).toBe(false);
    expect(words()).toBe(lostWords.seeing[2]);
    expect(byId("cue-key").textContent).toBe(lostWords.seeing[0]);
    cue.show({ ...running, visionRest: 40 }, east);
    expect(words()).toBe(lostWords.resting[2]);
    cue.show(running, west);
    expect(words()).not.toBe(lostWords.seeing[2]);
    cue.show(startRun(5), west);
    expect(byId("cue").hidden).toBe(true);
  });
});
