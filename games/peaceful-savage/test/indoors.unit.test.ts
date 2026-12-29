import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { blocked } from "../src/rules/geometry.ts";
import { shell, walls } from "../src/rules/layout.ts";
import { bounds } from "../src/view/bounds.ts";
import {
  createCameraRig,
  type Intent,
  type Turned,
} from "../src/view/camera.ts";
import { ceilingAt, indoors, underCeiling } from "../src/view/ceiling.ts";
import { clearance } from "../src/view/clearance.ts";
import type { Placed } from "../src/view/family.ts";

// Everybody walking together, as at the loom.
const beside = (lead: Placed): Placed[] =>
  [
    [0.7, -0.25],
    [-0.7, -0.25],
    [-1.35, -0.7],
  ].map(([x = 0, z = 0]) => ({
    ...lead,
    at: lead.at.clone().add(new Vector3(x, 0, z)),
  }));

function filmed(lead: Placed, intent: Intent = "follow") {
  const camera = new PerspectiveCamera(50, 1.8, 0.05, 200);
  const rig = createCameraRig();
  return {
    camera,
    run(frames: number, turned: Turned | null = null, group = beside(lead)) {
      for (let k = 0; k < frames; k += 1)
        rig.update({
          camera,
          ceiling: ceilingAt,
          dt: 1 / 30,
          focus: null,
          framing: null,
          group,
          hands: null,
          inside: indoors(lead.at.x, lead.at.z),
          intent,
          lead,
          solid: shell,
          turned,
          walking: true,
          walls: bounds,
        });
      return camera.position;
    },
  };
}
const headOf = (lead: Placed): Vector3 =>
  lead.at.clone().add(new Vector3(0, lead.height * 0.9, 0));
const tipped = (over: number, near = 1, round = 0): Turned => ({
  held: true,
  near,
  over,
  round,
});

describe("the camera in the house", () => {
  it("knows how high each room is, and that there is nothing over the meadow", () => {
    expect(ceilingAt(0, -12)).toBe(Number.POSITIVE_INFINITY);
    expect(ceilingAt(5, 12)).toBe(3.5);
    expect(ceilingAt(0, 7)).toBeCloseTo(4.65);
    expect(ceilingAt(0, 7)).toBeGreaterThan(ceilingAt(2.6, 7));
    // The office is open to the roof.
    expect(ceilingAt(8, 3)).toBeGreaterThan(6);
    expect(indoors(5, 12)).toBe(true);
    expect(indoors(5, -2)).toBe(false);
  });

  it("comes in along its own line under a ceiling, and leaves alone what is under it already", () => {
    const head = new Vector3(5, 1.5, 12);
    const low = new Vector3(5, 2, 10);
    expect(underCeiling(low.clone(), head, ceilingAt)).toEqual(low);
    const high = underCeiling(new Vector3(5, 5.5, 9), head, ceilingAt);
    expect(high.y).toBeLessThanOrEqual(3.15 + 1e-9);
    expect(high.z).toBeGreaterThan(9);
  });

  it("is never over a ceiling or behind a wall, wherever they stand, whichever way they face and however it is tipped", () => {
    const bad: string[] = [];
    for (let x = -11.5; x <= 11.5; x += 1.15)
      for (let z = 0.6; z <= 13.6; z += 1.3) {
        if (
          blocked({ x: Math.round(x * 1000), z: Math.round(z * 1000) }, walls)
        )
          continue;
        for (const [k, over] of [0, 0.85, -0.32].entries()) {
          const lead: Placed = {
            at: new Vector3(x, 0, z),
            height: k === 1 ? 1.88 : 1.24,
            hero: "zora",
            yaw: x * 1.7 + z * 2.3 + k,
          };
          const at = filmed(lead).run(50, tipped(over, k === 1 ? 1.9 : 1));
          const through = clearance(headOf(lead), at, shell, 0);
          if (at.y > ceilingAt(at.x, at.z) - 0.2 || through < 1)
            bad.push(
              `${x.toFixed(1)},${z.toFixed(1)} tipped ${String(over)}: ${at
                .toArray()
                .map((n) => n.toFixed(1))
                .join()}`,
            );
        }
      }
    expect(bad).toEqual([]);
  }, 60_000);

  it("keeps to the room in every other shot of a moment that is played there", () => {
    const spots = [
      [5.2, 12],
      [-10, 11],
      [0, 9],
      [-4, 2],
      [10, 5],
    ] as const;
    for (const intent of [
      "breath",
      "dance",
      "group",
      "seat",
      "vision",
    ] as const)
      for (const [x, z] of spots)
        for (const over of [0, 0.85]) {
          const lead: Placed = {
            at: new Vector3(x, 0, z),
            height: 1.74,
            hero: "heerah",
            yaw: x + z,
          };
          const at = filmed(lead, intent).run(60, tipped(over));
          expect(at.y, intent).toBeLessThan(ceilingAt(at.x, at.z) - 0.2);
          expect(clearance(headOf(lead), at, shell, 0), intent).toBe(1);
        }
  });

  it("is held to the room on every frame of the way there too, in at the door and as the view is thrown over", () => {
    const lead: Placed = {
      at: new Vector3(1.2, 0, 10.3),
      height: 1.42,
      hero: "kai",
      yaw: Math.PI / 2,
    };
    const film = filmed(lead);
    film.run(60);
    let highest = Number.NEGATIVE_INFINITY;
    for (let k = 0; k < 90; k += 1) {
      lead.at.x += 0.05;
      const at = film.run(1, tipped(Math.min(0.85, k * 0.02), 1.6, k * 0.05));
      highest = Math.max(highest, at.y - ceilingAt(at.x, at.z));
      expect(clearance(headOf(lead), at, shell, 0)).toBe(1);
    }
    expect(highest).toBeLessThan(-0.2);
  });

  it("comes closer in a room than it stands out of doors, and never into the back of a head", () => {
    const at = (z: number): number => {
      const lead: Placed = {
        at: new Vector3(0, 0, z),
        height: 1.42,
        hero: "kai",
        yaw: 0,
      };
      return filmed(lead).run(90).distanceTo(headOf(lead));
    };
    const [inside, outside] = [at(10.4), at(-14)];
    expect(inside).toBeLessThan(2.4);
    expect(inside).toBeGreaterThan(1.2);
    expect(outside).toBeGreaterThan(inside * 1.6);
  });
});
