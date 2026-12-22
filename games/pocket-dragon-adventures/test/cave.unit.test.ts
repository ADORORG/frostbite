import { Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { butterflyModel } from "../src/view/fx/butterfly.ts";
import {
  caveEdge,
  caveFall,
  caveFrames,
  cavePace,
} from "../src/view/loft/cave.ts";
import { hangingVines } from "../src/view/loft/vines.ts";
import { eggShape } from "../src/view/world/eggs.ts";

const spot = new Vector3();

describe("the broken ceiling", () => {
  const fall = caveFall();
  const still = new Float32Array(fall.count * 2);

  it("holds every stone up until it lets go", () => {
    fall.pose(0, still);
    for (let k = 0; k < fall.count; k += 1)
      expect(fall.at(k, spot).y).toBeGreaterThan(0);
  });

  it("brings every stone down to the floor and no further", () => {
    fall.pose(caveFrames / cavePace, still);
    for (let k = 0; k < fall.count; k += 1) {
      const { y } = fall.at(k, spot);
      expect(y).toBeLessThan(-4.8);
      expect(y).toBeGreaterThan(-6.02);
    }
    expect(fall.lands.filter((at) => at !== null).length).toBeGreaterThan(20);
  });

  it("moves a stone that is pushed, and no other", () => {
    const pushed = new Float32Array(still);
    fall.pose(9, still);
    const [before, other] = [
      fall.at(0, new Vector3()),
      fall.at(1, new Vector3()),
    ];
    pushed[0] = 0.5;
    fall.pose(9, pushed);
    expect(fall.at(0, spot).x - before.x).toBeCloseTo(0.5);
    expect(fall.at(1, spot)).toEqual(other);
  });

  it("leaves an edge round a hole", () => {
    const place = caveEdge().geometry.getAttribute("position");
    let nearest = 9;
    for (let i = 0; i < place.count; i += 1)
      nearest = Math.min(nearest, Math.hypot(place.getX(i), place.getZ(i)));
    expect(nearest).toBeGreaterThan(0.8);
    expect(nearest).toBeLessThan(1.6);
  });
});

describe("what grows", () => {
  it("hangs its vines from the ceiling to the floor", () => {
    const vines = hangingVines(6, 0.5, 9, 3);
    let lowest = 0;
    let points = 0;
    vines.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const place = part.geometry.getAttribute("position");
      points += place.count;
      for (let i = 0; i < place.count; i += 1)
        lowest = Math.min(lowest, place.getY(i));
    });
    expect(lowest).toBeLessThan(-5.9);
    expect(lowest).toBeGreaterThan(-6.8);
    expect(points).toBeLessThan(60_000);
  });

  it("roots them in the ground when they are asked to climb out of it", () => {
    const [wood] = hangingVines(5, 0.5, 6, 41, 2.3).children;
    const place =
      wood instanceof Mesh ? wood.geometry.getAttribute("position") : null;
    let widest = 0;
    for (let i = 0; i < (place?.count ?? 0); i += 1)
      widest = Math.max(
        widest,
        Math.hypot(place?.getX(i) ?? 0, place?.getZ(i) ?? 0),
      );
    expect(widest).toBeGreaterThan(2);
  });

  it("beats both of a butterfly's wings alike", () => {
    const { beat, group } = butterflyModel();
    beat(0.3);
    const [body] = group.children;
    const [left, right] = body?.children ?? [];
    expect(left?.rotation.z).not.toBe(0);
    expect(left?.rotation.z).toBeCloseTo(-(right?.rotation.z ?? 0));
  });

  it("gives an egg a round foot and a whole shell in two halves", () => {
    const whole = eggShape(24);
    const [low, high] = [eggShape(24, 0, 0.55), eggShape(24, 0.55, 1)];
    for (const shape of [whole, low, high]) shape.computeBoundingBox();
    expect(whole.boundingBox?.max.y).toBeCloseTo(1);
    expect(low.boundingBox?.max.y).toBeCloseTo(high.boundingBox?.min.y ?? 0);
    expect(whole.boundingBox?.max.x).toBeGreaterThan(0.33);
    expect(whole.boundingBox?.max.x).toBeLessThan(0.4);
  });
});
