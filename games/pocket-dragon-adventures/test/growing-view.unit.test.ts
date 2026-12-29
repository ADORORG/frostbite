import { type Mesh, MeshStandardMaterial } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { gifts } from "../src/rules/places.ts";
import { flutePieces } from "../src/rules/relics.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { hopsPerLevel, rollsPerAirHop } from "../src/rules/constants.ts";
import { powerMoment } from "../src/rules/moments.ts";
import {
  neutral,
  pawFL,
  pawFR,
  type Stance,
} from "../src/view/beast/stance.ts";
import { pipeBeats, piped, swinging } from "../src/view/beast/piping.ts";
import { surgeBeats } from "../src/view/beast/surge.ts";
import { loadDragon } from "../src/view/dragons/load.ts";
import { dragons } from "../src/view/dragons/catalog.ts";
import { createGlows } from "../src/view/fx/glow.ts";
import {
  createHelper,
  helperFor,
  helperSeconds,
} from "../src/view/fx/helper.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { createSurge, surgeSeconds } from "../src/view/fx/surge.ts";
import { createHero } from "../src/view/hero.ts";
import { buildGifts } from "../src/view/loft/gifts.ts";
import { createKit } from "../src/view/world/kit.ts";
import { createWell } from "../src/view/world/well.ts";

// What happens round the dragon as it grows, calls and is given things: the floor splitting under it, wings of flame, blazing eyes; the
// friend that comes when the flute is played; the flute itself, that needs no paws; and the plasma well.
const settle = async (): Promise<void> => {
  for (let k = 0; k < 6; k += 1)
    await new Promise((done) => setTimeout(done, 0));
};
beforeAll(async () => {
  await Promise.all(dragons.map((dragon) => loadDragon(dragon.id)));
}, 120_000);
const start: PlayState = { ...startRun(4), tick: 200, world: 200 };
const dressedHero = async () => {
  const hero = createHero(0);
  await settle();
  hero.update(start, start, 0, 1 / 30, 0.1, {
    arrive: 1,
    charged: 99,
    live: true,
    toward: 0,
  });
  return hero;
};

describe("a skill growing, seen", () => {
  it("splits the floor, throws up its stones and gives each skill a light of its own", async () => {
    const hero = await dressedHero();
    expect(hero.rig()).not.toBeNull();
    const surge = createSurge(new MeshStandardMaterial());
    const [fire, dust] = [createParticles(400), createParticles(200)];
    const beams = (grew: number, t: number): number => {
      const state: PlayState = {
        ...start,
        felt: [1, 1, 1],
        grew,
        hops: hopsPerLevel,
        moment: powerMoment,
        momentAt: start.tick - Math.round(t * surgeSeconds * 30) - grew,
        rolls: rollsPerAirHop,
        tick: start.tick - grew,
        visions: 2,
      };
      surge.update(state, t * 5, 1 / 30, hero, fire, dust);
      let shown = 0;
      surge.group.traverseVisible((part) => {
        if ((part as Mesh).isMesh) shown += 1;
      });
      return shown;
    };
    const { burst, slam } = surgeBeats;
    for (const grew of [0, 1, 2]) {
      const quiet = beams(grew, 0.01);
      const loud = beams(grew, (burst + slam) / 2);
      expect(surge.group.visible).toBe(true);
      expect(loud, `skill ${String(grew)}`).toBeGreaterThan(quiet);
      beams(grew, slam + 0.01);
      expect(surge.lamp.power).toBeGreaterThan(0);
      beams(grew, 0.98);
      surge.update(start, 9, 1 / 30, hero, fire, dust);
      expect(surge.group.visible).toBe(false);
      expect(surge.lamp.power).toBe(0);
    }
  }, 60_000);
});

describe("the friend the flute calls", () => {
  it("is another dragon, that breathes a ring of fire and goes, or flies off with the little one", async () => {
    const hero = await dressedHero();
    const helper = createHelper(0);
    const fire = createParticles(400);
    const whole = { ...start, relics: flutePieces };
    helper.update(whole, 0, 0.03, hero, fire);
    await settle();
    expect(helperFor(1, "tiger")).not.toBe("tiger");
    const called: PlayState = { ...whole, calls: 1, helper: 150 };
    let seen = false;
    for (let t = 0; t < helperSeconds; t += 0.1) {
      helper.update(called, t, 0.1, hero, fire);
      seen ||= helper.group.children.slice(1).some((one) => one.visible);
    }
    expect(seen).toBe(true);
    for (let t = 0; t < 2; t += 0.1)
      helper.update({ ...called, helper: 0 }, 9 + t, 0.1, hero, fire);
    expect(helper.group.children.slice(1).some((one) => one.visible)).toBe(
      false,
    );
    const away: PlayState = {
      ...called,
      airborne: 4,
      calls: 2,
      escapeAt: 0,
      helper: 90,
      phase: "escape",
    };
    for (let t = 0; t < 2; t += 0.1)
      helper.update(away, 20 + t, 0.1, hero, fire);
    expect(helper.group.visible).toBe(true);
  }, 60_000);
});

describe("the flute", () => {
  it("floats at the dragon's lips and swings there, and no paw goes near it", () => {
    expect(swinging(0.4, 3)[0]).toBeCloseTo(0);
    const round = Array.from(
      { length: 40 },
      (_, k) => swinging(3, k * 0.12)[0],
    );
    expect(Math.max(...round)).toBeGreaterThan(0.4);
    expect(Math.min(...round)).toBeLessThan(-0.4);
    expect(swinging(pipeBeats.hears + 0.3, 3)[0]).toBeCloseTo(0);
    const held = (time: number): Stance => {
      const stance = neutral();
      piped(stance, 3, time);
      return stance;
    };
    for (let time = 0; time < 4; time += 0.2)
      for (const index of [pawFL, pawFR] as const)
        // Out at its sides, not up before its face.
        expect(held(time).paws[index].z).toBeLessThan(0.1);
  });
});

describe("the plasma well", () => {
  it("stands with its star over it, and when it is taken the star goes up and the well sinks away", async () => {
    const well = createWell();
    await settle();
    const star = well.group.children.find((one) => one.type === "Group");
    well.update(1, false);
    const high = star?.position.y ?? 0;
    expect(high).toBeGreaterThan(0.8);
    well.update(2, true);
    well.update(2.5, true);
    expect(star?.position.y).toBeGreaterThan(high + 0.5);
    expect(well.group.visible).toBe(true);
    well.update(3.6, true);
    expect(well.group.visible).toBe(false);
    well.update(4, false);
    expect(well.group.visible).toBe(true);
    // One that was taken before it was ever seen is not there.
    const gone = createWell();
    gone.update(1, true);
    expect(gone.group.visible).toBe(false);
  });

  it("is one of the garden's gifts, on the ground in a ring of its own", async () => {
    const garden = buildGifts(createKit());
    await settle();
    const [glows, fire] = [createGlows(64), createParticles(200)];
    const lit = garden.update(start, 1, glows, 0, fire);
    expect(lit).toBe(gifts.length);
    const all = 2 ** gifts.length - 1;
    const taken = { ...start, gifts: all };
    garden.update(taken, 1.2, glows, 0, fire);
    expect(garden.update(taken, 4, glows, 0, fire)).toBe(0);
  });
});
