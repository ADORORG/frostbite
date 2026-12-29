import { Vector3 } from "three";

import { roster } from "../roster/index.ts";
import { tallOf } from "./chase.ts";
import { floorOf } from "./scenes/cave-shape.ts";

// The way the opening flies down the old cave, on one clock: the camera, the spark ahead of it, and the six who stand along the way. It
// rushes from one to the next and all but stops before each, long enough to read a name; the spark gets there first, winds up round them
// from their boots to over their head, and is off again. It comes out near the cave's mouth at just the place and pace the Fate Gate's
// own flight (`gate-shots.ts`) goes on from, so the two are one shot.

// Who is in it, in the order they are billed (numbers in the roster). The one before last keeps their back turned: nobody has seen their
// face. The last are three at once: the HUSS triplets.
export const billed: readonly (readonly number[])[] = [
  [0],
  [126],
  [3],
  [1],
  [239],
  [232],
  [256, 257, 258],
];
export const turnedAway = 5;
export const presentsFor = 3.4;
export const cardFor = 3.2;
export const openingLength = presentsFor + cardFor * billed.length;

// Where they stand: so far apart down the way, turn and turn about on its two sides, each on a cut stone.
const first = 160;
const apart = 17;
const aside = 2.9;
export const stoneHigh = 0.42;
export interface Station {
  readonly fighters: readonly number[];
  readonly floor: number;
  readonly side: number;
  readonly tall: number;
  readonly x: number;
  readonly z: number;
}
// (Three together on a wider stone, the first out in front.)
export const places: readonly (readonly [number, number])[] = [
  [0, 0],
  [-0.95, -0.55],
  [0.95, -0.55],
];
export const stations: readonly Station[] = billed.map((fighters, at) => {
  const side = at % 2 === 0 ? 1 : -1;
  const [x, z] = [side * aside, first - at * apart];
  const tall = Math.max(...fighters.map(tallOf));
  return { fighters, floor: floorOf(x, z), side, tall, x, z };
});
export const coloursOf = ({ fighters }: Station): readonly string[] =>
  roster[fighters[0] ?? 0]?.look.colours ?? ["#ffd9a0", "#ff8a3a"];

export const ease = (t: number): number => {
  const f = Math.max(0, Math.min(1, t));
  return f * f * (3 - 2 * f);
};

// Which card is up at `t` seconds: 0 who presents it, 1 to 6 the wrestlers; and how far into it (0 to 1).
export const openingStage = (t: number): number =>
  t < presentsFor
    ? 0
    : Math.min(billed.length, 1 + Math.floor((t - presentsFor) / cardFor));
export function cardAt(t: number): { readonly at: number; readonly k: number } {
  const at = openingStage(t) - 1;
  if (at < 0) return { at, k: Math.max(0, t / presentsFor) };
  return { at, k: Math.min(1, (t - presentsFor - at * cardFor) / cardFor) };
}

// Along a card: a rush in, a slow drift past them, a rush out; as quick at its end as the next one starts.
const rush = 0.24;
const drift = 3.4;
const before = 12.4;
const half = (t: number): number => 0.5 * (1 - (1 - t) ** 2);
function along(k: number): number {
  const much =
    k < rush ? half(k / rush) : k > 1 - rush ? 1 - half((1 - k) / rush) : 0.5;
  return drift * k + (apart - drift) * much;
}
// Metres a second as one card gives way to the next, and as the opening gives way to the gate.
export const pace = (drift + (apart - drift) / rush) / cardFor;

// How much the camera is taken up with whoever is there (0 rushing down the way, 1 before them).
export const heed = (k: number): number =>
  ease((k - 0.02) / 0.24) * (1 - ease((k - 0.74) / 0.22));

// How high the camera rides between them, and how far under and ahead of it the spark goes.
const ride = 3.2;
export const lead = new Vector3(0, -1.3, -5.5);

export function cameraAt(t: number): Vector3 {
  const { at, k } = cardAt(t);
  const station = stations[at];
  if (station === undefined) {
    // Hanging in the dark at the far end, then off.
    const gone = 0.1 * k + 0.9 * k ** 6.2;
    return new Vector3(
      Math.sin(k * 3) * 0.35 * (1 - k),
      ride - 1 * (1 - ease(k)),
      first + before + 12 * (1 - gone),
    );
  }
  const by = heed(k);
  const low = station.floor + stoneHigh + 0.2 + station.tall * 0.36;
  return new Vector3(
    // (Further off for three at once.)
    station.side * (station.fighters.length > 1 ? -1.1 : 0.25) * by,
    ride + (low - ride) * by,
    station.z + before - along(k),
  );
}

// Where the spark is: ahead down the way, or winding up round whoever is there.
export function sparkPlace(t: number): Vector3 {
  const ahead = cameraAt(t).add(lead);
  const { at, k } = cardAt(t);
  const station = stations[at];
  if (station === undefined) return ahead;
  const up = (k - 0.16) / 0.56;
  const turn = 2.4 + station.side * up * Math.PI * 4.4;
  const wide = 0.75 + station.tall * 0.24 + (station.fighters.length - 1) * 0.5;
  const round = new Vector3(
    station.x + Math.cos(turn) * wide,
    station.floor + stoneHigh + 0.15 + (station.tall + 0.35) * up,
    station.z + Math.sin(turn) * wide,
  );
  const with_ = ease((k - 0.06) / 0.16) * (1 - ease((k - 0.72) / 0.18));
  return ahead.lerp(round, with_);
}

// How dark the cave is kept for the credits (0 to 1): it lightens as the way opens out at the end.
export const darkAt = (t: number): number =>
  ease(t / 1.5) * (1 - ease((t - openingLength + 1) / 1));
