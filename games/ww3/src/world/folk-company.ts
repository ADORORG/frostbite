import { heightAt } from "./land.ts";
import type { Folk, Seen } from "./folk-types.ts";
import { type Place, places } from "./pastimes.ts";
import { free } from "./solids.ts";

// Wherever on the island the player goes, there are people living there: while few are near, one of the ordinary townsfolk from far out of
// sight turns up a little way off, at something people do there if there is a place for it, else out for a stroll. The four with a place of
// their own never move.

const near = 40;
const outOfSight = 74;
const every = 0.6;

export interface Means {
  chance(): number;
  // Has somebody leave whatever they were at, and be here instead: at a place, or just walking by.
  bring(one: Folk, x: number, z: number, place: Place | null): void;
  readonly taken: ReadonlySet<Place>;
}

export function createCompanyKeeper(
  folk: readonly Folk[],
  { bring, chance, taken }: Means,
): (now: number, player: Seen) => void {
  const wanted = Math.min(14, Math.round(folk.length * 0.24));
  let next = 0;
  const spotBy = (
    player: Seen,
  ): readonly [number, number, Place | null] | null => {
    const about = places.filter((place) => {
      const far = Math.hypot(place.x - player.x, place.z - player.z);
      return (
        far > 9 && far < near && place.kind !== "sell" && !taken.has(place)
      );
    });
    const place = about[Math.floor(chance() * about.length)];
    if (place !== undefined && chance() < 0.55)
      return [place.x, place.z, place];
    for (let tries = 0; tries < 8; tries += 1) {
      // Most of them ahead, where the player is looking.
      const wide = chance() < 0.65 ? 0.9 : Math.PI * 2;
      const turn = player.yaw + (chance() - 0.5) * wide;
      const far = 18 + chance() * 18;
      const x = player.x + Math.sin(turn) * far;
      const z = player.z + Math.cos(turn) * far;
      if (free(x, z, 0.6) && heightAt(x, z) > -0.4) return [x, z, null];
    }
    return null;
  };
  return (now, player) => {
    if (!player.here || now < next) return;
    next = now + every;
    const farOf = (one: Folk): number =>
      Math.hypot(one.x - player.x, one.z - player.z);
    const about = folk.filter((one) => farOf(one) < near).length;
    // Nobody at all: the player has just come here, and a few are about already.
    const come = about >= wanted ? 0 : about < 3 ? wanted - about : 1;
    const others = folk
      .filter((one) => one.post === null && farOf(one) > outOfSight)
      .sort((a, b) => farOf(b) - farOf(a))
      .slice(0, come);
    for (const one of others) {
      const spot = spotBy(player);
      if (spot !== null) bring(one, ...spot);
    }
  };
}
