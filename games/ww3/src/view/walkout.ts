import { Vector3 } from "three";

import { ramp } from "../rules/road/walkout.ts";
import { ringCentres } from "./arena/layout.ts";
import type { Act } from "./body/animate.ts";
import type { Shot } from "./camera.ts";
import { danceAt } from "./dances.ts";
import type { Scene3 } from "./scene3.ts";
import type { Place } from "./solos.ts";

// The walkout on screen: the player's wrestler on the way down to the ring (in the arena for the main event, or through the park to the
// outdoor rings before then), walking while the stick is held, striking the pose of each button pressed on the beat (Strike a flex,
// Grapple a point to the crowd), and dancing when they stop for Special. The rules move them
// on thirty times a second; the picture eases toward where they are.

const [ringX, ringZ] = ringCentres[0] ?? [0, 0];
// The way down: from the back of the crowd, down the aisle, to the ring's apron.
const path: readonly (readonly [number, number])[] = [
  [5, 12],
  [3.3, 7.9],
  [ringX + 1.4, ringZ + 2],
];
const legs = path.slice(1).map((to, at) => {
  const from = path[at] ?? to;
  return { from, length: Math.hypot(to[0] - from[0], to[1] - from[1]), to };
});
const length = legs.reduce((sum, leg) => sum + leg.length, 0);

export function walkoutPoint(at: number): readonly [number, number, number] {
  let left = (Math.max(0, Math.min(ramp, at)) / ramp) * length;
  for (const leg of legs) {
    if (left <= leg.length || leg === legs.at(-1)) {
      const f = leg.length > 0 ? Math.min(1, left / leg.length) : 1;
      const x = leg.from[0] + (leg.to[0] - leg.from[0]) * f;
      const z = leg.from[1] + (leg.to[1] - leg.from[1]) * f;
      return [
        x,
        z,
        Math.atan2(leg.to[0] - leg.from[0], leg.to[1] - leg.from[1]),
      ];
    }
    left -= leg.length;
  }
  return [ringX, ringZ, Math.PI];
}

let shown = -1;
let then = 0;

export function walkingOut(
  now: Extract<Scene3, { kind: "walkout" }>,
  place: Place,
  time: number,
): Shot {
  const dt = Math.max(0, Math.min(0.1, time - then));
  then = time;
  shown =
    shown < 0 || Math.abs(now.at - shown) > 300
      ? now.at
      : shown + (now.at - shown) * Math.min(1, dt * 12);
  const [x, z, heading] = walkoutPoint(shown);
  const since = time - now.moved;
  const posing = since >= 0 && since < 0.45;
  const dance = now.dancing
    ? danceAt(now.fighter % 69, time - now.moved)
    : null;
  const act: Act =
    dance !== null
      ? dance.act
      : posing && now.move === 0
        ? { pose: "flex", snap: 0.5 }
        : posing && now.move === 1
          ? { pose: "point", snap: 0.5 }
          : now.walking
            ? { gait: 1, pose: "stand" }
            : { pose: "stand" };
  place(act, x + (dance?.shift ?? 0), z, dance?.turn ?? 0, heading);
  // Walking backward in front of them, a little above head height, so the face, the moves and the crowd behind are all in the picture.
  const ahead = new Vector3(Math.sin(heading), 0, Math.cos(heading));
  return {
    at: new Vector3(x, 0, z),
    back: 4.8,
    from: ahead,
    kind: "follow",
    lead: new Vector3(0, 0, 0),
    up: 2.3,
  };
}
