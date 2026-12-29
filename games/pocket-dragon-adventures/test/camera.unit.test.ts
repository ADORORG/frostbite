import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { shrineGate } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import {
  createCameraRig,
  gates,
  inside,
  pulledIn,
  type Shot,
} from "../src/view/camera.ts";

// The camera never ends up behind a wall: it measures out from the dragon's head, walks out in short steps, stops at the first wall or
// shut gate, and never looks through one either.

const shots: readonly Shot[] = [
  "arrive",
  "follow",
  "idle",
  "faint",
  "nest",
  "collapse",
  "over",
];

describe("the camera keeps to the dragon's side of every wall", () => {
  it("stops at the wall rather than jumping into the room beyond", () => {
    // In the Crossing's west side, looking west across solid rock toward the Rune Gallery's far end.
    const head = new Vector3(-5.6, 0.9, -15);
    const beyond = new Vector3(-12, 1.4, -20);
    expect(inside(beyond)).toBe(true);
    const kept = pulledIn(head, beyond);
    expect(kept.x).toBeGreaterThan(-6);
    expect(inside(kept)).toBe(true);
    // Where the way is clear it goes all the way.
    const clear = new Vector3(0, 1.4, -20);
    expect(pulledIn(head, clear).distanceTo(clear)).toBeLessThan(1e-9);
  });

  it("keeps to its own side of a shut gate", () => {
    const shut = gates(startRun(1));
    expect(shut).toContain(shrineGate);
    const south = new Vector3(0, 1, -24);
    const north = new Vector3(0, 1.4, -28);
    expect(inside(north)).toBe(true);
    expect(inside(new Vector3(0, 1, -26), Number.POSITIVE_INFINITY, shut)).toBe(
      false,
    );
    expect(
      pulledIn(south, north, Number.POSITIVE_INFINITY, shut).z,
    ).toBeGreaterThan(-25.4);
    expect(pulledIn(south, north).z).toBeCloseTo(-28);
  });

  it("stays inside the halls for every shot, with the dragon facing straight into walls and gates", () => {
    const shut = gates(startRun(1));
    const camera = new PerspectiveCamera();
    // Up against walls (each of the sixteen ways), in a narrow neck, before the shrine gate, by the vines, in a corner.
    const spots = [
      new Vector3(-5.65, 0, -15),
      new Vector3(1.45, 0, -10),
      new Vector3(0, 0, -24.9),
      new Vector3(9, 0, -20),
      new Vector3(3.65, 0, 7.65),
      new Vector3(-37, 0, -22),
    ];
    for (const at of spots)
      for (const shot of shots)
        for (let way = 0; way < 16; way += 1) {
          const rig = createCameraRig();
          const yaw = (way / 16) * Math.PI * 2;
          for (let frame = 0; frame < 40; frame += 1)
            rig.update(
              camera,
              shot,
              at,
              yaw,
              1 / 30,
              frame / 30,
              0,
              undefined,
              0,
              shut,
            );
          const seen = camera.position;
          const head = new Vector3(at.x, at.y + 0.9, at.z);
          // Inside the halls, and reached from the head without crossing a wall or a gate.
          expect(
            inside(seen, Number.POSITIVE_INFINITY, shut) ||
              seen.distanceTo(head) < 0.05,
          ).toBe(true);
          expect(
            pulledIn(head, seen, Number.POSITIVE_INFINITY, shut).distanceTo(
              seen,
            ),
          ).toBeLessThan(0.06);
        }
  });
});
