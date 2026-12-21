import { beforeAll, describe, expect, it } from "vitest";

import { blastFull } from "../src/rules/constants.ts";
import { braziers } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { loadDragon } from "../src/view/dragons/load.ts";
import { createGlows } from "../src/view/fx/glow.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { createPowers } from "../src/view/fx/powers.ts";
import { createHero } from "../src/view/hero.ts";

// The powers drawn: the lock ring round what the dragon aims at, the charge at its mouth, the bolt's flight and burst, and the ring where
// a vision leap would land.

beforeAll(async () => {
  await loadDragon("tiger");
});

const brazier = braziers[0] ?? { x: 0, z: 0 };
// Two metres south of the Crossing's first brazier, facing north at it.
const aiming = (more: Partial<PlayState> = {}): PlayState => ({
  ...startRun(1),
  facing: 0,
  phase: "explore",
  x: brazier.x,
  z: brazier.z + 2_000,
  ...more,
});

function scene() {
  const hero = createHero(1);
  const glows = createGlows(400);
  const fire = createParticles(400, () => 0.5);
  const dust = createParticles(200, () => 0.5);
  const powers = createPowers();
  const draw = (state: PlayState, seconds: number) =>
    powers.update(state, 0, seconds, 1 / 30, hero, glows, 0, fire, dust);
  return { draw, fire, powers };
}

describe("the dragon's powers on screen", () => {
  it("rings what it has locked on to, tighter as the charge grows, with the charge glowing at its mouth", () => {
    const { draw, fire } = scene();
    const idle = draw(aiming(), 0);
    expect(idle.glows).toBe(10);
    const charging = draw(aiming({ charge: blastFull, charging: true }), 0.1);
    expect(charging.glows).toBe(11);
    // Sparks spiral in to its mouth.
    expect(fire.update(0.01, createGlows(50), 0)).toBeGreaterThan(0);
  });

  it("throws a fireball from its mouth that bursts, shaking the ground and lighting the hall", () => {
    const { draw, powers } = scene();
    const bolt = { lands: 12, reach: 1_500, x: brazier.x, z: brazier.z };
    const flying = draw(aiming({ bolt, tick: 6 }), 0.2);
    expect(flying.glows).toBeGreaterThan(10);
    const burst = draw(aiming({ bolt: null, tick: 12 }), 0.4);
    expect(burst.shake).toBeGreaterThan(0);
    expect(powers.lamp.power).toBeGreaterThan(0);
    // The flash and the shake die away.
    let last = burst;
    for (let i = 0; i < 90; i += 1)
      last = draw(aiming({ tick: 12 + i }), 0.4 + i / 30);
    expect(last.shake).toBeLessThan(0.01);
    expect(powers.lamp.power).toBeLessThan(0.05);
  });

  it("shows where a leap would land it while dragon vision is on, and nothing when it is off", () => {
    const { draw } = scene();
    // Facing a blank stretch of the Beam Hall, where nothing can be locked on to.
    const open = { facing: 8, x: 0, z: 0 };
    const off = draw(aiming(open), 0);
    const on = draw(aiming({ ...open, vision: 40 }), 0);
    expect(on.glows).toBeGreaterThan(off.glows);
    const ended = draw(aiming({ ...open, ended: true, vision: 40 }), 0);
    expect(ended.glows).toBeLessThanOrEqual(on.glows);
  });
});
