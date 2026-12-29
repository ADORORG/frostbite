import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { familySpots, places } from "../src/rules/layout.ts";
import { buildCharacter } from "../src/view/body/character.ts";
import { openHand } from "../src/view/body/keys.ts";
import { leapSeconds } from "../src/view/body/leap.ts";
import { alongRoute, goalOf, routeOf } from "../src/view/compass.ts";
import { leaping } from "../src/view/family-seat.ts";
import { led } from "./support/states.ts";

describe("where the story goes next", () => {
  it("points to the tree, the lamp, whoever is lost, the loom and then the hill, in the story's order", () => {
    const start = led({ lead: "zora", x: 0, z: 3_400 });
    expect(goalOf({ ...start, lead: null })).toBeNull();
    expect(goalOf({ ...start, ended: true })).toBeNull();
    expect(goalOf(start)).toEqual(places.tree);
    const touched = { ...start, touchedTree: true };
    expect(goalOf(touched)).toEqual(places.lamp);
    const lit = { ...touched, sparky: true };
    expect(goalOf(lit)).toEqual(familySpots.heerah);
    // The way on does not change its mind as the lead walks: Mama by the tree, then the office, the porch and the meadow.
    expect(goalOf({ ...lit, ...familySpots.kai })).toEqual(familySpots.heerah);
    const found = { ...lit, party: ["heerah" as const] };
    expect(goalOf(found)).toEqual(familySpots.ali);
    expect(goalOf({ ...found, ...familySpots.kai })).toEqual(familySpots.ali);
    const together = {
      ...lit,
      party: ["ali", "heerah", "kai"] as const,
    };
    // A thread that lies where a grey one was healed comes before the ones still grey.
    const [first] = together.greys;
    if (first === undefined) throw new Error("no greys");
    const dropped = {
      ...first,
      dropX: 500,
      dropZ: 9_000,
      healed: true,
      thread: 1 as const,
    };
    expect(
      goalOf({ ...together, greys: [dropped, ...together.greys.slice(1)] }),
    ).toEqual({ x: 500, z: 9_000 });
    expect(goalOf(together)).not.toBeNull();
    const healed = {
      ...together,
      greys: together.greys.map((grey) => ({
        ...grey,
        healed: true,
        thread: 2 as const,
      })),
    };
    expect(goalOf(healed)).toEqual(places.loom);
    expect(goalOf({ ...healed, jackets: true })).toEqual(places.hill);
  });

  it("goes by the doorways, and says where along the way a distance falls", () => {
    const way = routeOf({ x: -8_000, z: 10_000 }, { x: 8_000, z: 3_000 });
    // Out by one doorway, round the ancestor tree, in by another.
    expect(way).toHaveLength(7);
    const clear = (route: readonly Vector3[]): number =>
      Math.min(
        ...Array.from({ length: 200 }, (_, k) => {
          const at = alongRoute(route, k * 0.1);
          return Math.hypot(at.x - places.tree.x / 1000, at.z - 6);
        }),
      );
    expect(clear(way)).toBeGreaterThan(1.2);
    const round = routeOf({ x: 0, z: 2_000 }, { x: 0, z: 9_000 });
    expect(round).toHaveLength(3);
    expect(clear(round)).toBeGreaterThan(1.2);
    const left = routeOf({ x: -200, z: 2_000 }, { x: 0, z: 9_000 });
    expect(left[1]?.x).toBe(-(round[1]?.x ?? 0));
    // To the tree itself, or well to one side of it, straight there.
    expect(routeOf({ x: 0, z: 2_000 }, places.tree)).toHaveLength(2);
    expect(
      routeOf({ x: 2_400, z: 2_000 }, { x: 2_400, z: 9_000 }),
    ).toHaveLength(2);
    const line = [new Vector3(0, 0, 0), new Vector3(0, 0, 2)];
    expect(alongRoute(line, 0.5).z).toBeCloseTo(0.5);
    expect(alongRoute(line, 9).z).toBeCloseTo(2);
    expect(alongRoute([new Vector3(1, 0, 0)], 3).x).toBe(1);
    expect(alongRoute([], 3).length()).toBe(0);
    const still = [new Vector3(1, 0, 0), new Vector3(1, 0, 0)];
    expect(alongRoute(still, 0).x).toBe(1);
  });
});

describe("a jump, and the hand that opens", () => {
  it("lifts whoever jumps while they are in the air, higher at a run, and not before or after", () => {
    const zora = buildCharacter("zora", {
      detail: 0,
      hairAmount: 0.05,
      tone: { value: 1 },
    });
    const shown = {
      acting: { arms: false, expression: "calm", pose: null },
      how: "follow",
      to: new Vector3(),
      yaw: 0,
    } as unknown as Parameters<typeof leaping>[0];
    expect(leaping(shown, null, zora, false)).toBe(shown);
    expect(leaping(shown, 60, zora, false)).toBe(shown);
    const top = (running: boolean): number =>
      Math.max(
        ...Array.from(
          { length: 40 },
          (_, k) =>
            leaping(shown, (k / 40) * leapSeconds(0), zora, running).lift?.y ??
            0,
        ),
      );
    expect(top(false)).toBeGreaterThan(0.15);
    expect(top(true)).toBeGreaterThanOrEqual(top(false));
  });

  it("goes from a closed fist to an open hand, held out", () => {
    const poses = [0.1, 0.3, 0.6, 0.72, 0.9, 1].map((phase) => openHand(phase));
    expect(poses[0]?.middleL).toBeGreaterThan(1);
    expect(poses.at(-1)?.middleL ?? 0).toBeLessThan(0.3);
    expect(poses.at(-1)?.["arm.frontL"]).toBeGreaterThan(1.5);
    expect(new Set(poses.map((pose) => JSON.stringify(pose))).size).toBe(4);
  });
});
