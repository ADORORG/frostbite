import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { makeBunch } from "../src/rules/bananas.ts";
import { crossingBraziers } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { createBananaBunch } from "../src/view/fx/bananas.ts";
import { createCharge } from "../src/view/fx/charge.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { createHero } from "../src/view/hero.ts";
import { aimMoment, momentAim, momentShot } from "../src/view/moments.ts";
import { buildSatchel, rainSeconds } from "../src/view/world/satchel.ts";
import { eye, look, ringShot, sealShot } from "../src/view/core-shots.ts";
import {
  askew,
  beatAt,
  coreAt,
  heave,
  ringBeats,
  sealBeats,
  sinking,
} from "../src/view/core/clock.ts";
import { buildSeal } from "../src/view/core/seal.ts";
import { createKit } from "../src/view/world/kit.ts";
import { ringMoment } from "../src/rules/moments.ts";

// The shrine's relic core, the banana bunch, the satchel and the charged blast as the view draws them.

const start: PlayState = {
  ...startRun(8),
  lit: crossingBraziers,
  read: 0b111,
  tick: 400,
  world: 400,
};
const sealing = (s: number): PlayState => ({
  ...start,
  eggs: 0b011,
  moment: 5,
  momentAt: 400 - Math.round(s * 30),
  played: 0b100000,
});
const fire = createParticles(64, () => 0.5);
const dust = createParticles(64, () => 0.5);

describe("the relic core on the gate", () => {
  const kit = createKit();

  it("turns its outer ring true for the first egg and its middle for the second, each in its own scene", () => {
    const none = coreAt(start);
    expect(none.angles.every((angle) => angle !== 0)).toBe(true);
    const played = (rings: number): PlayState => ({
      ...start,
      played: rings << ringMoment,
    });
    expect(coreAt(played(0b01)).angles[0]).toBe(0);
    expect(coreAt(played(0b01)).angles[1]).toBe(askew[1]);
    expect(coreAt(played(0b11)).angles.slice(0, 2)).toEqual([0, 0]);
    expect(coreAt(played(0b11)).angles[2]).toBe(askew[2]);
    const turning = (seconds: number) =>
      coreAt({
        ...start,
        moment: ringMoment,
        momentAt: 400 - Math.round(seconds * 30),
      });
    expect(turning(0.2).turning).toBe(0);
    expect(Math.abs(turning(1.5).angles[0])).toBeLessThan(askew[0]);
    expect(turning(1.5).grinding).toBeGreaterThan(0);
    expect(turning(ringBeats.lit).angles[0]).toBeCloseTo(0, 2);
    expect(turning(ringBeats.lit).reach).toBeGreaterThan(turning(0.2).reach);
  });

  it("grinds round in three heaves that never go back", () => {
    expect([heave(-1), heave(0), heave(1), heave(2)]).toEqual([0, 0, 1, 1]);
    for (let u = 0; u < 1; u += 0.02)
      expect(heave(u + 0.02)).toBeGreaterThanOrEqual(heave(u) - 1e-9);
  });

  it("plays its last scene: the centre goes home, the power reaches the heart, it bursts open, and the fire runs back out", () => {
    const at = (s: number) => coreAt(sealing(s));
    expect(at(0.3).angles[2]).not.toBe(0);
    expect(at(sealBeats.turn + 0.1).angles[2]).toBeCloseTo(0, 3);
    expect(at(sealBeats.glow - 0.1).open).toBe(0);
    expect(at(sealBeats.glow + 0.4).open).toBe(1);
    expect(at(sealBeats.flash - 0.1).blaze).toBe(2);
    expect(at(sealBeats.trace).blaze).toBeLessThan(0);
    expect(sinking(at(1))).toBe(false);
    expect(beatAt(0.05)).not.toBe(beatAt(0.5));
  });

  it("is built and moved through all of it", () => {
    const seal = buildSeal(kit);
    expect(seal.rings).toHaveLength(3);
    for (const s of [0.3, 1.4, 1.9, 2.4, 2.7, 3.4, 4.5, 6.5])
      seal.update(sealing(s), s, 0.05, fire, dust);
    expect(seal.rings[2]?.rotation.z).toBeCloseTo(0, 3);
    seal.update({ ...start, tick: 10 }, 9, 0.05, fire, dust);
  });

  it("is filmed close for each ring, from in front of the gate", () => {
    for (const s of [0, 1, 2.6, 4]) {
      ringShot(0, s);
      expect(eye.distanceTo(look)).toBeLessThan(7);
      ringShot(1, s);
      sealShot(s);
      expect(eye.z).toBeGreaterThan(look.z - 0.01);
    }
  });
});

describe("the seal's film", () => {
  it("is close on the seal, then wide as the gate sinks, and eases back after", () => {
    const hero = new Vector3(2, 0, -21);
    for (const s of [0.5, 1.5, 3, 4.5]) momentShot(5, s, hero);
    expect(momentAim(sealing(2), 0, hero)?.blend).toBe(1);
    const after = momentAim(sealing(7.1), 0, hero);
    expect(after?.blend).toBeGreaterThan(0);
    expect(after?.blend).toBeLessThan(1);
    const camera = new PerspectiveCamera();
    expect(aimMoment(camera, sealing(1), 0, hero)).toBe(true);
  });
});

describe("the banana bunch drawn", () => {
  it("waits, runs, is flung up scorched and puffs away, and is gone for a new run", () => {
    const bunch = createBananaBunch();
    const hero = createHero(0);
    const bunched: PlayState = { ...start, bananas: makeBunch(200), tick: 300 };
    bunch.update(start, 0, 0.016, hero, fire, dust);
    bunch.update(bunched, 0.1, 0.05, hero, fire, dust);
    const running = {
      ...bunched,
      bananas: bunched.bananas.map((banana) => ({
        ...banana,
        out: 0,
        x: banana.x + 500,
      })),
      tick: 400,
    };
    bunch.update(running, 0.2, 0.05, hero, fire, dust);
    const blasted = {
      ...running,
      bananas: running.bananas.map((banana, index) => ({
        ...banana,
        fled: index % 2 === 0,
        gone: 400,
      })),
      tick: 401,
    };
    for (let k = 0; k < 20; k += 1)
      bunch.update(blasted, 0.3 + k * 0.05, 0.05, hero, fire, dust);
    bunch.update(start, 2, 0.05, hero, fire, dust);
    expect(bunch.group.children).toHaveLength(5);
  });
});

describe("the satchel drawn", () => {
  it("glows where it lies, and springs away once picked up", () => {
    const satchel = buildSatchel();
    satchel.update(start, 0);
    expect(satchel.group.visible).toBe(true);
    satchel.update({ ...start, satchel: true, tick: 401 }, 0.1);
    // Its coins rain a good while before it is gone.
    satchel.update({ ...start, satchel: true, tick: 402 }, 1);
    expect(satchel.group.visible).toBe(true);
    satchel.update({ ...start, satchel: true, tick: 403 }, 1 + rainSeconds);
    expect(satchel.group.visible).toBe(false);
    satchel.update({ ...start, tick: 1 }, 9);
    expect(satchel.group.visible).toBe(true);
  });
});

describe("the charged blast gathering", () => {
  it("draws in and trembles as it charges, flashes full, and sends a shock ring out where the bolt bursts", () => {
    const charge = createCharge();
    const mouth = new Vector3(0, 1, 0);
    expect(charge.update(start, mouth, 0, 0.016, fire, dust)).toBe(0);
    const half = charge.update(
      { ...start, charge: 20, charging: true },
      mouth,
      0.1,
      0.016,
      fire,
      dust,
    );
    expect(half).toBeGreaterThan(0.005);
    const full = charge.update(
      { ...start, charge: 45, charging: true },
      mouth,
      0.2,
      0.016,
      fire,
      dust,
    );
    expect(full).toBeGreaterThan(half);
    const bolt = { lands: 410, reach: 3_000, x: 1_000, z: 0 };
    charge.update({ ...start, bolt }, mouth, 0.3, 0.016, fire, dust);
    charge.update(start, mouth, 0.4, 0.016, fire, dust);
    const shock = charge.group.children[1];
    expect(shock?.visible).toBe(true);
    charge.update(start, mouth, 2, 0.016, fire, dust);
    expect(shock?.visible).toBe(false);
  });
});
