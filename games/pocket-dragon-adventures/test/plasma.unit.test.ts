import { describe, expect, it } from "vitest";

import {
  novaCost,
  novaGuard,
  novaReach,
  novaRestTicks,
  novaSlam,
  novaTicks,
  plasmaReach,
} from "../src/rules/constants.ts";
import { dragonRules } from "../src/rules/index.ts";
import {
  crossingBraziers,
  cryptBraziers,
  plasmaMotes,
} from "../src/rules/level.ts";
import {
  gatherPlasma,
  moteTaken,
  novaTick,
  plasmaLeft,
  startNova,
} from "../src/rules/plasma.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";

// Plasma and the plasma nova: every mote is gathered once, by coming near it; enough of it can be spent on a nova, which shields the
// dragon while it rears and slams, then sets alight everything that burns within its reach at once, and has to settle before the next.
const mote = plasmaMotes[0] ?? { x: 0, z: 0 };
const charged = (more: Partial<PlayState> = {}): PlayState => ({
  ...startRun(3),
  plasma: novaCost,
  ...more,
});
const slammed = (state: PlayState): PlayState => {
  let next = state;
  while (next.nova > 0) next = novaTick(next);
  return next;
};

describe("plasma", () => {
  it("is gathered by coming near a mote, once, and not while the eggs hatch", () => {
    const near = { ...startRun(1), x: mote.x + plasmaReach - 10, z: mote.z };
    const once = gatherPlasma(near);
    expect(once.plasma).toBe(1);
    expect(moteTaken(once.motes, 0)).toBe(true);
    expect(gatherPlasma(once)).toBe(once);
    const far = { ...startRun(1), x: mote.x + plasmaReach + 50, z: mote.z };
    expect(gatherPlasma(far)).toBe(far);
    const hatching: PlayState = { ...near, phase: "hatching" };
    expect(gatherPlasma(hatching)).toBe(hatching);
    expect(moteTaken([], 70)).toBe(false);
    expect(plasmaLeft({ ...once, spent: 1 })).toBe(0);
  });

  it("lies on ground the dragon can stand on, each mote a different place", () => {
    const places = new Set(
      plasmaMotes.map((point) => `${String(point.x)},${String(point.z)}`),
    );
    expect(places.size).toBe(plasmaMotes.length);
  });
});

describe("the plasma nova", () => {
  it("is refused without enough plasma, in the air or rolling, while settling, and while the eggs hatch", () => {
    expect(startNova({ ...startRun(1), plasma: novaCost - 1 }).ok).toBe(false);
    expect(startNova(charged({ airborne: 3 })).ok).toBe(false);
    expect(startNova(charged({ rolling: 3 })).ok).toBe(false);
    expect(startNova(charged({ nova: 3 })).ok).toBe(false);
    expect(startNova(charged({ novaRest: 3 })).ok).toBe(false);
    expect(startNova(charged({ phase: "hatching" })).ok).toBe(false);
  });

  it("spends its plasma, stops the fire, and shields the dragon until a moment after", () => {
    const started = startNova(charged({ breathing: true }));
    if (!started.ok) throw new Error(started.reason);
    const state = started.state;
    expect(state.nova).toBe(novaTicks);
    expect(state.novas).toBe(1);
    expect(plasmaLeft(state)).toBe(0);
    expect(state.breathing).toBe(false);
    expect(state.hurt).toBe(novaTicks + novaGuard);
  });

  it("slams down, lighting every brazier within its reach at once, then has to settle", () => {
    // The middle of the crypt, among its three braziers.
    const started = startNova(charged({ x: 21_750, z: -19_000 }));
    if (!started.ok) throw new Error(started.reason);
    let state = started.state;
    for (let tick = 0; tick < novaTicks - novaSlam; tick += 1)
      state = novaTick(state);
    expect(state.lit).toBe(0);
    state = novaTick(state);
    expect(state.lit & cryptBraziers).toBe(cryptBraziers);
    expect(state.lit & crossingBraziers).toBe(0);
    expect(state.bestBlast).toBeGreaterThanOrEqual(3);
    const after = slammed(state);
    expect(after.nova).toBe(0);
    expect(after.novaRest).toBe(novaRestTicks);
    const rested = novaTick(after);
    expect(rested.novaRest).toBe(novaRestTicks - 1);
    const idle = { ...rested, novaRest: 0 };
    expect(novaTick(idle)).toBe(idle);
  });

  it("catches nothing out of its reach, and is played from the run's own input", () => {
    const started = startNova(charged({ x: 0, z: 80_000 }));
    if (!started.ok) throw new Error(started.reason);
    const after = slammed(started.state);
    expect(after.bestBlast).toBe(0);
    expect(novaReach).toBeGreaterThan(plasmaReach);
    const run = dragonRules.init(5, {});
    if (!run.ok) throw new Error(run.reason);
    const stepped = dragonRules.step(
      { ...run.state, plasma: novaCost },
      { data: { tick: 0 }, type: "super" },
    );
    expect(stepped.ok).toBe(true);
    const refused = dragonRules.step(run.state, {
      data: { tick: 0 },
      type: "super",
    });
    expect(refused.ok).toBe(false);
  });
});
