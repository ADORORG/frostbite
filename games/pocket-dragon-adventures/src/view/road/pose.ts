import { ticksPerSecond } from "../../rules/constants.ts";
import { kartHop } from "../../rules/chase.ts";
import { arriveMoment, inMoment, kartMoment } from "../../rules/moments.ts";
import { roadLong, roadStart, roadX, zoneStarts } from "../../rules/road.ts";
import type { PlayState } from "../../rules/types.ts";
import { ease } from "../beast/stance.ts";

// Where the go-kart is and how it lies on the road, on any frame, worked out from the run alone (so the kart, the dragon in it and the camera
// behind it all agree). The road rises and falls as it goes, which only shows: the rules' road is flat.
const metres = (mm: number): number => mm / 1000;
export const long = metres(roadLong);

// How high the road is, `s` metres along; level where it starts and at the Lair.
export function hill(s: number): number {
  const ends =
    Math.min(1, Math.max(0, s / 60)) *
    Math.min(1, Math.max(0, (long - s) / 90));
  return (
    ends *
    (2.6 * Math.sin(s * 0.021) +
      1.5 * Math.sin(s * 0.047 + 1) +
      0.5 * Math.sin(s * 0.13))
  );
}
// The middle of the road, as the rules have it (metres), and its world place.
export const middleAt = (s: number): number => metres(roadX(s * 1000));
export const worldZ = (s: number): number => metres(roadStart) - s;
export const slopeAt = (s: number): number =>
  (middleAt(s + 1.5) - middleAt(s - 1.5)) / 3;

export interface KartPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  // The way it points (radians clockwise from north), its nose up or down, and its lean to its right.
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly s: number;
  readonly speed: number;
  readonly drift: number;
  // How high it is off the ground.
  readonly high: number;
  // How the dragon stands to it: 0 on the ground beside it, 1 in the seat; and seconds into the scene it gets in in (large after).
  readonly seated: number;
  readonly scene: number;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const hopIn = { from: 2.1, long: 0.62 } as const;

export function kartPose(
  state: PlayState,
  previous: PlayState,
  alpha: number,
  time: number,
): KartPose | null {
  const { chase } = state;
  if (state.phase !== "chase" || chase === null) return null;
  const before =
    previous.chase !== null && Math.abs(chase.s - previous.chase.s) < 4_000
      ? previous.chase
      : chase;
  const s = metres(mix(before.s, chase.s, alpha));
  const off = metres(mix(before.x, chase.x, alpha));
  const drift = mix(before.drift, chase.drift, alpha);
  const speed = mix(before.speed, chase.speed, alpha);
  const film = state.moment === kartMoment && inMoment(state);
  const scene = film
    ? (state.tick - state.momentAt + alpha) / ticksPerSecond
    : 99;
  const spun =
    chase.spin > 0 ? (1 - (chase.spin - alpha) / 30) * Math.PI * 4 : 0;
  const up =
    state.airborne > 0
      ? Math.sin(
          Math.PI * Math.min(1, (kartHop - state.airborne + alpha) / kartHop),
        ) * 0.95
      : 0;
  // The engine shakes it standing, the road as it goes.
  const rattle = film ? (scene > 3 ? 1.6 : 0.5 + 0.5 * Math.sin(scene * 9)) : 1;
  const bump =
    0.006 * rattle * Math.sin(time * 61) +
    (speed / 800) * 0.012 * Math.sin(s * 5.1) * Math.sin(s * 1.7);
  const rise = Math.atan((hill(s + 1) - hill(s - 1)) / 2);
  return {
    drift,
    high: up,
    pitch:
      rise +
      bump * 1.5 +
      (up > 0
        ? 0.16 * Math.cos((Math.PI * (kartHop - state.airborne)) / kartHop)
        : 0),
    roll: Math.max(-0.16, Math.min(0.16, -drift * 0.0006)) + bump,
    s,
    scene,
    seated: film ? ease((scene - hopIn.from) / hopIn.long) : 1,
    speed,
    x: middleAt(s) + off,
    y: hill(s) + up + Math.abs(bump),
    yaw:
      Math.atan(slopeAt(s)) +
      (speed > 60 ? Math.atan((drift * 1.7) / Math.max(300, speed)) : 0) +
      spun,
    z: worldZ(s),
  };
}

// The end of the road: the kart comes in at the Lair, locks its wheels, swings round and slides to a stop, `t` seconds in; and there it stays.
export const skidSeconds = 2.7;
export function skidPose(t: number): KartPose {
  const u = Math.max(0, Math.min(1, t / skidSeconds));
  const gone = 1 - (1 - u) ** 2.2;
  const speed = ((17 * 2.2 * (1 - u) ** 1.2) / skidSeconds) * 33;
  const swung = ease((u - 0.22) / 0.62);
  return {
    drift: u > 0.2 && u < 0.98 ? 260 : 0,
    high: 0,
    pitch:
      -0.05 * Math.sin(Math.PI * u) - 0.05 * Math.exp(-((t - 2.8) ** 2) * 9),
    roll: 0.12 * Math.sin(Math.PI * Math.min(1, u * 1.1)) * swung,
    s: 17 * gone,
    scene: 99,
    seated: 1,
    speed,
    x: -0.4 - 2.9 * swung,
    y: 0,
    yaw: -2.05 * swung,
    z: -287 - 17 * gone,
  };
}
export const arriveBeats = { ship: 3.3, walk: 6.3 } as const;
// Where the dragon sits at the wheel on any frame: on the road, or sliding in at the Lair; null when it is on its own feet.
export function wheelPose(
  state: PlayState,
  previous: PlayState,
  alpha: number,
  time: number,
): KartPose | null {
  if (state.phase !== "lair" || state.moment !== arriveMoment)
    return kartPose(state, previous, alpha, time);
  const s = (state.tick - state.momentAt + alpha) / ticksPerSecond;
  return inMoment(state) && s < arriveBeats.ship ? skidPose(s) : null;
}

// The weather `s` metres along: how much of each there is, one giving way to the next over forty metres.
export interface Sky {
  readonly dry: number;
  readonly rain: number;
  readonly sleet: number;
  readonly snow: number;
  readonly hail: number;
  readonly clear: number;
}
export function skyAt(state: PlayState, s: number): Sky {
  const now = { clear: 0, dry: 0, hail: 0, rain: 0, sleet: 0, snow: 0 };
  const list = state.chase?.course.weathers ?? ["dry"];
  zoneStarts.forEach((start, k) => {
    const kind = list[k] ?? "clear";
    const from = metres(start);
    const to = metres(zoneStarts[k + 1] ?? roadLong + 200_000);
    const inn = k === 0 ? 1 : ease((s - from + 20) / 40);
    now[kind] += inn * (1 - ease((s - to + 20) / 40));
  });
  return now;
}
