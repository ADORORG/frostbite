import {
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Vector3,
} from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { closeLids } from "../src/view/beast/life.ts";
import { createRunner } from "../src/view/cast/runner.ts";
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
  openingSeconds,
  titleAt,
} from "../src/view/opening/opening.ts";
import { type Burnt, loadBurnt } from "../src/view/opening/burnt.ts";
import { boulders, topples } from "../src/view/opening/hazards.ts";
import { createPainter } from "../src/view/opening/painter.ts";
import {
  castOf,
  leapSeconds,
  placeAt,
  vinesBurstAt,
} from "../src/view/opening/plan.ts";
import { portalZ } from "../src/view/opening/set.ts";
import {
  lastShotEnds,
  pictureAt,
  shotAt,
  shotStarts,
} from "../src/view/opening/story.ts";
import { buildWreck } from "../src/view/opening/wreck.ts";

// The cast: every Pocket Dragon waking in the burning forest and racing for the portal, the fastest first and the flyers in the air, all
// through before the title; and the carousel's ring of them, turning to the one chosen, which leaps into the portal's light.
let models: CastModel[] = [];
let burnt: Burnt;
beforeAll(async () => {
  burnt = await loadBurnt();
  models = await Promise.all(
    dragons.map(async (dragon) => ({
      dragon,
      model: await loadDragon(dragon.id),
    })),
  );
}, 60_000);

describe("the opening's plan", () => {
  it("plays five cuts: sleepers thrown awake, a race through the blaze, a blast through vines and rubble, all through the portal, and Blinky", () => {
    expect(shotAt(0)).toBe(1);
    expect(shotAt(shotStarts[1])).toBe(2);
    expect(shotAt(shotStarts[2] + 0.1)).toBe(3);
    expect(shotAt(shotStarts[3])).toBe(4);
    expect(shotAt(lastShotEnds)).toBe(5);
    expect(pictureAt(lastShotEnds)).toBeLessThan(titleAt + 0.5);
    // The sleepers: asleep, then surprised, then leaping away.
    const asleep = placeAt("tiger", 0, false, 0.5);
    expect(asleep.over.asleep).toBe(1);
    expect(placeAt("tiger", 0, false, 1.6).over.clip).toBe("Sit_Surprised");
    expect(
      placeAt("tiger", 0, false, topples[0]?.land ?? 0).over.hop,
    ).toBeGreaterThan(0);
    // Only each cut's four are in it.
    expect(placeAt("lightning", 3, true, 1).shown).toBe(false);
    for (const id of castOf[2])
      expect(placeAt(id, 0, true, 4).shown).toBe(true);
    const blasting = castOf[3].map((id) =>
      placeAt(id, 0, true, vinesBurstAt - 0.05),
    );
    expect(blasting.every((where) => where.breathing)).toBe(true);
    expect(placeAt("lava", 0, true, 6.2).breathing).toBe(false);
    // The last run: every dragon but Blinky goes through, the last before the title.
    for (let slot = 0; slot < dragons.length - 1; slot += 1) {
      const gone = placeAt("tiger", slot, slot % 2 === 0, lastShotEnds - 0.01);
      expect(gone.shown).toBe(false);
      expect(gone.at.z).toBeCloseTo(portalZ + 0.3, 5);
    }
    const leaping = placeAt(
      "tiger",
      0,
      false,
      shotStarts[3] + 0.21 + leapSeconds * 0.9,
    );
    expect(leaping.scale).toBeLessThan(1);
    expect(leaping.flare).toBeGreaterThan(0);
    expect(placeAt("tiger", 0, false, lastShotEnds + 1).shown).toBe(false);
    expect(castFor(0)).toHaveLength(13);
    expect(castFor(2)).toHaveLength(dragons.length);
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
    closeLids(runner.rig, 0);
    runner.dispose();
  });

  it("plays the opening from the clearing to the portal, flames and all", () => {
    const opening = createOpening(models, burnt, 0);
    const camera = new PerspectiveCamera();
    const glows = createGlows(900);
    const fire = createParticles(200);
    const dust = createParticles(100);
    const lamps: Lamp[] = [];
    for (let t = 0; t <= openingSeconds; t += 0.35) {
      lamps.length = 0;
      camera.aspect = t < 7 ? 0.5 : 1.8;
      const shown = opening.frame(t, 0.4, camera, glows, fire, dust, lamps);
      expect(shown.glows).toBeGreaterThan(50);
      expect(shown.lens).toBeGreaterThanOrEqual(25);
      expect(shown.lens).toBeLessThanOrEqual(54);
      expect(lamps.length).toBeGreaterThan(2);
    }
    expect(opening.focus.x).toBeGreaterThan(300);
    opening.dispose();
  });

  // A part drawn at no size at all once turned the whole picture black for two seconds: its shading divides by its size.
  it("never draws a hazard at no size, or nowhere", () => {
    const wreck = buildWreck(burnt);
    const painter = createPainter(createGlows(900), new Vector3());
    const place = new Matrix4();
    const size = new Vector3();
    const at = new Vector3();
    const turn = new Quaternion();
    for (let story = 0; story < 12; story += 0.1) {
      wreck.update(story, story, painter);
      wreck.group.updateMatrixWorld(true);
      wreck.group.traverse((part) => {
        if (!(part instanceof Mesh) || !part.visible) return;
        const many = part instanceof InstancedMesh ? part.count : 1;
        for (let k = 0; k < many; k += 1) {
          if (part instanceof InstancedMesh) part.getMatrixAt(k, place);
          else place.copy(part.matrixWorld);
          place.decompose(at, turn, size);
          expect(Math.min(size.x, size.y, size.z)).toBeGreaterThan(0.01);
          expect(Number.isFinite(at.length())).toBe(true);
        }
      });
    }
    expect(painter.count()).toBeGreaterThan(100);
    expect(boulders.filter((one) => one.burst !== undefined)).toHaveLength(2);
  });

  it("turns the carousel to the choice, dresses it, and sends it into the portal's light", () => {
    const lobby = createLobby(models, burnt, 0);
    const camera = new PerspectiveCamera();
    const glows = createGlows(400);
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
