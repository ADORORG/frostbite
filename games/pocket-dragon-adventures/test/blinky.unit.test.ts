import { PerspectiveCamera, Vector2, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { stickOut } from "../src/view/beast/tongue.ts";
import { buildBeast } from "../src/view/beast/rig.ts";
import { type DragonModel, loadDragon } from "../src/view/dragons/load.ts";
import { atGlass, beats, blinkyAt } from "../src/view/opening/blinky.ts";
import { burstAt, landsAt, rushFrom } from "../src/view/opening/charge.ts";
import { createGlass } from "../src/view/fx/glass.ts";
import { createGlows } from "../src/view/fx/glow.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { loadBurnt } from "../src/view/opening/burnt.ts";
import { createCracks } from "../src/view/opening/crack.ts";
import { crackShape, hits } from "../src/view/opening/crack-shape.ts";
import { createPainter } from "../src/view/opening/painter.ts";
import { boulderAt, great, inItsWay } from "../src/view/opening/hazards.ts";
import { placeAt } from "../src/view/opening/plan.ts";
import { portalZ } from "../src/view/opening/set.ts";
import { finaleSeconds, titleStory } from "../src/view/opening/story.ts";

// Blinky's part in the opening: he comes the other way from all the rest and smashes the great boulder before it reaches them, is left behind with the title, and comes up
// to the screen to put his paws on it and give it a lick.
let model: DragonModel;
beforeAll(async () => {
  model = await loadDragon("blinky");
}, 60_000);
const at = (q: number) => blinkyAt(titleStory + q);

describe("the rescue", () => {
  it("breaks the great boulder at the portal's mouth, just before it is on the last of them", () => {
    if (great === undefined) throw new Error("no great boulder");
    const boulder = great;
    expect(boulder.radius).toBeGreaterThan(1.5);
    // Where it would have been a moment later had it not been broken, somebody is.
    const nearest = (story: number): number =>
      Math.min(
        ...Array.from({ length: 16 }, (_, slot) =>
          placeAt("tiger", slot, false, story),
        )
          .filter((one) => one.shown)
          .map((one) => one.at.distanceTo(boulderAt(boulder, story))),
      );
    expect(nearest(burstAt)).toBeGreaterThan(great.radius);
    expect(
      Math.min(...[0.1, 0.2, 0.3].map((late) => nearest(burstAt + late))),
    ).toBeLessThan(great.radius + 0.3);
    expect(inItsWay(4, 5.6)).toBe(true);
    expect(inItsWay(-4, 5.6)).toBe(false);
  });

  it("is Blinky's alone: out of the dark beyond the portal, against the way the others run, clean through it, and down", () => {
    expect(blinkyAt(5).shown).toBe(false);
    const first = blinkyAt(rushFrom + 0.02);
    expect(first.shown).toBe(true);
    expect(first.at.z).toBeGreaterThan(portalZ + 5);
    // He heads for the camera while every one of the others heads away from it.
    for (let story = rushFrom; story < burstAt; story += 0.05) {
      expect(blinkyAt(story + 0.05).at.z).toBeLessThan(blinkyAt(story).at.z);
      expect(Math.cos(blinkyAt(story).heading)).toBeLessThan(0);
    }
    const runner = (story: number) => placeAt("tiger", 3, false, story);
    expect(runner(9.7).at.z).toBeGreaterThan(runner(9.4).at.z);
    // On the boulder as it bursts, over the portal's rim on the way.
    if (great === undefined) throw new Error("no great boulder");
    expect(
      blinkyAt(burstAt).at.distanceTo(boulderAt(great, burstAt)),
    ).toBeLessThan(great.radius + 0.2);
    expect(blinkyAt(10.72).at.y).toBeGreaterThan(3);
    expect(blinkyAt(landsAt + 0.3).at.y).toBeLessThan(0.05);
    // Skidded round to the portal by the time the title comes.
    expect(Math.cos(blinkyAt(12.35).heading)).toBeGreaterThan(0.99);
  });
});

describe("the screen itself", () => {
  it("is cracked by two pieces of the boulder, which drop away, and mended by his lick", async () => {
    for (const hit of hits) {
      const shape = crackShape(hit);
      expect(shape.getIndex()?.count ?? 0).toBeGreaterThan(300);
      expect(crackShape(hit).getAttribute("position").array).toEqual(
        shape.getAttribute("position").array,
      );
    }
    const cracks = createCracks(await loadBurnt());
    const camera = new PerspectiveCamera(50, 1.8);
    camera.updateMatrixWorld();
    const glows = createGlows(200);
    const base = new Vector3(400, 0, 0);
    const fire = createParticles(32, () => 0.5);
    const see = (story: number): boolean[] => {
      cracks.update(story, camera, 52, base, createPainter(glows, base), fire);
      return cracks.group.children.map((part) => part.visible);
    };
    expect(see(burstAt - 0.1)).toEqual([false, false, false, false]);
    expect(see((hits[0]?.story ?? 0) - 0.05)).toEqual([
      false,
      true,
      false,
      true,
    ]);
    expect(see(11.45)).toEqual([true, true, true, true]);
    expect(see(titleStory + 1)).toEqual([true, false, true, false]);
    expect(see(titleStory + beats.lick[1] + 0.1)[0]).toBe(false);
  });
});

describe("left behind with the title and the screen", () => {
  it("never jumps from one place to another", () => {
    let last = blinkyAt(9.96).at;
    for (
      let story = 9.98;
      story < titleStory + beats.leap + 0.5;
      story += 0.02
    ) {
      const { at: now } = blinkyAt(story);
      expect(now.distanceTo(last), `at ${story.toFixed(2)}`).toBeLessThan(0.45);
      last = now;
    }
  });

  it("faces the title, swats it, comes up to the screen, licks it, and is away through the portal", () => {
    expect(at(1.2).heading).toBeCloseTo(Math.PI, 3);
    expect(at(beats.swats[0]).over.pose?.stance.rear).toBeGreaterThan(0.5);
    const pawing = at(4.4);
    expect(pawing.at.distanceTo(atGlass)).toBeLessThan(0.01);
    expect(pawing.over.pose?.stance.paws[0].y).toBeGreaterThan(0.4);
    expect(pawing.over.tongue).toBeUndefined();
    expect(at((beats.lick[0] + beats.lick[1]) / 2).over.tongue?.out).toBe(1);
    expect(at(beats.leap + 0.5).at.z).toBeGreaterThan(portalZ - 1);
    expect(at(beats.leap + 0.6).shown).toBe(false);
    expect(at(finaleSeconds + 0.1).shown).toBe(false);
  });

  it("leaves his prints, his breath and a lick on the glass", () => {
    const glass = createGlass(beats);
    const paws = [new Vector2(-0.3, -0.4), new Vector2(0.3, -0.4)] as const;
    const mouth = new Vector2(0, -0.35);
    glass.update(1, paws, mouth, 1.8);
    expect(glass.mesh.visible).toBe(false);
    for (let q = 3.7; q < finaleSeconds; q += 0.05)
      glass.update(q, paws, mouth, 1.8);
    expect(glass.mesh.visible).toBe(true);
  });

  it("puts his tongue out", () => {
    const rig = buildBeast(model, "blinky", "cast", 0);
    const tongue = rig.root.getObjectByName("tong_01x");
    if (tongue === undefined) throw new Error("no tongue");
    const before = tongue.position.clone();
    stickOut(rig, 0, 1);
    expect(tongue.position.equals(before)).toBe(true);
    stickOut(rig, 1, 1);
    expect(tongue.scale.x).toBeGreaterThan(1.5);
    expect(tongue.position.distanceTo(before)).toBeGreaterThan(0.03);
    rig.dispose();
  });
});
