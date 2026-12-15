import { type PerspectiveCamera, Vector3 } from "three";

import { roomIds, rooms } from "../rules/level.ts";
import { fixedSolids } from "../rules/world.ts";
import { heights } from "./world/halls.ts";

// A camera that knows the dragon: it circles the dragon on springs (round it, out from it, up above it), never cutting through it, toward
// the shot the moment asks for. It follows close behind, a little above the dragon's head, pulling back as it speeds up, its swing
// lagging the dragon's turn so a sharp turn shows the dragon's side for a beat; it stands in front as the dragon beams in; when the
// dragon is left standing it comes slowly round to the front, low and close, to watch its idles (to whichever side has room); it swings
// to the side while the dragon reaches into the shrine's nest, drops low behind it as the shrine comes down, and circles slowly round the
// hatching. It never leaves the halls: a shot that would put it through a wall or the vault is pulled in toward the dragon.
export type Shot =
  "arrive" | "follow" | "idle" | "nest" | "collapse" | "hatch" | "over";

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
  ): void;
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
  follow: { ahead: 1.2, out: 2.6, round: 0, up: 1.42 },
  idle: { ahead: 0, out: 2.05, round: Math.PI - 0.55, up: 1.02 },
  hatch: { ahead: 0, out: 3.4, round: 0, up: 1.5 },
  nest: { ahead: 1, out: 2.6, round: 1.1, up: 1.6 },
  over: { ahead: 0, out: 5, round: 0.6, up: 3.2 },
};

const margin = 0.35;

// Whether a point (metres) is inside the halls, clear of the walls and under the vault.
export function inside(
  point: Vector3,
  fence = Number.POSITIVE_INFINITY,
): boolean {
  if (point.x >= fence) return false;
  return roomIds.some((id) => {
    const room = rooms[id];
    const top = id === "outside" ? 40 : heights[id] - 0.35;
    return (
      point.x > room.x0 / 1000 + margin &&
      point.x < room.x1 / 1000 - margin &&
      point.z > room.z0 / 1000 + margin &&
      point.z < room.z1 / 1000 - margin &&
      point.y < top
    );
  });
}

// The furthest point from `look` toward `want` that stays inside the halls.
export function pulledIn(
  look: Vector3,
  want: Vector3,
  fence = Number.POSITIVE_INFINITY,
): Vector3 {
  if (inside(want, fence)) return want;
  let low = 0;
  let high = 1;
  const probe = new Vector3();
  for (let i = 0; i < 10; i += 1) {
    const mid = (low + high) / 2;
    probe.copy(look).lerp(want, mid);
    if (inside(probe, fence)) low = mid;
    else high = mid;
  }
  return look.clone().lerp(want, low * 0.92);
}

const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

// Whether something solid standing in the halls (a pillar, a brazier, a rune stone, a pedestal, the nest, the incubator) is between two
// points, seen from above.
export function propBetween(from: Vector3, to: Vector3): boolean {
  return fixedSolids.some((solid) => {
    const x0 = solid.x0 / 1000 - 0.08;
    const x1 = solid.x1 / 1000 + 0.08;
    const z0 = solid.z0 / 1000 - 0.08;
    const z1 = solid.z1 / 1000 + 0.08;
    let enter = 0;
    let leave = 1;
    for (const [start, end, low, high] of [
      [from.x, to.x, x0, x1],
      [from.z, to.z, z0, z1],
    ] as const) {
      const span = end - start;
      if (Math.abs(span) < 1e-9) {
        if (start < low || start > high) return false;
        continue;
      }
      const a = (low - start) / span;
      const b = (high - start) / span;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    return enter <= leave;
  });
}

// Which side of the dragon's face has more room for the idle shot (and no prop in the way): 1 for its left, -1 for its right.
function roomFor(
  at: Vector3,
  yaw: number,
  framing: Framing,
  fence: number,
): number {
  const anchor = new Vector3(at.x, at.y + 0.9, at.z);
  const room = (sign: number): number => {
    const around = yaw + Math.PI + Math.PI - sign * (Math.PI - framing.round);
    const want = new Vector3(
      at.x + Math.sin(around) * framing.out,
      at.y + framing.up,
      at.z - Math.cos(around) * framing.out,
    );
    const seen = pulledIn(anchor, want, fence);
    return seen.distanceTo(anchor) - (propBetween(seen, anchor) ? 3 : 0);
  };
  return room(1) >= room(-1) - 0.05 ? 1 : -1;
}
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
  return {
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
    ) {
      const framing = framings[shot];
      const step = started ? dt : 10;
      lag = wrap(
        lag + wrap(yaw - lag) * ease(shot === "follow" ? 2.1 : 4, step),
      );
      if (shot === "idle" && !settled) side = roomFor(at, lag, framing, fence);
      settled = shot === "idle";
      const wanted =
        shot === "hatch"
          ? time * 0.15
          : shot === "idle"
            ? Math.PI - side * (Math.PI - framing.round)
            : framing.round;
      round = wrap(
        round +
          wrap(wanted - round) *
            ease(shot === "arrive" ? 1.4 : shot === "idle" ? 0.9 : 2.6, step),
      );
      const far = shot === "follow" ? Math.min(0.7, speed * 0.13) : 0;
      out += (framing.out + far - out) * ease(2.2, step);
      up += (framing.up - up) * ease(2.2, step);
      ahead += (framing.ahead - ahead) * ease(2.2, step);
      started = true;
      // Behind the dragon is the way it faces, turned half round.
      const around = lag + Math.PI + round;
      want.set(
        at.x + Math.sin(around) * out,
        at.y + up,
        at.z - Math.cos(around) * out,
      );
      look.set(
        at.x + Math.sin(lag) * ahead,
        at.y + (shot === "idle" || shot === "arrive" ? 0.62 : 0.72),
        at.z - Math.cos(lag) * ahead,
      );
      // Where a wall would put the camera on top of the dragon, it rises instead and looks down over it.
      const anchor = look.clone().setY(at.y + 0.9);
      const first = pulledIn(anchor, want, fence);
      const kept =
        first.distanceTo(anchor) / Math.max(0.001, want.distanceTo(anchor));
      if (kept < 0.85) want.y += (0.85 - kept) * 3.4;
      position.copy(pulledIn(anchor, want, fence));
      target.copy(look);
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
