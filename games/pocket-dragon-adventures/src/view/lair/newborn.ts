import { sockets } from "../../rules/places.ts";
import type { PlayState } from "../../rules/types.ts";
import { ease } from "../beast/stance.ts";
import type { Over } from "../cast/runner.ts";
import { metres } from "./build.ts";
import { babySeconds, hatchBeats, openFor } from "./stone-times.ts";

// The hatchlings out of the coloured stones: a head up over the broken edge, a leap out over it, a look round, and a cheer with the others;
// then they are off after the dragon with the rest.
export interface Newborn {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  // Which way it faces (radians, 0 along +z).
  readonly facing: number;
  readonly over: Over;
}

const peeks = 0.3;
const leaps = 0.62;
const stands = 1.45;
// How near one another they come for the cheer, against how far apart they hatched.
const gathered = 0.36;
const middle = metres(sockets[1]?.x ?? 0);

// Where the one out of stone `k` is while they hatch; "gone" while it is not out (or there is none yet), "off" once it runs with the rest.
export function newborn(
  state: PlayState,
  alpha: number,
  k: number,
  time: number,
): Newborn | "gone" | "off" {
  const stones = state.lair?.stones ?? null;
  if (stones === null || stones.born < 0) return "gone";
  const s = babySeconds(state, alpha);
  if (s === null || s >= hatchBeats.runs + 0.12 * k) return "off";
  const open = openFor(s, k);
  if (open < 0) return "gone";
  const socket = sockets[stones.pattern.indexOf(k)] ?? { x: 0, z: 0 };
  const [x, z] = [metres(socket.x), metres(socket.z)];
  if (open < peeks)
    return {
      facing: 0,
      over: { fright: 1 - open / peeks },
      x,
      y: 0.1 + 0.5 * ease(open / peeks),
      z,
    };
  const leap = (open - peeks) / leaps;
  if (leap < 1)
    return {
      facing: 0,
      over: { hop: leap },
      x,
      y: 0.6 * (1 - leap) + 1.15 * Math.sin(leap * Math.PI) ** 0.9,
      z: z + stands * leap,
    };
  // A look to either side; over to the others; and then up and down for joy, each to its own time.
  const since = open - peeks - leaps;
  const goes = ease((since - 0.35) / 1.1);
  const along = middle + (x - middle) * gathered;
  const away = Math.sign(along - x) * (Math.PI / 2) * Math.sin(goes * Math.PI);
  const joy = ease((s - hatchBeats.cheer) / 0.4);
  const beat = (s * (1.75 + 0.13 * k) + k * 0.3) % 1;
  return {
    facing:
      away +
      0.75 * Math.sin(since * 2.6 + k) * (1 - joy) +
      0.2 * Math.sin(time * 5 + k) * joy,
    over: joy > 0 ? { hop: beat } : {},
    x: x + (along - x) * goes,
    y: joy * 0.42 * Math.sin(beat * Math.PI),
    z: z + stands,
  };
}
