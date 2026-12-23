// @vitest-environment jsdom
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { aimOf, candidatesOf } from "../src/rules/act.ts";
import { familySpots, places } from "../src/rules/layout.ts";
import { beginMoment } from "../src/rules/moment.ts";
import { lamps, things } from "../src/rules/things.ts";
import type { PlayState } from "../src/rules/types.ts";
import { createBeacons, lookOf } from "../src/view/beacons.ts";
import { createCameraRig } from "../src/view/camera.ts";
import { beckonUniforms } from "../src/view/fx/beckon.ts";
import { hangingOver } from "../src/view/hanging.ts";
import { at, led } from "./support/states.ts";

const lit = () => beckonUniforms.beckonTint.value.map((tint) => tint.length());
const where = () => beckonUniforms.beckonAt.value.map(({ x, z }) => [x, z]);

describe("what beckons", () => {
  // Shows a state for a while, and says how bright the brightest was.
  const shown = (state: PlayState): number => {
    const beacons = createBeacons();
    let most = 0;
    for (let k = 0; k < 90; k += 1) {
      beacons.update(state, 1 / 30);
      most = Math.max(most, ...lit());
    }
    return most;
  };

  it("is what the story waits for, brighter the nearer the lead comes, and nothing in a challenge", () => {
    const near = shown(led({ x: 0, z: 4_600 }));
    expect(where()[0]).toEqual([places.tree.x / 1000, places.tree.z / 1000]);
    const far = shown(led({ x: 0, z: 13_200 }));
    expect(near).toBeGreaterThan(far * 1.3);
    expect(far).toBeGreaterThan(0);
    expect(shown(beginMoment(led({ x: 0, z: 4_600 }), "forge"))).toBe(0);
    expect(shown(led({ lead: null }))).toBe(0);
    expect(shown(led({ ended: true, x: 0, z: 4_600 }))).toBe(0);
    // Never through a wall: from the kitchen the hall's tree does not call.
    shown(led({ x: -8_000, z: 4_500 }));
    expect(where().some(([x, z]) => x === 0 && z === 6)).toBe(false);
  });

  it("glows only until it is used, softly for the house's own things", () => {
    const state = led({ touchedTree: true });
    const look = (id: string, over: Partial<PlayState> = {}) => {
      const index = things.findIndex((thing) => thing.id === id);
      return lookOf(
        { ...state, ...over },
        {
          at: things[index] ?? places.tree,
          pull: 0,
          reach: 1,
          target: { index, kind: "thing" },
        },
        null,
      );
    };
    expect(look("globe")?.power).toBeLessThan(0.5);
    expect(look("globe", { thingsTouched: things.map(() => true) })).toBeNull();
    const kinds = new Map(
      candidatesOf({
        ...state,
        party: ["zora", "ali", "kai"],
        cluesSeen: state.cluesSeen.map(() => true),
        greys: state.greys.map((grey, k) => ({
          ...grey,
          seen: true,
          thread: k === 0 ? (1 as const) : grey.thread,
        })),
      }).map((candidate) => [candidate.target.kind, candidate] as const),
    );
    const of = (kind: string, over: Partial<PlayState> = {}) => {
      const candidate = kinds.get(kind as "bed");
      if (candidate === undefined) throw new Error(`no ${kind}`);
      return lookOf({ ...state, ...over }, candidate, null);
    };
    expect(of("grey")).toBeNull();
    expect(of("family")?.tint).toEqual(of("bed")?.tint);
    expect(of("thread")?.tint).toEqual(of("relic")?.tint);
    expect(of("lamp")).not.toBeNull();
    expect(of("lamp", { lamps: lamps.map(() => true) })).toBeNull();
    expect(of("mirror")).not.toBeNull();
    expect(
      of("mirror", { mirrorsUsed: state.mirrorsUsed.map(() => true) }),
    ).toBeNull();
    const [tree] = candidatesOf(state);
    if (tree === undefined) throw new Error("no tree");
    // Once woken it is only the goal again when it is.
    expect(lookOf(state, tree, null)).toBeNull();
    expect(lookOf(state, tree, places.tree)?.power).toBe(1);
  });

  it("has its prompt hang over it: over a head, over a low thing, by the hand on the tree", () => {
    const over = (state: PlayState): Vector3 => {
      const aim = aimOf(state);
      if (aim === null) throw new Error("nothing in reach");
      return hangingOver(aim);
    };
    expect(over(led({ x: 0, z: 4_600 })).y).toBeCloseTo(1.75);
    const zora = over(at(led(), familySpots.zora));
    const ali = over(at(led(), familySpots.ali));
    expect(ali.y).toBeCloseTo(2.15);
    expect([ali.x, ali.z]).toEqual([
      familySpots.ali.x / 1000,
      familySpots.ali.z / 1000,
    ]);
    expect(zora.y).toBeLessThan(2.15);
    const seen = led({ cluesSeen: led().cluesSeen.map(() => true) });
    const clue = {
      ...seen,
      clueAt: seen.clueAt.map(() => 0),
      x: -2_000,
      z: 7_700,
    };
    expect(over(clue).y).toBeCloseTo(0.7);
    const grey = { at: { x: 0, z: 9_000 }, pull: 0, reach: 1 };
    expect(
      hangingOver({ ...grey, target: { index: 0, kind: "grey" } }).y,
    ).toBeCloseTo(1.8);
    expect(
      hangingOver({ ...grey, target: { index: 0, kind: "lamp" } }).y,
    ).toBeCloseTo(1.5);
  });
});

describe("the camera, when the ground shakes", () => {
  it("shakes with it, and is still again in a while", () => {
    const camera = new PerspectiveCamera();
    const rig = createCameraRig();
    const show = () => {
      rig.update({
        camera,
        dt: 1 / 30,
        focus: null,
        group: [],
        hands: null,
        intent: "follow",
        lead: { at: new Vector3(0, 0, 9), height: 1.5, yaw: 0 },
        walls: [],
      } as unknown as Parameters<typeof rig.update>[0]);
      return camera.position.clone();
    };
    for (let k = 0; k < 90; k += 1) show();
    const still = show();
    expect(show().distanceTo(still)).toBeLessThan(0.002);
    rig.shake(0.3);
    const most = Math.max(
      ...Array.from({ length: 10 }, () => show().distanceTo(still)),
    );
    expect(most).toBeGreaterThan(0.02);
    for (let k = 0; k < 90; k += 1) show();
    expect(show().distanceTo(still)).toBeLessThan(0.004);
  });
});
