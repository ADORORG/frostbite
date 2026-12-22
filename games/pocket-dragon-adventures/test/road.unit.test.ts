import { describe, expect, it } from "vitest";

import {
  acrossAt,
  bendAt,
  layRoad,
  type Placed,
  roadHalf,
  roadLong,
  roadX,
  zoneAt,
  zoneStarts,
} from "../src/rules/road.ts";

// The canyon road each run is given: its weather, what lies on it, and its bends.
describe("the road", () => {
  it("is laid out by the run's own dice: dust, four kinds of weather in some order, and a clear night", () => {
    const one = layRoad(4);
    expect(layRoad(4)).toEqual(one);
    expect(layRoad(5).items).not.toEqual(one.items);
    for (const seed of [1, 2, 3, 4, 5]) {
      const { items, weathers } = layRoad(seed);
      expect(weathers[0]).toBe("dry");
      expect(weathers.at(-1)).toBe("clear");
      expect([...weathers.slice(1, 5)].sort()).toEqual([
        "hail",
        "rain",
        "sleet",
        "snow",
      ]);
      const kinds = new Set(items.map((item) => item.kind));
      for (const kind of ["diesel", "banana", "peeler", "snare", "box"])
        expect(kinds).toContain(kind);
      for (const item of items) {
        expect(Math.abs(item.x)).toBeLessThan(roadHalf);
        expect(item.s).toBeLessThan(roadLong);
        expect(item.holds !== undefined).toBe(item.kind === "box");
      }
    }
  });

  it("bends, and a peeler hops from side to side across it while the rest lie still", () => {
    expect(roadX(0)).toBe(0);
    expect(roadX(roadLong + 5)).toBe(roadX(roadLong));
    expect(
      Math.max(
        ...Array.from({ length: 170 }, (_, k) => Math.abs(bendAt(k * 10_000))),
      ),
    ).toBeGreaterThan(300);
    expect(zoneStarts.map((s) => zoneAt(s))).toEqual([0, 1, 2, 3, 4, 5]);
    const hopping: Placed = { kind: "peeler", s: 0, x: 0 };
    const seen = Array.from({ length: 68 }, (_, t) => acrossAt(hopping, t));
    expect(Math.min(...seen)).toBe(-2_000);
    expect(Math.max(...seen)).toBe(2_000);
    expect(acrossAt({ kind: "rock", s: 0, x: 900 }, 33)).toBe(900);
  });
});
