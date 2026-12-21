import { PerspectiveCamera, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { createRunner, shutLids } from "../src/view/cast/runner.ts";
import { dragons } from "../src/view/dragons/catalog.ts";
import { loadDragon } from "../src/view/dragons/load.ts";
import { createGlows } from "../src/view/fx/glow.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import type { Lamp } from "../src/view/lights.ts";
import { createLobby, throughAt } from "../src/view/lobby/lobby.ts";
import {
  type CastModel,
  castFor,
  createOpening,
  titleAt,
} from "../src/view/opening/opening.ts";
import {
  lastThrough,
  leapSeconds,
  placeAt,
  planCast,
} from "../src/view/opening/plan.ts";
import { portalZ } from "../src/view/opening/set.ts";

// The cast: every Pocket Dragon waking in the burning forest and racing for the portal, the fastest first and the flyers in the air, all
// through before the title; and the carousel's ring of them, turning to the one chosen, which leaps into the portal's light.
let models: CastModel[] = [];
beforeAll(async () => {
  models = await Promise.all(
    dragons.map(async (dragon) => ({
      dragon,
      model: await loadDragon(dragon.id),
    })),
  );
}, 60_000);

describe("the opening's plan", () => {
  it("wakes every dragon, races it to the portal at its own speed and has them all through before the title", () => {
    const plans = planCast(dragons);
    expect(planCast(dragons)).toEqual(plans);
    expect(lastThrough(plans)).toBeLessThan(titleAt);
    const lightning = plans.find((plan) => plan.dragon.id === "lightning");
    const panda = plans.find((plan) => plan.dragon.id === "panda");
    expect(lightning?.pace).toBeGreaterThan(panda?.pace ?? 99);
    expect(castFor(0)).toHaveLength(8);
    expect(castFor(2)).toHaveLength(dragons.length);
    for (const plan of plans) {
      const asleep = placeAt(plan, 0);
      expect(asleep.over.asleep).toBe(1);
      const waking = placeAt(plan, plan.wake + 0.1);
      expect(waking.over.clip).toBe(plan.wakeClip);
      const running = placeAt(plan, plan.runAt + 1.6);
      expect(running.at.z).toBeGreaterThan(plan.start.z);
      expect(running.shown).toBe(true);
      if (plan.flyer) expect(running.at.y).toBeGreaterThan(0.3);
      const leaping = placeAt(plan, plan.leapAt + leapSeconds * 0.9);
      expect(leaping.scale).toBeLessThan(1);
      expect(leaping.flare).toBeGreaterThan(0);
      const gone = placeAt(plan, plan.leapAt + leapSeconds + 0.2);
      expect(gone.shown).toBe(false);
      expect(gone.at.z).toBeCloseTo(portalZ + 0.3, 5);
    }
    const hopper = plans.find((plan) => !plan.flyer);
    if (hopper !== undefined)
      expect(placeAt(hopper, hopper.hopAt + 0.25).over.hop).toBeCloseTo(0.5, 5);
  });
});

describe("the cast on the stage", () => {
  it("runs, hops, flies and sleeps as it is told", () => {
    const entry = models[0];
    if (entry === undefined) throw new Error("no models");
    const runner = createRunner(entry.model, entry.dragon.id, 0, 1.5, "night");
    expect(runner.rig.outfit?.id).toBe("night");
    const at = new Vector3();
    for (let k = 0; k < 30; k += 1) {
      at.z += 0.1;
      runner.step(
        at,
        0.02 * k,
        1 / 30,
        k / 30,
        k % 10 === 0 ? { hop: 0.5 } : { fly: 0.5 },
      );
    }
    expect(runner.speed()).toBeGreaterThan(1);
    runner.step(at, 0, 1 / 30, 2, { asleep: 1, clip: "Pose_Sit" });
    shutLids(runner.rig, 0);
    runner.dispose();
  });

  it("plays the opening from the clearing to the portal, flames and all", () => {
    const opening = createOpening(models.slice(0, 6), 0);
    const camera = new PerspectiveCamera();
    const glows = createGlows(900);
    const fire = createParticles(200);
    const dust = createParticles(100);
    const lamps: Lamp[] = [];
    for (let t = 0; t <= 9.6; t += 0.4) {
      lamps.length = 0;
      const shown = opening.frame(t, 0.4, camera, glows, fire, dust, lamps);
      expect(shown.glows).toBeGreaterThan(50);
      expect([46, 50, 56]).toContain(shown.lens);
      expect(lamps.length).toBeGreaterThan(2);
    }
    expect(opening.focus.x).toBeGreaterThan(300);
    opening.dispose();
  });

  it("turns the carousel to the choice, dresses it, and sends it into the portal's light", () => {
    const lobby = createLobby(models, 0);
    const camera = new PerspectiveCamera();
    const glows = createGlows(200);
    const lamps: Lamp[] = [];
    const choice = { dragon: "speed", outfit: "explorer" } as const;
    let light = 0;
    const frames: [number, number | null][] = [
      [0, null],
      [0.1, null],
      [40, null],
      [40.2, 0],
      [40.8, 0.6],
      [41.4, 1.2],
      [41.8, throughAt],
    ];
    for (const [t, chosen] of frames) {
      lamps.length = 0;
      const shown = lobby.frame(t, 0.1, camera, choice, chosen, glows, lamps);
      expect(shown.glows).toBeGreaterThan(20);
      expect(shown.lens).toBe(42);
      light = shown.light;
    }
    expect(light).toBe(1);
    lobby.frame(
      42,
      0.1,
      camera,
      { dragon: "tiger", outfit: "bare" },
      null,
      glows,
      lamps,
    );
    expect(lobby.focus.x).toBeGreaterThan(700);
    lobby.dispose();
  });
});
