import { stepInt } from "@frostbite/game-sdk/seeded";

// The canyon road from the savanna to Defu's Lair, that the go-kart is driven down after her ship: seventeen hundred metres of it, its
// bends, the weather it runs through (dry dust first; then rain, sleet, snow and hail, in an order of the run's own; then a clear night at
// the Lair), and everything that lies on it. Whole numbers only: along the road and across it, both in millimetres.
export const roadLong = 1_700_000;
export const roadHalf = 4_300;
// Past the road's edge is the rumble strip, and past that the canyon's wall.
export const roadEdge = 6_300;
// Where it is laid out in the world: it runs north from here.
export const roadStart = -700_000;

const knotEvery = 100_000;
const knots: readonly number[] = [
  0, 0, 16_000, 30_000, 14_000, -12_000, -30_000, -24_000, 2_000, 26_000,
  36_000, 16_000, -10_000, -30_000, -14_000, 6_000, 0, 0,
];

// The middle of the road at a distance along it (an x), eased from bend to bend.
export function roadX(s: number): number {
  const on = Math.max(0, Math.min(roadLong, s));
  const k = Math.min(knots.length - 2, Math.trunc(on / knotEvery));
  const t = Math.trunc(((on - k * knotEvery) * 1_000) / knotEvery);
  const from = knots[k] ?? 0;
  const to = knots[k + 1] ?? from;
  const eased = Math.trunc((t * t * (3_000 - 2 * t)) / 1_000_000);
  return from + Math.trunc(((to - from) * eased) / 1_000);
}
// How hard it bends there: how much its slope changes over twenty metres (millimetres).
export const bendAt = (s: number): number =>
  roadX(s + 10_000) - 2 * roadX(s) + roadX(s - 10_000);

export type Weather = "dry" | "rain" | "sleet" | "snow" | "hail" | "clear";
export const zoneStarts: readonly number[] = [
  0, 270_000, 560_000, 850_000, 1_140_000, 1_430_000,
];
const storms = ["rain", "sleet", "snow", "hail"] as const;

// How each sort of weather drives, out of a thousand: how well the wheels hold, how fast the kart can go, and how well it brakes.
export interface Going {
  readonly grip: number;
  readonly pace: number;
  readonly brake: number;
}
export const goings: Readonly<Record<Weather, Going>> = {
  clear: { brake: 1_000, grip: 240, pace: 1_000 },
  dry: { brake: 1_000, grip: 240, pace: 1_000 },
  hail: { brake: 700, grip: 150, pace: 940 },
  rain: { brake: 650, grip: 125, pace: 960 },
  sleet: { brake: 380, grip: 85, pace: 930 },
  snow: { brake: 600, grip: 140, pace: 830 },
};

// What lies on the road. Good: a can of diesel, a boost pad, a coin, a heart, a shield. Bad: a banana (a spin), a peeler (a banana on legs,
// hopping from side to side), a snare (jaws that snap shut: hop it or go round), a pool of acid (it stings, and slides), a rock (a crash),
// and what the weather brings: a puddle (the wheels let go), a sheet of ice (worse; fire melts it). And a box, with a surprise in it.
export type Item =
  | "diesel"
  | "boost"
  | "coin"
  | "heart"
  | "shield"
  | "box"
  | "banana"
  | "peeler"
  | "snare"
  | "acid"
  | "rock"
  | "puddle"
  | "ice";
export interface Placed {
  readonly kind: Item;
  readonly s: number;
  readonly x: number;
  // What is in it, for a box.
  readonly holds?: Item;
}
export const isGood = (kind: Item): boolean =>
  kind === "diesel" ||
  kind === "boost" ||
  kind === "coin" ||
  kind === "heart" ||
  kind === "shield";
// What the dragon's fire clears off the road before the kart gets there.
export const burns = (kind: Item): boolean =>
  kind === "banana" || kind === "peeler" || kind === "acid" || kind === "ice";

// Where across the road a thing is at a tick: a peeler hops from side to side, two metres either way; the rest lie where they fell.
const hopEvery = 68;
const hopWide = 2_000;
export function acrossAt(item: Placed, tick: number): number {
  if (item.kind !== "peeler") return item.x;
  const t = (tick + Math.trunc(item.s / 1_000)) % hopEvery;
  const half = hopEvery / 2;
  const swing = t < half ? t : hopEvery - t;
  return (
    Math.max(-1_600, Math.min(1_600, item.x)) -
    hopWide +
    Math.trunc((swing * 2 * hopWide) / half)
  );
}

export interface Course {
  readonly weathers: readonly Weather[];
  readonly items: readonly Placed[];
  readonly rng: number;
}

export const lanes: readonly number[] = [-3_200, -1_600, 0, 1_600, 3_200];
const firstRow = 45_000;
const rowEvery = 26_000;
const lastRow = roadLong - 90_000;
const dieselEvery = 4;
// Every seventh row she lets go a whole trail: five things one after another from one side of the road to the other.
const trailEvery = 7;
const surprises: readonly Item[] = [
  "boost",
  "coin",
  "shield",
  "heart",
  "acid",
  "banana",
];

// Lays out a run's road by its seeded generator: a row every twenty-six metres, one or two bad things in each and a good one beside them,
// always with a lane left clear.
export function layRoad(seed: number): Course {
  let rng = seed;
  const pick = (count: number): number => {
    const step = stepInt(rng, count);
    rng = step.state;
    return step.value;
  };
  // (Seeds close together begin alike; a few steps set them apart.)
  for (let k = 0; k < 5; k += 1) pick(97);
  const left = [...storms];
  const order: Weather[] = [];
  while (left.length > 0) order.push(...left.splice(pick(left.length), 1));
  const weathers: Weather[] = ["dry", ...order, "clear"];
  const items: Placed[] = [];
  let row = 0;
  for (let s = firstRow; s < lastRow; s += rowEvery) {
    const weather = weathers[zoneAt(s)] ?? "dry";
    const wet: Item | null =
      weather === "rain"
        ? "puddle"
        : weather === "sleet" || weather === "snow"
          ? "ice"
          : null;
    const free = [0, 1, 2, 3, 4];
    const put = (kind: Item): void => {
      const lane = free.splice(pick(free.length), 1)[0] ?? 2;
      items.push({
        kind,
        s: s + pick(9_000),
        x: lanes[lane] ?? 0,
        ...(kind === "box" ? { holds: surprises[pick(6)] ?? "boost" } : {}),
      });
    };
    if (row % trailEvery === 5) {
      const back = pick(2) === 0;
      const kind = pick(3) === 0 ? "acid" : "banana";
      for (let k = 0; k < 5; k += 1)
        items.push({
          kind: k === 2 ? "peeler" : k === 4 ? "box" : kind,
          s: s + k * 4_200,
          x: lanes[back ? 4 - k : k] ?? 0,
          ...(k === 4 ? { holds: surprises[pick(6)] ?? "boost" } : {}),
        });
      row += 1;
      continue;
    }
    // The first few rows are simple ones, to learn on.
    const bad: readonly Item[] =
      row < 4
        ? ["banana", "acid", "rock"]
        : ["banana", "acid", "rock", "peeler", "snare", "peeler"];
    put(bad[pick(bad.length)] ?? "banana");
    if (row > 6 && pick(2) === 0) put(wet ?? bad[pick(bad.length)] ?? "rock");
    if (row % dieselEvery === dieselEvery - 1) put("diesel");
    else {
      const good = pick(14);
      put(
        good < 4
          ? "boost"
          : good < 10
            ? "coin"
            : good < 11
              ? "heart"
              : good < 12
                ? "shield"
                : "box",
      );
    }
    row += 1;
  }
  return { items, rng, weathers };
}

// Which stretch of weather a place is in.
export function zoneAt(s: number): number {
  let zone = 0;
  zoneStarts.forEach((start, k) => {
    if (s >= start) zone = k;
  });
  return zone;
}
