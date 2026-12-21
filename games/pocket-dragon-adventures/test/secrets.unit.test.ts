import { describe, expect, it } from "vitest";

import {
  blastFull,
  escapeScene,
  full,
  novaCost,
} from "../src/rules/constants.ts";
import { collapseStart } from "../src/rules/escape.ts";
import { at } from "../src/rules/geometry.ts";
import { guideCalm, guidedSlow, guideOf } from "../src/rules/guide.ts";
import { dragonRules } from "../src/rules/index.ts";
import {
  blades,
  cracks,
  exitLine,
  jets,
  runMiddle,
} from "../src/rules/level.ts";
import { lockOn } from "../src/rules/powers.ts";
import { scoreOf } from "../src/rules/score.ts";
import {
  crackedWalls,
  scrolls,
  wallSpots,
  wallsStanding,
} from "../src/rules/secrets.ts";
import { startRun } from "../src/rules/state.ts";
import { advanceTo, stepTick } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";
import { solids, standable } from "../src/rules/world.ts";

// The Depths' secrets (cracked walls broken by a blast or a nova, clue scrolls picked up by walking over them) and the escape's guide
// (what the next danger is, what gets past it, and the world slowing for it).

const input = (
  state: PlayState,
  type: string,
  more: Record<string, number> = {},
): PlayState => {
  const stepped = dragonRules.step(state, {
    data: { ...more, tick: state.tick },
    type,
  });
  if (!stepped.ok) throw new Error(stepped.reason);
  return stepped.state;
};

const wall = wallSpots[0] ?? at(0, 0);

describe("cracked walls", () => {
  it("stand in the way until a charged blast bursts by one, then are gone for good", () => {
    // East of the Beam Hall's west wall, facing west at it.
    let state: PlayState = { ...startRun(1), facing: 12, x: -2_400, z: wall.z };
    expect(wallsStanding(state)).toHaveLength(3);
    expect(standable(at(-4_000, 4_000), solids(state))).toBe(false);
    expect(lockOn(state)).toMatchObject({ index: 0, kind: "wall" });
    state = input(state, "blast", { on: 1 });
    state = advanceTo(state, state.tick + blastFull);
    state = input(state, "blast", { on: 0 });
    expect(state.bolt).not.toBeNull();
    state = advanceTo(state, state.tick + 20);
    expect(state.broken).toBe(0b001);
    expect(wallsStanding(state)).toHaveLength(2);
    expect(standable(at(-4_000, 4_000), solids(state))).toBe(true);
    // Nothing is locked on to once it is down.
    expect(lockOn(state)?.kind).not.toBe("wall");
  });

  it("break in a plasma nova let loose beside them, and not from afar", () => {
    const spot = wallSpots[1] ?? at(0, 0);
    const near: PlayState = {
      ...startRun(1),
      plasma: novaCost,
      x: spot.x,
      z: spot.z - 1_200,
    };
    const after = advanceTo(input(near, "super"), near.tick + 40);
    expect(after.broken & 0b010).toBe(0b010);
    const far: PlayState = { ...near, x: 0, z: -20_000 };
    expect(advanceTo(input(far, "super"), far.tick + 40).broken).toBe(0);
  });

  it("each close a nook that has a floor of its own", () => {
    for (const [index, box] of crackedWalls.entries()) {
      const scroll = scrolls[3 + index] ?? at(0, 0);
      const opened = { ...startRun(1), broken: 0b111 };
      expect(standable(scroll, solids(opened))).toBe(true);
      expect(box.x1 > box.x0 && box.z1 > box.z0).toBe(true);
    }
  });
});

describe("clue scrolls", () => {
  it("are picked up by walking over them, each once, and count in the score", () => {
    const start = startRun(1);
    const scroll = scrolls[0] ?? at(0, 0);
    const before = scoreOf({ ...start, ended: true });
    const over = stepTick({ ...start, x: scroll.x, z: scroll.z + 400 });
    expect(over.scrolls).toBe(0b1);
    expect(stepTick(over).scrolls).toBe(0b1);
    expect(scoreOf({ ...over, ended: true })).toBe(before + 60);
    expect(scoreOf({ ...start, broken: 0b111, ended: true }) - before).toBe(
      300,
    );
    // Not while the eggs hatch.
    const hatching = stepTick({
      ...start,
      phase: "hatching",
      x: scroll.x,
      z: scroll.z,
    });
    expect(hatching.scrolls).toBe(0);
  });
});

const escaping = (more: Partial<PlayState> = {}): PlayState => ({
  ...startRun(1),
  eggs: 0b111,
  escapeAt: 0,
  front: collapseStart,
  phase: "escape",
  tick: escapeScene + guideCalm + 10,
  world: guideCalm + 10,
  x: -8_000,
  z: runMiddle,
  ...more,
});

describe("the escape's guide", () => {
  it("says nothing outside the escape", () => {
    expect(guideOf(startRun(1))).toBeNull();
    expect(guidedSlow(startRun(1))).toBe(false);
  });

  it("slows the world for the escape's first moments", () => {
    const fresh = escaping({ escapeAt: 0, tick: 1, world: 1 });
    expect(guidedSlow(fresh)).toBe(true);
    const later = advanceTo(fresh, 40);
    expect(later.world).toBeLessThan(30);
  });

  it("cues a hop at a molten crack, a roll at a jet or a blade, and running with the way clear", () => {
    const [from = 0, to = 0] = cracks[0] ?? [];
    const crack = guideOf(escaping({ x: to + 800 }));
    expect(crack).toMatchObject({ cue: "hop", now: true });
    expect(guideOf(escaping({ x: to + 3_000 }))?.now).toBe(false);
    expect(guideOf(escaping({ x: from + 100 }))?.cue).toBe("hop");
    const jet = jets[0] ?? 0;
    const jetGuide = [0, 20, 40].map(
      (world) => guideOf(escaping({ world, x: jet + 900 }))?.cue,
    );
    expect(jetGuide).toContain("roll");
    const blade = blades[0] ?? 0;
    const cut = guideOf(escaping({ x: blade + 900, z: runMiddle }));
    expect(["roll", "hop", "run"]).toContain(cut?.cue);
    const clear = guideOf(escaping({ x: exitLine + 500, z: runMiddle }));
    expect(clear).toMatchObject({ cue: "run", now: false });
    expect(clear?.x).toBe(exitLine);
  });

  it("cues a dodge when a rock is coming down on the dragon, and slows the world as it does", () => {
    const state = escaping({
      rocks: [{ lands: guideCalm + 20, x: -8_200, z: runMiddle }],
      tick: escapeScene + guideCalm + 10,
    });
    expect(guideOf(state)).toMatchObject({ cue: "dodge", now: true });
    expect(guidedSlow(state)).toBe(true);
    const next = stepTick(stepTick(state));
    expect(next.world - state.world).toBe(1);
    // Hurt is kept off by the guide only in time, never in harm.
    expect(next.health).toBe(full);
  });
});
