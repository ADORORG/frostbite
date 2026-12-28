import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { chase, standsAt } from "../src/view/chase.ts";
import { eyeOf, sees } from "../src/view/scenes/herd.ts";
import { createTread } from "../src/view/tread.ts";
import type { Seen } from "../src/world/folk-types.ts";
import { grassy, open, treeSpots } from "../src/world/greens.ts";
import { buildings } from "../src/world/city.ts";
import {
  crown,
  depthAt,
  floorAt,
  footingAt,
  heightAt,
  inlandAt,
  mountainAt,
  onPier,
  pier,
  seaLevel,
  shoreAt,
  slopeAlong,
} from "../src/world/land.ts";
import { places } from "../src/world/pastimes.ts";
import { free, settle, sightTo } from "../src/world/solids.ts";
import { courts, doorAt, fronts, plaza } from "../src/world/town-map.ts";
import { boardSpeed, createWalker, walk } from "../src/world/walker.ts";

// The island: level in the town, hills round it and the mountain behind, a beach all round and the sea after it, all of it open; what is
// solid pushes a walker out of it and stops the camera; and what the ground does under the player's feet.

const everyway = Array.from({ length: 48 }, (_, at) => (at * Math.PI) / 24);

describe("the land", () => {
  it("is level under the town, rises to the mountain, and goes down over a beach into the sea all round", () => {
    for (const [at] of fronts.entries())
      expect(Math.abs(heightAt(...doorAt(at)))).toBeLessThan(0.25);
    for (const { x, z } of courts)
      expect(Math.abs(heightAt(x, z))).toBeLessThan(0.1);
    expect(heightAt(mountainAt.x, mountainAt.z)).toBeGreaterThan(crown * 0.8);
    for (const angle of everyway) {
      const shore = shoreAt(angle);
      const at = (far: number): readonly [number, number] => [
        Math.cos(angle) * far,
        Math.sin(angle) * far,
      ];
      expect(inlandAt(...at(shore - 10))).toBeGreaterThan(0);
      expect(inlandAt(...at(shore + 10))).toBeLessThan(0);
      expect(heightAt(...at(shore + 30))).toBeLessThan(seaLevel);
      expect(depthAt(...at(shore + 40))).toBeGreaterThan(0.8);
    }
  });

  it("has no step in it anywhere: a walker goes from the plaza to the sea in every direction", () => {
    for (const angle of everyway)
      for (let far = plaza.spire + 1; far < 150; far += 0.5) {
        const x = Math.cos(angle) * far;
        const z = Math.sin(angle) * far;
        const on = heightAt(
          x + Math.cos(angle) * 0.5,
          z + Math.sin(angle) * 0.5,
        );
        expect(Math.abs(on - heightAt(x, z))).toBeLessThan(1.6);
      }
  });

  it("carries the pier over the water, and floats whoever is out of their depth", () => {
    const [x, z] = [Math.cos(pier.angle) * 130, Math.sin(pier.angle) * 130];
    expect(onPier(x, z)).toBe(true);
    expect(floorAt(x, z)).toBeGreaterThan(seaLevel + 0.5);
    const [sx, sz] = [Math.cos(0.9) * 170, Math.sin(0.9) * 170];
    expect(depthAt(sx, sz)).toBeGreaterThan(1.4);
    // Head and shoulders out of the water.
    const feet = footingAt(sx, sz, 1.75);
    expect(feet).toBeLessThan(seaLevel);
    expect(feet + 1.75).toBeGreaterThan(seaLevel + 0.2);
    expect(slopeAlong(-60, -76, -0.6, -0.8)).toBeGreaterThan(0);
  });

  it("stands trees and buildings only where there is room, and grows grass only where nothing is laid", () => {
    expect(treeSpots.length).toBeGreaterThan(200);
    expect(buildings.length).toBeGreaterThan(60);
    for (const one of buildings)
      expect(inlandAt(one.x, one.z)).toBeGreaterThan(4);
    for (const one of treeSpots)
      expect(heightAt(one.x, one.z)).toBeGreaterThan(seaLevel);
    expect(open(0, 10, 0)).toBe(false);
    for (const [x, z] of [
      [0, 10],
      [0, -40],
      [courts[2]?.x ?? 0, courts[2]?.z ?? 0],
    ] as const)
      expect(grassy(x, z)).toBe(false);
    expect(grassy(-30, 80)).toBe(true);
    // Everywhere the townsfolk do something is on dry land or the pier.
    for (const { x, z } of places)
      expect(floorAt(x, z)).toBeGreaterThan(seaLevel);
  });
});

describe("what is solid", () => {
  it("pushes a walker out to its edge, never through, and the camera stops in front of it", () => {
    for (const one of buildings) {
      const [x, z] = settle(one.x + 0.1, one.z);
      expect(Math.hypot(x - one.x, z - one.z)).toBeGreaterThan(1);
      expect(sightTo(x, 1.6, z, one.x - x, 0, one.z - z, 6, 0.3)).toBeLessThan(
        1,
      );
    }
    // Nothing between two points out on the open beach.
    expect(sightTo(-30, 2, 84, 1, 0, 0, 5, 0.3)).toBe(1);
    // The great letters on the hill are solid too.
    let shut = 0;
    for (let x = -100; x < -50; x += 1)
      for (let z = -120; z < -70; z += 1) if (!free(x, z)) shut += 1;
    expect(shut).toBeGreaterThan(20);
  });

  it("rides out over the water on the board as fast as on land, wades on foot, and climbs slower than it comes down", () => {
    const pace = (
      x: number,
      z: number,
      stick: number,
      board: boolean,
    ): number => {
      const walker = createWalker();
      Object.assign(walker, { board, x, z });
      walk(walker, stick, 0.1);
      return Math.hypot(walker.x - x, walker.z - z) / 0.1;
    };
    const [sx, sz] = [Math.cos(0.9) * 134, Math.sin(0.9) * 134];
    expect(depthAt(sx, sz)).toBeGreaterThan(0.4);
    expect(pace(sx, sz, 4, true)).toBeCloseTo(boardSpeed, 0);
    expect(pace(sx, sz, 4, false)).toBeLessThan(pace(0, 19, 4, false));
    const [up, down] = [pace(-58, -86, 2, false), pace(-58, -86, 6, false)];
    expect(up).not.toBeCloseTo(down, 1);
  });
});

describe("the camera out on the island", () => {
  const stroll = (x: number, z: number, more = {}) => ({
    look: 0.4,
    moving: true,
    x,
    yaw: 1,
    z,
    ...more,
  });
  it("stays behind the player, over the ground and out of every wall, wherever they stand and look", () => {
    for (let n = 0; n < 400; n += 1) {
      const angle = n * 2.39996;
      const far = 6 + (n / 400) * 150;
      const [x, z] = settle(Math.cos(angle) * far, Math.sin(angle) * far);
      const walker = stroll(x, z, {
        board: n % 3 === 0,
        look: n,
        tilt: (n % 7) * 0.16 - 0.3,
      });
      const shot = chase(walker, 1.8);
      if (shot.kind !== "fly") throw new Error("not a flying shot");
      const { from, look } = shot;
      expect(from.y).toBeGreaterThan(heightAt(from.x, from.z) + 0.3);
      expect(from.y).toBeGreaterThan(seaLevel + 0.3);
      expect(Math.hypot(from.x - x, from.z - z)).toBeLessThan(9);
      // Looking the way the player looks.
      const way = look.clone().sub(from).normalize();
      expect(way.x * Math.cos(n) + way.z * Math.sin(n)).toBeGreaterThan(0.3);
    }
  });
  it("stands the player on the board on top of the water", () => {
    const [x, z] = [Math.cos(0.9) * 170, Math.sin(0.9) * 170];
    expect(standsAt(stroll(x, z, { board: true }), 1.8)).toBe(seaLevel);
    expect(standsAt(stroll(x, z), 1.8)).toBeLessThan(seaLevel);
  });
  it("asks only for what is in the picture, or close behind it", () => {
    const camera = new PerspectiveCamera(50, 16 / 9);
    camera.updateProjectionMatrix();
    camera.position.set(0, 2, 40);
    camera.updateMatrixWorld();
    const eye = eyeOf(camera, new Vector3(), {
      at: new Vector3(),
      spread: 1,
      way: new Vector3(),
    });
    const see = (x: number, z: number, round = 1): boolean =>
      sees(eye, new Vector3(x, 2, z), round);
    expect(see(0, 0)).toBe(true);
    expect(see(0, 48)).toBe(true);
    expect(see(0, 80)).toBe(false);
    expect(see(70, 20)).toBe(false);
    // A speck far off, and something great as far.
    expect(see(0, -300, 0.5)).toBe(false);
    expect(see(0, -300, 12)).toBe(true);
  });
});

describe("the ground under the player's feet", () => {
  const seen: Seen = {
    board: false,
    dancing: false,
    fame: 0,
    here: true,
    speed: 4,
    tall: 1.8,
    x: 0,
    yaw: 0,
    z: 0,
  };
  // Walks 12 metres from a place and says how many prints were left and how many puffs are in the air.
  const tread = (
    x: number,
    z: number,
    more: Partial<Seen> = {},
  ): readonly [number, number] => {
    const made = createTread();
    for (let step = 0; step <= 60; step += 1)
      made.update(1 / 30, step / 30, {
        ...seen,
        x: x + step * 0.05,
        z: z + step * 0.19,
        ...more,
      });
    const [marks, puffs] = made.group.children;
    const count = (name: string, over: number): number => {
      const from = name === "born" ? marks : puffs;
      const found =
        from !== undefined && "geometry" in from ? from.geometry : null;
      const list =
        found !== null &&
        typeof found === "object" &&
        "getAttribute" in found &&
        typeof found.getAttribute === "function"
          ? found.getAttribute(name).array
          : [];
      return [...list].filter((value: number) => value > over).length;
    };
    return [count("born", -1), count("size", 0)];
  };
  it("takes prints in the sand, throws up spray in the shallows and dust on the road, and nothing standing still", () => {
    const angle = 2.2;
    const beach: [number, number] = [0, 0];
    for (let far = 90; far < 140; far += 0.5) {
      const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
      if (floorAt(x, z) < -0.3 && depthAt(x, z) === 0) {
        beach.splice(0, 2, x, z - 6);
        break;
      }
    }
    expect(tread(...beach)[0]).toBeGreaterThan(3);
    expect(tread(0, 19)[0]).toBe(0);
    expect(tread(0, 19)[1]).toBeGreaterThan(0);
    expect(tread(0, 19, { speed: 2 })[1]).toBe(0);
    expect(tread(0, 19, { board: true })[1]).toBe(0);
    const sea: [number, number] = [Math.cos(0.9) * 150, Math.sin(0.9) * 150];
    expect(tread(...sea)[1]).toBeGreaterThan(5);
    expect(tread(...sea, { board: true })[1]).toBeGreaterThan(tread(...sea)[1]);
    expect(tread(...beach, { here: false })).toEqual([0, 0]);
    expect(tread(...beach, { x: 0, z: 0 })).toEqual([0, 0]);
  });
});
