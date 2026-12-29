import { Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { puddles } from "../src/ground.ts";
import { escapeScene } from "../src/rules/constants.ts";
import { crackedWalls, scrolls } from "../src/rules/secrets.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import {
  aimCutscene,
  pullSeconds,
  sceneSeconds,
  sceneShot,
} from "../src/view/cutscene.ts";
import { loadDragon } from "../src/view/dragons/load.ts";
import { createExtras } from "../src/view/extras.ts";
import { createButterfly } from "../src/view/fx/butterfly.ts";
import { createGlows } from "../src/view/fx/glow.ts";
import { buildGround } from "../src/view/fx/ground.ts";
import { drawGuide } from "../src/view/fx/guide.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { createHero } from "../src/view/hero.ts";
import { buildDepths } from "../src/view/world/depths.ts";
import { dressDepths, loadProps } from "../src/view/world/dress.ts";
import { buildSecrets } from "../src/view/world/secrets.ts";
import { qualities, softwareQuality } from "../src/view/stage.ts";

// The Depths answering the dragon: cracked walls that burst into rubble, scrolls that float and vanish, puddles that splash and pebbles
// that are kicked, the guide's chevrons, the butterfly, and the escape's opening scene.
beforeAll(async () => {
  await loadDragon("tiger");
});

const stone = new MeshStandardMaterial();
const pools = () => ({
  dust: createParticles(200, () => 0.5),
  fire: createParticles(200, () => 0.5),
});

describe("the secrets drawn", () => {
  it("stand as walls, throw their blocks into the nook when broken, and lie as rubble after", () => {
    const secrets = buildSecrets(stone);
    const { dust, fire } = pools();
    const start = startRun(1);
    expect(secrets.update(start, 0, 1 / 30, fire, dust)).toBe(0);
    const shake = secrets.update(
      { ...start, broken: 0b001, tick: 5 },
      0.1,
      1 / 30,
      fire,
      dust,
    );
    expect(shake).toBeGreaterThan(0.05);
    let last = shake;
    for (let i = 0; i < 120; i += 1)
      last = secrets.update(
        { ...start, broken: 0b001, tick: 6 + i },
        0.2 + i / 30,
        1 / 30,
        fire,
        dust,
      );
    expect(last).toBeLessThan(0.01);
    // A fresh run stands the wall up again; a view that first sees a wall already down shows it as rubble with no burst.
    expect(secrets.update(start, 5, 1 / 30, fire, dust)).toBeLessThan(0.01);
    const late = buildSecrets(stone);
    expect(
      late.update({ ...start, broken: 0b111 }, 0, 1 / 30, fire, dust),
    ).toBe(0);
    expect(crackedWalls).toHaveLength(3);
  });

  it("floats the scrolls and shrinks one away when it is picked up", () => {
    const secrets = buildSecrets(stone);
    const { dust, fire } = pools();
    const start = startRun(1);
    secrets.update(start, 0, 1 / 30, fire, dust);
    const rolls = secrets.group.children.slice(-scrolls.length);
    const taken = { ...start, scrolls: 0b1, tick: 3 };
    secrets.update(taken, 0.1, 1 / 30, fire, dust);
    secrets.update(taken, 0.3, 1 / 30, fire, dust);
    expect(rolls[0]?.scale.x).toBeLessThan(1);
    secrets.update(taken, 1, 1 / 30, fire, dust);
    expect(rolls[0]?.visible).toBe(false);
    expect(rolls[1]?.visible).toBe(true);
  });
});

describe("the ground underfoot", () => {
  it("splashes in a puddle and kicks pebbles on stone and gravel", () => {
    const ground = buildGround(stone);
    const { dust } = pools();
    const puddle = puddles[0] ?? { x: 0, z: 0 };
    const before: PlayState = {
      ...startRun(1),
      tick: 8,
      x: puddle.x,
      z: puddle.z + 100,
    };
    const after: PlayState = { ...before, tick: 9, z: puddle.z };
    ground.update(after, before, 0, 1 / 30, dust);
    const rings = ground.group.children.filter(
      (part) => part.visible && part.type === "Mesh",
    );
    expect(rings.length).toBeGreaterThan(puddles.length);
    // Down the Fire Run's gravel, a pebble or two flies.
    let walk: PlayState = {
      ...startRun(1),
      phase: "escape",
      running: true,
      tick: 0,
      x: -20_000,
      z: -40_000,
    };
    for (let i = 0; i < 60; i += 1) {
      const next = { ...walk, tick: walk.tick + 1, x: walk.x - 180 };
      ground.update(next, walk, i / 30, 1 / 30, dust);
      walk = next;
    }
    for (let i = 0; i < 200; i += 1)
      ground.update(walk, walk, 2 + i / 30, 1 / 30, dust);
  });
});

describe("the guide, the butterfly and the escape's opening scene", () => {
  it("lights a ring where to go in the escape and nothing outside it", () => {
    const glows = createGlows(64);
    expect(drawGuide(startRun(1), 0, glows)).toBe(0);
    const escaping: PlayState = {
      ...startRun(1),
      eggs: 0b111,
      escapeAt: 0,
      phase: "escape",
      tick: escapeScene + 200,
      x: -16_200,
      z: -40_000,
    };
    expect(drawGuide(escaping, 0, glows)).toBeGreaterThan(10);
  });

  it("flutters the butterfly round the dragon's head, and hides it after", () => {
    const butterfly = createButterfly();
    butterfly.update(0.3, new Vector3(1, 0, 2), 0.5, 1);
    expect(butterfly.group.visible).toBe(true);
    expect(butterfly.group.position.y).toBeGreaterThan(0.5);
    butterfly.update(null, new Vector3(), 0, 2);
    expect(butterfly.group.visible).toBe(false);
  });

  it("takes the camera through four cuts, ends on the way out, then pulls back to the dragon", () => {
    const camera = new PerspectiveCamera();
    const hero = new Vector3(0, 0, -41.5);
    const state: PlayState = {
      ...startRun(1),
      eggs: 0b111,
      escapeAt: 100,
      phase: "escape",
      tick: 100,
    };
    const spots: number[] = [];
    for (const s of [0.5, 1.8, 3, 4.6]) {
      camera.position.set(0, 1, -40);
      aimCutscene(
        camera,
        { ...state, tick: 100 + Math.round(s * 30) },
        0,
        hero,
      );
      spots.push(camera.position.x);
    }
    expect(spots.at(-1)).toBeLessThan(-30);
    expect(sceneShot(-1, hero)).toBe(false);
    camera.position.set(0, 1, -40);
    aimCutscene(
      camera,
      {
        ...state,
        tick: 100 + Math.round((sceneSeconds + pullSeconds * 0.5) * 30),
      },
      0,
      hero,
    );
    expect(camera.position.x).toBeLessThan(-1);
    camera.position.set(0, 1, -40);
    aimCutscene(
      camera,
      {
        ...state,
        tick: 100 + Math.round((sceneSeconds + pullSeconds + 1) * 30),
      },
      0,
      hero,
    );
    expect(camera.position.x).toBe(0);
    aimCutscene(camera, startRun(1), 0, hero);
    expect(camera.position.x).toBe(0);
  });

  it("moves them all on together and jolts the camera at a hit", () => {
    const extras = createExtras(
      buildDepths(qualities[0] ?? softwareQuality),
      0,
    );
    const hero = createHero(1);
    const { dust, fire } = pools();
    const start = startRun(1);
    extras.update(start, start, 0, 1 / 30, hero, fire, dust);
    const hit = extras.update(
      { ...start, lastHurt: 3, tick: 3 },
      start,
      0.1,
      1 / 30,
      hero,
      fire,
      dust,
    );
    expect(hit).toBeGreaterThan(0.03);
  });

  it("dresses the Depths in the Blender-made furniture, keeping the shapes' jobs", async () => {
    const depths = buildDepths(qualities[0] ?? softwareQuality);
    const models = await loadProps();
    expect(models.size).toBe(6);
    expect(dressDepths(depths, models)).toBe(17);
    // The portcullis's own bars give way to the model; the coals keep the material the fire animates.
    expect(
      depths.gates.portcullis.children.filter((part) => part.visible),
    ).toHaveLength(1);
    const pit = depths.props.coals[0]?.parent;
    let shared = false;
    pit?.traverse((part) => {
      if (part instanceof Mesh && part.name.includes("Coals"))
        shared = part.material === depths.props.coals[0]?.material;
    });
    expect(shared).toBe(true);
    for (const curtain of depths.greenery.curtains) {
      expect(curtain.count).toBe(0);
      expect(curtain.children).toHaveLength(1);
    }
    expect(Math.abs(depths.props.glyphs[0]?.position.z ?? 0)).toBeCloseTo(
      0.147,
    );
    // Without the models nothing changes.
    expect(
      dressDepths(buildDepths(qualities[0] ?? softwareQuality), new Map()),
    ).toBe(0);
  });
});
