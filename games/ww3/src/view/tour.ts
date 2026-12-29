import { Vector3 } from "three";

import { outOf, solidsNear } from "../world/solids.ts";
import { districtAt } from "../world/town-map.ts";
import type { Shot } from "./camera.ts";

// Walking into a district for the first time, the camera takes a turn round its court to show its venues: out to the south of the court,
// round from the south-west to the south-east, looking up at the fronts on the north side, then back down behind the player.

const lasts = 4.5;
const seen = new Set<string>();
let from = -99;
let court: { readonly x: number; readonly z: number } | null = null;

// Whether a camera has room at a point: not in a building, nor against one.
const roomy = (x: number, y: number, z: number): boolean =>
  solidsNear(x, z).every((one) => one.top < y || outOf(one, x, z)[0] > 0.8);

export function tourOf(x: number, z: number, time: number): Shot | null {
  const here = districtAt(x, z);
  if (here !== null && !seen.has(here.name)) {
    // The first district of a visit is where the player starts: no turn round it.
    if (seen.size > 0) {
      from = time;
      court = here;
    }
    seen.add(here.name);
  }
  const t = (time - from) / lasts;
  if (court === null || t < 0 || t >= 1) return null;
  const turn = Math.PI / 2 + 0.95 - t * 1.9;
  const at = new Vector3(
    court.x + Math.cos(turn) * 15,
    8.5 - Math.sin(t * Math.PI) * 2,
    court.z + Math.sin(turn) * 15,
  );
  if (!roomy(at.x, at.y, at.z)) return null;
  return {
    from: at,
    kind: "fly",
    look: new Vector3(court.x, 4, court.z - 5),
    rate: 2.6,
  };
}

// Forgets the districts seen, for a new Road.
export function resetTour(): void {
  seen.clear();
  from = -99;
  court = null;
}
