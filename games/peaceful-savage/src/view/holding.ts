import { Vector3 } from "three";

import { walls } from "../rules/layout.ts";
import type { Character } from "./body/character.ts";
import { both, hand } from "./body/keys.ts";
import { clearance } from "./clearance.ts";
import type { Shown } from "./family-seat.ts";
import type { Closely, Look } from "./reading.ts";
import { groundAt } from "./world/ground.ts";
import { page } from "./book/open-book.ts";

// The lead holding something up to look at it: turned to where there is room and light, their two hands under it.

// Where it is held, before the eyes: how far ahead of the face, and how far under it (metres).
export const heldAhead = 0.7;
export const heldUnder = 0.2;
export const eyesAhead = 0.2;

// The way to turn: from the shelves, out into the room; with anything else, the way they face, or the nearest way with room before them.
export function roomToRead(
  here: Vector3,
  kind: Closely["kind"],
  facing: number,
): number {
  if (kind === "book") return Math.PI;
  const eye = here.clone().setY(1.4);
  const roomAt = (yaw: number): number =>
    clearance(
      eye,
      eye
        .clone()
        .add(new Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(1.4)),
      walls,
      0.12,
    );
  return [0, 0.6, -0.6, 1.2, -1.2, 2, -2, Math.PI]
    .map((off) => facing + off)
    .reduce((best, yaw) => (roomAt(yaw) > roomAt(best) + 0.05 ? yaw : best));
}

const arms = both({
  ...hand(0.35, 0.3),
  "arm.front": 0.85,
  "arm.side": 0.18,
  elbow: 1.35,
});

export function holding(standing: Shown, look: Look, yaw: number): Shown {
  const half = look.at.kind === "relic" ? 0.12 : page.wide + 0.01;
  return {
    ...standing,
    acting: { arms: true, expression: "calm", pose: arms },
    after(one: Character) {
      // Each hand at its own side of it, a little under its middle.
      const ahead = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const left = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const middle = one.root.localToWorld(
        standing.to
          .clone()
          .setY(
            groundAt(standing.to.x, standing.to.z) +
              one.height * 0.9 -
              heldUnder -
              0.12,
          )
          .addScaledVector(ahead, heldAhead - 0.05),
      );
      if (look.near < 0.4) return;
      for (const side of ["L", "R"] as const)
        one.reach(
          side,
          middle.clone().addScaledVector(left, side === "L" ? half : -half),
          new Vector3(0, -1, 0).addScaledVector(
            left,
            side === "L" ? 0.5 : -0.5,
          ),
        );
    },
    still: true,
    yaw,
  };
}
