import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { heroSpot, spotHero } from "../src/spot.ts";
import { dragons } from "../src/view/dragons/catalog.ts";
import {
  createHelper,
  helperFor,
  helperPath,
  helperSeconds,
} from "../src/view/fx/helper.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { createHero } from "../src/view/hero.ts";
import {
  aimMoment,
  backSeconds,
  momentAim,
  momentShot,
} from "../src/view/moments.ts";
import { buildRelics } from "../src/view/world/relics.ts";

// The relics and moments in three dimensions: the camera's films for each moment and the ending, the dragon the flute calls, the relics
// where they lie, and where the dragon is on the screen.

const start: PlayState = { ...startRun(2), tick: 300 };
const hero = new Vector3(0, 0, -20);

describe("the moments' films", () => {
  it("place the camera through each moment, then ease back to play", () => {
    for (const moment of [1, 2, 3, 4]) {
      const at = momentAim({ ...start, moment, momentAt: 290 }, 0, hero);
      expect(at?.blend).toBeGreaterThan(0);
      expect(Number.isFinite(at?.eye.x)).toBe(true);
    }
    for (const s of [0.5, 1.5, 3]) momentShot(1, s, hero);
    const back = momentAim({ ...start, moment: 1, momentAt: 190 }, 0, hero);
    expect(back?.blend).toBeGreaterThan(0);
    expect(back?.blend).toBeLessThan(1);
    // Filmed close to the dragon, the call cuts straight back.
    expect(momentAim({ ...start, moment: 4, momentAt: 240 }, 0, hero)).toBe(
      null,
    );
    const escaping: PlayState = {
      ...start,
      front: -9_000,
      moment: 4,
      momentAt: 290,
      phase: "escape",
    };
    expect(momentAim(escaping, 0, hero)?.eye.x).toBeLessThanOrEqual(-9.8);
    const gone = 300 - Math.ceil((3.5 + backSeconds) * 30) - 2;
    expect(momentAim({ ...start, moment: 1, momentAt: gone }, 0, hero)).toBe(
      null,
    );
    expect(momentAim(start, 0, hero)).toBe(null);
  });

  it("turn round the incubator while the eggs hatch, and keep turning behind the card", () => {
    const hatching: PlayState = { ...start, hatchAt: 240, phase: "hatching" };
    expect(momentAim(hatching, 0, hero)?.blend).toBe(1);
    const over = { ...hatching, cause: "hatched" as const, ended: true };
    expect(momentAim(over, 0, hero)).not.toBe(null);
  });

  it("move a camera only while a moment plays", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(9, 9, 9);
    expect(aimMoment(camera, start, 0, hero)).toBe(false);
    expect(camera.position.x).toBe(9);
    const playing = { ...start, moment: 3, momentAt: 280 };
    expect(aimMoment(camera, playing, 0, hero)).toBe(true);
    expect(camera.position.x).not.toBe(9);
  });
});

describe("the dragon the flute calls", () => {
  it("is a strong flier, never the one being played, a new one each call", () => {
    const first = helperFor(1, "tiger");
    expect(first).not.toBe("tiger");
    expect(helperFor(2, "tiger")).not.toBe(first);
    const flight = (id: string): number =>
      dragons.find((dragon) => dragon.id === id)?.flight ?? 0;
    expect(flight(first)).toBe(Math.max(...dragons.map((d) => d.flight)));
  });

  it("swoops down, breathes a ring of fire, circles and climbs away", () => {
    const at = new Vector3();
    expect(helperPath(0.2, hero, 0, at)).toBe(false);
    expect(at.y).toBeGreaterThan(3);
    expect(helperPath(1.2, hero, 0, at)).toBe(true);
    expect(at.distanceTo(new Vector3(hero.x, at.y, hero.z))).toBeCloseTo(2.2);
    expect(helperPath(3, hero, 0, at)).toBe(false);
    expect(helperPath(helperSeconds - 0.1, hero, 0, at)).toBe(false);
    expect(at.y).toBeGreaterThan(5);
  });

  it("holds a shield round the dragon while it stays", () => {
    const helper = createHelper(0);
    const dragon = createHero(0);
    const fire = createParticles(40);
    const called: PlayState = {
      ...start,
      calls: 1,
      helper: 150,
      relics: 0b1111,
    };
    helper.update(start, 0, 0.016, dragon, fire);
    for (let k = 1; k < 20; k += 1)
      helper.update(called, k * 0.05, 0.05, dragon, fire);
    const shield = helper.group.children[0];
    expect(shield?.visible).toBe(true);
    for (let k = 0; k < 40; k += 1)
      helper.update({ ...called, helper: 0 }, 2 + k * 0.05, 0.05, dragon, fire);
    expect(shield?.visible).toBe(false);
    helper.update({ ...called, calls: 0 }, 5, 0.05, dragon, fire);
  });
});

describe("the relics where they lie", () => {
  it("float until picked up, then spring up and vanish, and come back for a new run", () => {
    const relics = buildRelics();
    expect(relics.group.children).toHaveLength(13);
    relics.update(start, 0);
    const first = relics.group.children[0];
    const y = first?.position.y ?? 0;
    relics.update({ ...start, relics: 1, tick: 301 }, 0.1);
    relics.update({ ...start, relics: 1, tick: 302 }, 0.4);
    expect(first?.position.y).toBeGreaterThan(y);
    relics.update({ ...start, relics: 1, tick: 303 }, 1.2);
    expect(first?.visible).toBe(false);
    relics.update({ ...start, relics: 1, tick: 10 }, 1.3);
    expect(first?.visible).toBe(false);
    relics.update({ ...start, tick: 11 }, 1.4);
    expect(first?.visible).toBe(true);
  });
});

describe("where the dragon is on the screen", () => {
  it("is found from the camera, and kept when the dragon is behind it", () => {
    const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 100);
    camera.position.set(0, 1, 3);
    camera.lookAt(0, 0.5, 0);
    spotHero(camera, new Vector3(0, 0, 0));
    expect(heroSpot().x).toBeCloseTo(0.5);
    spotHero(camera, new Vector3(0, 0, 10));
    expect(heroSpot().x).toBeCloseTo(0.5);
  });
});
