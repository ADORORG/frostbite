import { Vector3 } from "three";

import { event, mode, type MatchState } from "../rules/match/types.ts";
import type { Shot } from "./camera.ts";

// The take-down view. Whenever someone is being counted down in a pin, the camera flies in low and close on the face of the one on top
// bearing down, the one on the mat straining under them, and cuts to a new angle on each count as it pushes in nearer. When the one
// underneath kicks out and throws them off, it cuts to their face from above; when the three lands it holds on the winner's. Then, a
// moment later, it hands back to the ring. The match itself runs slow the whole while (`app-slowmo.ts`), so every look can be read.

// Seconds the camera stays on their faces after the pin is over.
export const holdAfter = 1.6;

export interface Takedown {
  // The shot for this frame, from the match and the heads of everyone in it (by their place in the match: where each is, and the way
  // its face looks), or none.
  frame(
    match: MatchState,
    heads: readonly (Vector3 | undefined)[],
    faces: readonly (Vector3 | undefined)[],
    time: number,
  ): Shot | null;
  // An event the rules coded: each count pushes in; a kick-out or the three holds the shot.
  land(code: number, time: number): void;
}

const upward = new Vector3(0, 1, 0);

export function createTakedown(): Takedown {
  let pinned = -1;
  let pinner = -1;
  let counted = 0;
  let over = false;
  let kicked = false;
  let until = -9;
  const down = new Vector3();
  const top = new Vector3();
  return {
    frame(match, heads, faces, time) {
      const now = match.wrestlers.findIndex((w) => w.mode === mode.pinned);
      if (now >= 0) {
        if (pinned < 0 || over) counted = 0;
        pinned = now;
        pinner = match.wrestlers[now]?.other ?? -1;
        over = false;
        until = time + holdAfter;
      } else if (pinned >= 0 && !over) over = true;
      if (pinned < 0 || time > until) {
        pinned = -1;
        return null;
      }
      down.copy(heads[pinned] ?? down);
      top.copy(heads[pinner] ?? top);
      const push = over ? 1 : counted / 3;
      if (over && kicked) {
        // Over the face of the one who kicked out, a little beyond their head and to the side away from the referee (who kneels at
        // their right), at a set height: looking down past the arm flat on the mat while they lie, and up at them as they rise.
        const body = match.wrestlers[pinned];
        const headward = down
          .clone()
          .sub(new Vector3((body?.x ?? 0) / 1_000, 0, (body?.z ?? 0) / 1_000))
          .setY(0);
        if (headward.lengthSq() > 1e-4) headward.normalize();
        const across = new Vector3(-headward.z, 0, headward.x);
        if (across.x * 0.9 + across.z * 0.5 > 0) across.negate();
        return {
          fov: 34,
          from: down
            .clone()
            .setY(1.15)
            .addScaledVector(across, 0.9)
            .addScaledVector(headward, 0.3),
          kind: "fly",
          look: down,
          rate: 9,
        };
      }
      // In front of the face of the one on top, a little off to the side away from the referee (who kneels at the pinned one's right),
      // swinging to a new angle on each count.
      const toward = (faces[pinner] ?? new Vector3(0, 0, 1)).clone().setY(0);
      if (toward.lengthSq() < 1e-4) toward.set(0, 0, 1);
      toward.normalize();
      const side = new Vector3(-toward.z, 0, toward.x);
      if (side.x * 0.9 + side.z * 0.5 > 0) side.negate();
      toward
        .addScaledVector(side, 0.45)
        .normalize()
        .applyAxisAngle(
          upward,
          (counted % 2 === 0 ? 0.3 : -0.3) + Math.sin(time * 0.3) * 0.12,
        );
      return {
        fov: 34,
        from: top
          .clone()
          .addScaledVector(toward, 2 - 0.8 * push)
          .add(new Vector3(0, 0.2 + 0.2 * (1 - push), 0)),
        kind: "fly",
        // (A little down from their face to the other's; never so far, once they are up, as to lose it.)
        look: top
          .clone()
          .add(down.clone().sub(top).multiplyScalar(0.2).clampLength(0, 0.12)),
        rate: 9,
      };
    },
    land(code, time) {
      const kind = Math.floor(code / 16);
      if (kind >= event.count1 && kind <= event.count3)
        counted = kind - event.count1 + 1;
      if ((kind === event.kickout || kind === event.count3) && pinned >= 0) {
        over = true;
        kicked = kind === event.kickout;
        until = time + holdAfter;
      }
    },
  };
}
