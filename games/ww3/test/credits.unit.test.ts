import { describe, expect, it } from "vitest";

import {
  billed,
  cameraAt,
  cardAt,
  cardFor,
  darkAt,
  heed,
  openingLength,
  openingStage,
  presentsFor,
  sparkPlace,
  stations,
} from "../src/view/credits-path.ts";
import { tunnel, wallAt } from "../src/view/scenes/cave-shape.ts";
import { flight, flown, lands } from "../src/view/scenes/gate-path.ts";

// The opening's one flight down the cave (`src/view/credits-path.ts`): nothing in it jumps, not between two titles nor where the Fate Gate
// takes it over; everybody billed is stopped before; and it stays inside the rock.

const step = 1 / 60;
const times = (from: number, to: number): readonly number[] =>
  Array.from(
    { length: Math.floor((to - from) / step) },
    (_, n) => from + n * step,
  );

describe("the opening's flight", () => {
  it("goes through one title after another, from who presents it to the last billed", () => {
    expect(openingStage(0)).toBe(0);
    expect(cardAt(presentsFor / 2)).toEqual({ at: -1, k: 0.5 });
    billed.forEach((_, at) => {
      const middle = presentsFor + (at + 0.5) * cardFor;
      expect(openingStage(middle)).toBe(at + 1);
      expect(cardAt(middle).k).toBeCloseTo(0.5);
    });
    expect(openingStage(openingLength + 5)).toBe(billed.length);
    expect(darkAt(presentsFor)).toBe(1);
    expect(darkAt(openingLength)).toBe(0);
  });

  it("never jumps: neither the camera nor the spark, from the first frame to the gate's doors", () => {
    let [camera, spark] = [cameraAt(0), sparkPlace(0)];
    for (const t of times(step, openingLength + step)) {
      const [next, on] = [cameraAt(t), sparkPlace(t)];
      expect(next.distanceTo(camera)).toBeLessThan(0.75);
      expect(on.distanceTo(spark)).toBeLessThan(1.1);
      // Always on down the way, never back up it.
      expect(next.z).toBeLessThanOrEqual(camera.z + 1e-9);
      [camera, spark] = [next, on];
    }
    // The gate's flight starts where it left off, as fast as it was going, and comes to rest at the doors.
    const start = flight.at(0);
    expect(start.distanceTo(sparkPlace(openingLength))).toBeLessThan(1e-6);
    const before = sparkPlace(openingLength - step).distanceTo(start);
    const after = flight.at(flown(step)).distanceTo(start);
    expect(after / before).toBeGreaterThan(0.8);
    expect(after / before).toBeLessThan(1.25);
    expect(flown(0)).toBe(0);
    expect(flown(lands)).toBe(1);
    const ending = flown(lands) - flown(lands - step);
    expect(ending).toBeLessThan(0.001);
  });

  it("all but stops before each of those billed, on alternate sides, with the spark winding up round them", () => {
    stations.forEach((station, at) => {
      const from = presentsFor + at * cardFor;
      const near = times(from + cardFor * 0.35, from + cardFor * 0.65);
      const paces = near.map(
        (t) => cameraAt(t + step).distanceTo(cameraAt(t)) / step,
      );
      expect(Math.max(...paces)).toBeLessThan(2);
      expect(heed(0.5)).toBe(1);
      expect(station.side).toBe(at % 2 === 0 ? 1 : -1);
      const [low, high] = [0.3, 0.68].map((k) =>
        sparkPlace(from + k * cardFor),
      );
      for (const place of [low, high])
        expect(
          Math.hypot(
            (place?.x ?? 99) - station.x,
            (place?.z ?? 99) - station.z,
          ),
        ).toBeLessThan(2.6);
      expect((high?.y ?? 0) - (low?.y ?? 0)).toBeGreaterThan(station.tall / 2);
    });
  });

  it("keeps inside the rock", () => {
    for (const t of times(0, openingLength))
      for (const { x, y, z } of [cameraAt(t), sparkPlace(t)]) {
        if (z > tunnel.far) continue;
        const wall = wallAt(Math.atan2(y - tunnel.y, x), z);
        expect(Math.hypot(x, y - tunnel.y)).toBeLessThan(wall - 1);
      }
  });
});
