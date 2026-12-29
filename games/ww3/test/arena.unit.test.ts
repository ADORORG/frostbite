import { describe, expect, it } from "vitest";

import {
  centreGap,
  centres,
  clampToArena,
  fenceAt,
  fenceCrossed,
  nearMiddle,
  onWalk,
  posts,
  ringFloor,
  ringRadius,
  ringOf,
  standable,
  startOf,
  toRopes,
  walks,
} from "../src/rules/arena.ts";
import { localsOf } from "../src/view/solos.ts";
import { mouth, walkBetween, walkwayAt, waypoint } from "../src/rules/route.ts";

// The arena's plan in the rules: three round rings at a triangle's corners, walkways between them with a fence across each middle, and
// the announcers' pit in the open middle that nobody stands in.

const [a = [0, 0], b = [0, 0], c = [0, 0]] = centres;

describe("the three rings", () => {
  it("knows which ring a point belongs to, and what is standable", () => {
    expect(ringOf(a[0], a[1])).toBe(0);
    expect(ringOf(b[0], b[1])).toBe(1);
    expect(ringOf(c[0], c[1])).toBe(2);
    expect(standable(a[0] + ringFloor - 10, a[1])).toBe(true);
    expect(standable(0, 0)).toBe(false);
    const [mx, mz] = fenceAt(2);
    expect(standable(mx, mz)).toBe(true);
    expect(onWalk(2, mx, mz)[0]).toBe(centreGap / 2);
  });

  it("keeps everyone on the floor: the pit and beyond the ropes clamp to the nearest edge", () => {
    for (const [x, z] of [
      [0, 0],
      [a[0], a[1] - 9_000],
      [b[0] - 9_000, b[1]],
      [c[0] + 4_000, c[1] + 4_000],
    ] as const) {
      const [cx, cz] = clampToArena(x, z);
      expect(standable(cx, cz), `${String(x)},${String(z)}`).toBe(true);
    }
    expect(clampToArena(a[0], a[1])).toEqual([a[0], a[1]]);
  });

  it("measures the ropes from inside a ring and on a walkway", () => {
    expect(toRopes(a[0], a[1])).toBe(ringRadius);
    expect(toRopes(a[0] + ringRadius, a[1])).toBe(0);
    expect(toRopes(0, 0)).toBe(0);
    const [mx, mz] = fenceAt(0);
    expect(toRopes(mx, mz)).toBeLessThan(1_000);
  });

  it("sees a step across a fence, and only across one", () => {
    const [mx, mz] = fenceAt(2);
    expect(fenceCrossed(mx - 300, mz, mx + 300, mz)).toBe(2);
    expect(fenceCrossed(mx - 600, mz, mx - 300, mz)).toBe(-1);
    expect(fenceCrossed(a[0], a[1], a[0] + 100, a[1])).toBe(-1);
  });

  it("puts three posts round each ring, and an Iron-Node in the middle of each", () => {
    expect(posts).toHaveLength(9);
    expect(nearMiddle(a[0], a[1], 100)).toBe(true);
    expect(nearMiddle(b[0] + 50, b[1], 100)).toBe(true);
    expect(nearMiddle(0, 0, 100)).toBe(false);
  });

  it("starts two teams in the main ring and a crowd across all three", () => {
    const [x0, z0] = startOf(0, 0, 0, 2);
    const [x1, z1] = startOf(1, 1, 0, 2);
    expect(ringOf(x0, z0)).toBe(0);
    expect(ringOf(x1, z1)).toBe(0);
    const rings = [0, 1, 2, 3, 4, 5].map((index) =>
      ringOf(...startOf(index, index, 0, 6)),
    );
    expect(new Set(rings).size).toBe(3);
  });
});

describe("the way round", () => {
  it("names the walkways and their mouths", () => {
    expect(walkBetween(0, 1)).toBe(0);
    expect(walkBetween(2, 1)).toBe(2);
    expect(walkBetween(0, 0)).toBe(-1);
    const [x, z] = mouth(0, 0);
    expect(standable(x, z)).toBe(true);
    expect(mouth(0, 2)).toEqual([c[0], c[1]]);
    expect(walkwayAt(...fenceAt(1))).toBe(1);
    expect(walkwayAt(a[0], a[1])).toBe(-1);
  });

  it("goes straight across a ring and through the mouths between rings", () => {
    expect(waypoint(a[0], a[1], a[0] + 500, a[1])).toEqual([a[0] + 500, a[1]]);
    const first = waypoint(a[0], a[1], b[0], b[1]);
    expect(first).toEqual(mouth(walkBetween(0, 1), 0));
    expect(waypoint(...mouth(0, 0), b[0], b[1])).toEqual(mouth(0, 1));
  });

  it("finds its way between walkways and out of them", () => {
    for (const [from, to] of [
      [0, 1],
      [1, 2],
      [2, 0],
      [0, 0],
    ] as const) {
      const [sx, sz] = fenceAt(from);
      const [tx, tz] = fenceAt(to);
      const [wx, wz] = waypoint(sx, sz, tx, tz);
      expect(standable(wx, wz)).toBe(true);
    }
    const [mx, mz] = fenceAt(2);
    expect(standable(...waypoint(mx, mz, a[0], a[1]))).toBe(true);
    expect(standable(...waypoint(a[0], a[1], mx, mz))).toBe(true);
    expect(standable(...waypoint(b[0], b[1], ...fenceAt(1)))).toBe(true);
    expect(walks).toHaveLength(3);
  });
});

describe("the locals a scene puts round the player", () => {
  it("puts neighbours on the street and a keeper and a regular in each store", () => {
    expect(
      localsOf({ bling: 0, fighter: 0, home: 0, kind: "town" }).length,
    ).toBeGreaterThan(0);
    expect(
      localsOf({ bling: 0, fighter: 0, kind: "store", store: 3 }),
    ).toHaveLength(2);
    expect(localsOf({ bling: 0, fighter: 0, kind: "select" })).toEqual([]);
  });
});
