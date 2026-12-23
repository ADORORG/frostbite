// @vitest-environment jsdom
import { PerspectiveCamera, Vector3 } from "three";
import { beforeEach, describe, expect, it } from "vitest";

import { createGrown, grownOf } from "../src/page/grown.ts";
import { hopsPerLevel, rollsPerAirHop } from "../src/rules/constants.ts";
import { dragonRules } from "../src/rules/index.ts";
import {
  momentOf,
  momentTicks,
  powerMoment,
  surgeWords,
} from "../src/rules/moments.ts";
import { startRun } from "../src/rules/state.ts";
import { grownSkill, mayFeel, sight, speed } from "../src/rules/strength.ts";
import { advanceTo } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";
import { grownWords } from "../src/script/grown.ts";
import {
  surge,
  surgeBeats,
  surged,
  surgeLift,
} from "../src/view/beast/surge.ts";
import { neutral } from "../src/view/beast/stance.ts";
import { surgeAt, surgeHeld, surgeSeconds } from "../src/view/fx/surge.ts";
import { createSurgeShot } from "../src/view/surge-shot.ts";
import { byId, loadPage } from "./support/dom.ts";

// A skill growing: the moment it takes, once for each step, when it has the time; what is written over it; how the dragon moves, and how it
// is filmed.
const start: PlayState = { ...startRun(4), tick: 200, world: 200 };
const grown = (more: Partial<PlayState>): PlayState =>
  advanceTo({ ...start, ...more }, start.tick + 1);

describe("a skill growing", () => {
  it("stops the world for each step once, and only when there is time for it", () => {
    const winged = grown({ hops: hopsPerLevel });
    expect(momentOf(winged)).toBe("power");
    expect(winged.grew).toBe(0);
    const after = advanceTo(
      winged,
      winged.tick + (momentTicks[powerMoment] ?? 0) + 2,
    );
    expect(momentOf(after)).toBe("none");
    // The world stood still for it.
    expect(after.world - winged.world).toBeLessThan(30);
    expect(grownSkill(after)).toBe(-1);
    expect(grown({ rolls: rollsPerAirHop }).grew).toBe(speed);
    expect(grown({ visions: 2 }).grew).toBe(sight);
    for (const busy of [
      { airborne: 9 },
      { breathing: true, fire: 900 },
      { phase: "escape" as const },
    ])
      expect(momentOf(grown({ hops: hopsPerLevel, ...busy }))).not.toBe(
        "power",
      );
    expect(mayFeel({ ...start, phase: "chase" })).toBe(false);
  });

  it("keeps its words up for six seconds, and is not hurried", () => {
    expect((momentTicks[powerMoment] ?? 0) - surgeWords).toBe(180);
    const winged = advanceTo(grown({ hops: hopsPerLevel }), start.tick + 100);
    const cut = dragonRules.step(winged, {
      data: { tick: winged.tick },
      type: "act",
    });
    expect(cut.ok ? momentOf(cut.state) : "power").toBe("power");
  });
});

describe("what is written over it", () => {
  beforeEach(loadPage);
  const feeling = (grew: number, since: number): PlayState => ({
    ...start,
    felt: [1, 1, 1],
    grew,
    hops: hopsPerLevel,
    moment: powerMoment,
    momentAt: start.tick - since,
    rolls: rollsPerAirHop,
    visions: 2,
  });

  it("names the skill and what it can do now, a mark for each step, once it breaks loose", () => {
    const show = createGrown();
    show(feeling(0, 10));
    expect(byId("grown").hidden).toBe(true);
    const names = [0, speed, sight].map((grew) => {
      show(feeling(grew, 70 + grew));
      expect(byId("grown").hidden).toBe(false);
      expect(byId("grown-marks").querySelectorAll(".new")).toHaveLength(1);
      expect(byId("grown-now").textContent).toMatch(/\d/u);
      return byId("grown-name").textContent;
    });
    expect(names).toEqual([
      grownWords.wings.name,
      grownWords.speed.name,
      grownWords.sight.name,
    ]);
    show(start);
    expect(byId("grown").hidden).toBe(true);
    expect(grownOf(start)).toBeNull();
  });

  it("is seen as well as read: it gathers, is lifted off the floor, comes down and stands", () => {
    const state = feeling(0, 0);
    expect(surgeAt(start)).toBeNull();
    expect(surgeAt(state)).toBeCloseTo(0, 5);
    // It is all seen in the time there is, with a moment over.
    const all = (momentTicks[powerMoment] ?? 0) / 30;
    expect(all - surgeSeconds).toBeGreaterThan(0.5);
    const held = { ...state, tick: state.tick + surgeSeconds * 30 + 15 };
    expect(surgeAt(held)).toBeNull();
    expect(surgeHeld(held)).toEqual({ held: 0.5, t: 1 });
    expect(surgeHeld(start)).toBeNull();
    expect(surgeLift(0)).toBe(0);
    const high = (surgeBeats.burst + surgeBeats.slam) / 2;
    expect(surgeLift(high)).toBeGreaterThan(0.5);
    expect(surgeLift(surgeBeats.stand)).toBeCloseTo(0, 1);
    const plain = neutral();
    surged(plain, null, 0);
    expect(plain).toEqual(neutral());
    surged(plain, high, 0);
    expect(plain).not.toEqual(neutral());
    for (let t = 0; t <= 1; t += 0.02) {
      const { paws, ...rest } = surge(t, t);
      for (const value of [
        ...Object.values(rest),
        ...paws.flatMap((paw) => Object.values(paw)),
      ])
        expect(Number.isFinite(value)).toBe(true);
    }
  });

  it("is filmed from before it, at the floor, and never from under it", () => {
    const shot = createSurgeShot();
    const camera = new PerspectiveCamera();
    const hero = new Vector3(start.x / 1000, 0, start.z / 1000);
    expect(shot.film(camera, start, 0, hero, 0.4, [])).toBe(false);
    for (let since = 0; since < 150; since += 3) {
      expect(shot.film(camera, feeling(1, since), 0, hero, 0.4, [])).toBe(true);
      expect(camera.position.y).toBeGreaterThan(0.1);
      expect(camera.position.distanceTo(hero)).toBeLessThan(4);
    }
  });
});
