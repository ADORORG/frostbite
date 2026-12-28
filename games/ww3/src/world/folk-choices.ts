import type { Folk } from "./folk-types.ts";
import { heightAt, inlandAt } from "./land.ts";
import type { Point } from "./nav.ts";
import { type Need, type Pastime, type Place, places } from "./pastimes.ts";
import { free } from "./solids.ts";
import { plaza } from "./town-map.ts";

// How the townsfolk make up their minds: every place there is to go is worth so much to them, by how much they want what it gives, how far
// off it is, what hour it is and a whim of their own; and they go to the best of the few they think of.

// How fast each want grows, a second.
const grows: Readonly<Record<Need, number>> = {
  company: 0.013,
  food: 0.006,
  fun: 0.011,
  peace: 0.007,
  rest: 0.008,
};
export const needs = [
  "company",
  "food",
  "fun",
  "peace",
  "rest",
] as const satisfies readonly Need[];

export function want(one: Folk, dt: number): void {
  for (const need of needs) {
    const met = one.errand.kind === "stay" && one.errand.at.need === need;
    const talking = one.errand.kind === "talk" && need === "company";
    const by = met || talking ? -0.05 : grows[need] * (0.6 + one.own(11) * 0.8);
    one.needs[need] = Math.max(0, Math.min(1, one.needs[need] + by * dt));
  }
}

// What the hour does for a place: nobody lies on the beach at night, and the Strip fills up.
const byNight = (kind: Pastime, night: number): number =>
  kind === "lounge" || kind === "stretch"
    ? 1 - night * 0.9
    : kind === "dance"
      ? 0.7 + night * 0.8
      : 1;

// The place somebody goes to next, from a handful that come to mind (`chance` gives a number from 0 to 1 each time it is asked), or none if
// nothing is worth it to them now. `taken` says which are somebody's already.
export function choose(
  one: Folk,
  taken: ReadonlySet<Place>,
  night: number,
  chance: () => number,
): Place | null {
  if (one.post !== null && !taken.has(one.post) && chance() < 0.72)
    return one.post;
  let best: Place | null = null;
  let most = 0.04;
  for (let n = 0; n < 14; n += 1) {
    const place = places[Math.floor(chance() * places.length)];
    if (place === undefined || taken.has(place)) continue;
    if (place.kind === "sell") continue;
    const far = Math.hypot(place.x - one.x, place.z - one.z);
    const worth =
      one.needs[place.need] * byNight(place.kind, night) * 1.1 -
      far / 190 +
      chance() * 0.22;
    if (worth > most) {
      most = worth;
      best = place;
    }
  }
  return best;
}

// Somewhere to stroll to, with nothing better to do: along the pavements mostly, now and then out over the grass.
export function strollTo(one: Folk, chance: () => number): Point {
  for (let n = 0; n < 8; n += 1) {
    const out = chance();
    const turn = Math.atan2(one.z, one.x) + (chance() - 0.5) * 2.4;
    const far =
      out < 0.5
        ? plaza.edge - 0.8 - chance() * 1.2
        : out < 0.8
          ? 8 + chance() * 12
          : 34 + chance() * 70;
    const x = Math.cos(turn) * far;
    const z = Math.sin(turn) * far;
    if (free(x, z, 0.6) && inlandAt(x, z) > 8 && heightAt(x, z) < 8)
      return [x, z];
  }
  return [0, plaza.edge - 1.4];
}
