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
import { buildSatchel } from "../src/view/world/satchel.ts";
import { buildSeal, sealBeats } from "../src/view/world/seal.ts";
import { paintSeal, sealLines, traced } from "../src/view/world/seal-art.ts";

// The shrine's seal, the banana bunch, the satchel and the charged blast as the view draws them.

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

describe("the seal's picture", () => {
  it("is a drawing in strokes, traced end to end, painted as stone and light", () => {
    expect(sealLines.length).toBeGreaterThan(20);
    const { along, points } = traced();
    expect(along).toHaveLength(points.length);
    expect(along.at(-1)).toBeCloseTo(1);
    const { glow, map } = paintSeal(48);
    expect(map.image.width).toBe(48);
    expect(glow.image.data?.some((value: number) => value > 200)).toBe(true);
  });
});

describe("the seal on the gate", () => {
  const angles = (state: PlayState, seconds = 30): number[] => {
    const seal = buildSeal();
    seal.update({ ...state, tick: 1 }, 0, 0.016, fire);
    for (let k = 1; k < seconds * 10; k += 1)
      seal.update({ ...state, tick: 1 + k }, k / 10, 0.1, fire);
    return seal.group.children.map((ring) => ring.rotation.z);
  };

  it("turns its outer ring true for the first egg and its middle for the second", () => {
    const none = angles(start);
    expect(none.every((angle) => angle !== 0)).toBe(true);
    const one = angles({ ...start, eggs: 0b001 });
    expect(one[0]).toBe(0);
    expect(one[1]).not.toBe(0);
    const two = angles({ ...start, eggs: 0b011 });
    expect(two.slice(0, 2)).toEqual([0, 0]);
    expect(two[2]).not.toBe(0);
  });

  it("plays its moment: the centre turns true, it glows, flashes and spins, burns, and flames run along the gate as it sinks", () => {
    const seal = buildSeal();
    for (const s of [0.3, 1.4, 1.9, 2.5, 3.2, 4.1, 4.4, 6.5]) {
      seal.update(sealing(s), s, 0.05, fire);
      if (s === 1.9) expect(seal.group.rotation.z).toBeGreaterThan(0);
    }
    expect(seal.group.children[2]?.rotation.z).toBe(0);
    seal.update({ ...start, tick: 10 }, 9, 0.05, fire);
    expect(sealBeats.trace).toBeGreaterThan(sealBeats.flash);
  });
});

describe("the seal's film", () => {
  it("is close on the seal, then wide as the gate sinks, and eases back after", () => {
    const hero = new Vector3(2, 0, -21);
    for (const s of [0.5, 1.5, 3, 4.5]) momentShot(5, s, hero);
    expect(momentAim(sealing(2), 0, hero)?.blend).toBe(1);
    const after = momentAim(sealing(6), 0, hero);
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
    satchel.update({ ...start, satchel: true, tick: 402 }, 1);
    expect(satchel.group.visible).toBe(false);
    satchel.update({ ...start, tick: 1 }, 1.1);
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
