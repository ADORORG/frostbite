import { type PerspectiveCamera, Vector3 } from "three";

import type { Box } from "../rules/geometry.ts";
import { pulledIn, roomFor, swingFor } from "./camera-room.ts";

export { gates, inside, propBetween, pulledIn } from "./camera-room.ts";

// A camera that knows the dragon: it circles the dragon on springs (round it, out from it, up above it), never cutting through it, toward
// the shot the moment asks for. It follows close behind, a little above the dragon's head, pulling back as it speeds up, its swing
// lagging the dragon's turn so a sharp turn shows the dragon's side for a beat; it stands in front as the dragon beams in; when the
// dragon is left standing it comes slowly round to the front, low and close, to watch its idles (to whichever side has room); it swings
// to the side while the dragon reaches into the shrine's nest, drops low behind it as the shrine comes down, and circles slowly round the
// hatching. It never leaves the halls: a shot that would put it through a wall, a shut gate or the vault is pulled in toward the dragon's
// head, walking out from it so it can never end up in the room beyond a wall.
export type Shot =
  | "arrive"
  | "beside"
  | "follow"
  | "idle"
  | "nest"
  | "collapse"
  | "hatch"
  | "over"
  | "faint";

export interface CameraRig {
  // Moves the camera on by `dt` seconds toward the shot for a dragon at `at` (metres) facing `yaw` (radians, 0 north, clockwise),
  // keeping it west of `fence` (an x in metres: the collapse's front, or the rubble sealing the way back).
  update(
    camera: PerspectiveCamera,
    shot: Shot,
    at: Vector3,
    yaw: number,
    dt: number,
    time: number,
    shake: number,
    fence?: number,
    speed?: number,
    shut?: readonly Box[],
  ): void;
  // Swings it round behind the dragon at once, for a moment (the dragon has been turned about).
  hurry(): void;
  // The way the camera looks across the ground, for steering by the screen.
  forward(): { readonly x: number; readonly z: number };
}

// Where the camera sits for a shot: how far round from behind the dragon (radians), how far out, how high, and how far ahead of the
// dragon it looks.
export interface Framing {
  readonly round: number;
  readonly out: number;
  readonly up: number;
  readonly ahead: number;
}

export const framings: Readonly<Record<Shot, Framing>> = {
  arrive: { ahead: 0, out: 2.6, round: Math.PI - 0.25, up: 1.05 },
  collapse: { ahead: 2.5, out: 4.3, round: 0, up: 1.3 },
  // Beside something as big as a house, from far enough back to see it.
  beside: { ahead: 1.4, out: 5.6, round: 0, up: 1 },
  follow: { ahead: 1.2, out: 2.6, round: 0, up: 1.42 },
  idle: { ahead: 0, out: 2.05, round: Math.PI - 0.55, up: 1.02 },
  hatch: { ahead: 0, out: 3.4, round: 0, up: 1.5 },
  nest: { ahead: 1, out: 2.6, round: 1.1, up: 1.6 },
  over: { ahead: 0, out: 5, round: 0.6, up: 3.2 },
  // Close and low by its head, as it lies down and its eyes close.
  faint: { ahead: 0, out: 1.45, round: Math.PI - 0.75, up: 0.42 },
};

const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

const tau = Math.PI * 2;
const wrap = (angle: number): number =>
  ((((angle + Math.PI) % tau) + tau) % tau) - Math.PI;

export function createCameraRig(): CameraRig {
  const position = new Vector3();
  const target = new Vector3();
  const look = new Vector3();
  const want = new Vector3();
  let started = false;
  // The dragon's yaw as the camera follows it (lagging), and the camera's place round it.
  let lag = 0;
  let round = 0;
  let out = 3.6;
  let up = 1.9;
  let ahead = 1.6;
  // Which side of the dragon's face the idle shot stands (1 its left, -1 its right), chosen once each time it settles.
  let side = 1;
  let settled = false;
  // How far it has swung aside for want of room behind the dragon.
  let swung = 0;
  const anchor = new Vector3();
  let hurried = 0;
  return {
    hurry() {
      hurried = 0.7;
    },
    forward() {
      const x = target.x - position.x;
      const z = target.z - position.z;
      const length = Math.hypot(x, z) || 1;
      return { x: x / length, z: z / length };
    },
    update(
      camera,
      shot,
      at,
      yaw,
      dt,
      time,
      shake,
      fence = Number.POSITIVE_INFINITY,
      speed = 0,
      shut = [],
    ) {
      const framing = framings[shot];
      const step = started ? dt : 10;
      lag = wrap(
        lag +
          wrap(yaw - lag) *
            ease(hurried > 0 ? 9 : shot === "follow" ? 2.1 : 4, step),
      );
      hurried = Math.max(0, hurried - step);
      const close = shot === "idle" || shot === "faint";
      if (close && !settled) side = roomFor(at, lag, framing, fence, shut);
      settled = close;
      const wanted =
        shot === "hatch"
          ? time * 0.15
          : close
            ? Math.PI - side * (Math.PI - framing.round)
            : framing.round;
      round = wrap(
        round +
          wrap(wanted - round) *
            ease(shot === "arrive" ? 1.4 : close ? 0.9 : 2.6, step),
      );
      const far = shot === "follow" ? Math.min(0.7, speed * 0.13) : 0;
      out += (framing.out + far - out) * ease(2.2, step);
      up += (framing.up - up) * ease(2.2, step);
      ahead += (framing.ahead - ahead) * ease(2.2, step);
      started = true;
      // Behind the dragon is the way it faces, turned half round.
      const stand = (aside: number, into = new Vector3()): Vector3 => {
        const around = lag + Math.PI + round + aside;
        return into.set(
          at.x + Math.sin(around) * out,
          at.y + up,
          at.z - Math.cos(around) * out,
        );
      };
      anchor.set(at.x, at.y + 0.9, at.z);
      const aside =
        shot === "follow" || shot === "idle"
          ? swingFor(anchor, stand, swung, fence, shut, close)
          : 0;
      swung += (aside - swung) * ease(3.2, step);
      stand(swung, want);
      look.set(
        at.x + Math.sin(lag) * ahead,
        at.y +
          (shot === "faint"
            ? 0.3
            : shot === "beside"
              ? 2.35
              : shot === "idle" || shot === "arrive"
                ? 0.62
                : 0.72),
        at.z - Math.cos(lag) * ahead,
      );
      // Everything is measured out from the dragon's head, which is always inside the halls. Where a wall would put the camera on top of
      // the dragon, it rises instead and looks down over it; and it never looks at a point beyond a wall.
      const first = pulledIn(anchor, want, fence, shut);
      const kept =
        first.distanceTo(anchor) / Math.max(0.001, want.distanceTo(anchor));
      if (kept < 0.85) want.y += (0.85 - kept) * 3.4;
      position.copy(pulledIn(anchor, want, fence, shut));
      const off = Math.hypot(position.x - at.x, position.z - at.z);
      if (off < 0.95 && shot !== "faint")
        position.y = Math.max(position.y, at.y + 1.45 + (0.95 - off) * 0.7);
      target.copy(pulledIn(anchor, look, fence, shut));
      camera.position.copy(position);
      if (shake > 0)
        camera.position.add(
          want.set(
            Math.sin(time * 61) * shake,
            Math.sin(time * 47) * shake,
            Math.sin(time * 53) * shake * 0.5,
          ),
        );
      camera.lookAt(target);
    },
  };
}
