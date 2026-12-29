import { heightAt, pier } from "./land.ts";
import { scatter } from "./scatter.ts";
import { free } from "./solids.ts";
import { things } from "./street-things.ts";
import {
  aroundCourt,
  court,
  courts,
  doorAt,
  frontAngle,
  frontOf,
  plaza,
} from "./town-map.ts";

// What there is for the townsfolk to do about the island, and where: benches to sit on, coffee at the café, stalls to look over, a floor
// to dance on, stones to meditate among, rings and riders to watch, a beach to lie about on, and views to go and see. Each place takes one
// person at a time, faces a way, and meets a need of theirs.

export type Need = "company" | "food" | "fun" | "peace" | "rest";
export type Pastime =
  | "browse"
  | "coffee"
  | "dance"
  | "lounge"
  | "meditate"
  | "sell"
  | "sit"
  | "stretch"
  | "view"
  | "watch";
export interface Place {
  readonly kind: Pastime;
  readonly lasts: readonly [number, number];
  // How high they sit there, if they do (metres off the ground).
  readonly high: number;
  readonly need: Need;
  readonly x: number;
  readonly yaw: number;
  readonly z: number;
}

const needOf: Readonly<Record<Pastime, Need>> = {
  browse: "food",
  coffee: "food",
  dance: "fun",
  lounge: "peace",
  meditate: "peace",
  sell: "company",
  sit: "rest",
  stretch: "fun",
  view: "peace",
  watch: "fun",
};
const lastsOf: Readonly<Record<Pastime, readonly [number, number]>> = {
  browse: [8, 20],
  coffee: [14, 30],
  dance: [16, 40],
  lounge: [40, 90],
  meditate: [40, 90],
  sell: [120, 200],
  sit: [22, 60],
  stretch: [16, 34],
  view: [10, 24],
  watch: [16, 40],
};

function plan(): readonly Place[] {
  const out: Place[] = [];
  const add = (
    kind: Pastime,
    x: number,
    z: number,
    yaw: number,
    high = 0,
  ): void => {
    out.push({
      high,
      kind,
      lasts: lastsOf[kind],
      need: needOf[kind],
      x,
      yaw,
      z,
    });
  };
  for (const one of things) {
    const c = Math.cos(one.turn);
    const s = Math.sin(one.turn);
    // From the thing's own space: to its right, and out before it.
    const at = (right: number, out2: number): readonly [number, number] => [
      one.x + right * c + out2 * s,
      one.z - right * s + out2 * c,
    ];
    if (one.kind === "bench")
      for (const side of [-0.45, 0.45]) {
        const [x, z] = at(side, 0.02);
        add("sit", x, z, one.turn, 0.48);
      }
    if (one.kind === "stall") {
      for (const side of [-0.7, 0.6]) {
        const [x, z] = at(side, 1.45);
        add("browse", x, z, one.turn + Math.PI);
      }
      const [x, z] = at(0, -0.62);
      add("sell", x, z, one.turn);
    }
    if (one.kind === "parasol") {
      const [x, z] = at(0.9, 0.2);
      add("lounge", x, z, one.turn, 0.06);
    }
  }
  // Coffee, standing outside the café; looking in at the arcade; and the Tape Rental's wall of TVs.
  for (const [which, at, kind, turns] of [
    [0, 0, "coffee", [-0.24, 0.24, 0.33]],
    [1, 1, "browse", [-0.24, 0.24]],
    [3, 1, "watch", [-0.26, -0.14]],
  ] as const) {
    const angle = frontAngle(frontOf("store", which));
    const outward = Math.atan2(-Math.cos(angle), -Math.sin(angle));
    for (const turn of turns) {
      const [x, z] = aroundCourt(at, angle + turn, court.door + 0.6);
      add(kind, x, z, kind === "coffee" ? outward : outward + Math.PI);
    }
  }
  // The Strip's floor to dance on, all facing the Dance Studio.
  const studio = doorAt(frontOf("gym", 3));
  const strip = courts[1];
  if (strip !== undefined)
    for (let n = 0; n < 8; n += 1) {
      const turn = (n / 8) * Math.PI * 2;
      const x = strip.x + Math.cos(turn) * (2.2 + (n % 2) * 1.8);
      const z = strip.z + Math.sin(turn) * (2.2 + (n % 2) * 1.8);
      add("dance", x, z, Math.atan2(studio[0] - x, studio[1] - z));
    }
  // Hodl Park's lawn, a ring of people sat round its stones.
  const [px, pz] = doorAt(frontOf("park", 0));
  for (let n = 0; n < 7; n += 1) {
    const turn = frontAngle(frontOf("park", 0)) + Math.PI + (n - 3) * 0.42;
    const x = px + Math.cos(turn) * 3.1;
    const z = pz + Math.sin(turn) * 3.1;
    add("meditate", x, z, Math.atan2(px - x, pz - z), 0.05);
  }
  // Round the practice rings, the bowl's lip, and stretching out on the Parkland's court.
  for (const [which, at, reach, far] of [
    [1, 3, 9, 7.4],
    [2, 2, 11, 7.6],
  ] as const) {
    const [mx, mz] = aroundCourt(
      at,
      frontAngle(frontOf("park", which)),
      court.face + reach,
    );
    for (let n = 0; n < 9; n += 1) {
      const turn = (n / 9) * Math.PI * 2 + 0.2;
      const x = mx + Math.cos(turn) * far;
      const z = mz + Math.sin(turn) * far;
      if (free(x, z, 0.5)) add("watch", x, z, Math.atan2(mx - x, mz - z));
    }
  }
  const park = courts[3];
  if (park !== undefined)
    for (let n = 0; n < 6; n += 1) {
      const x = park.x - 5 + (n % 3) * 2.6;
      const z = park.z + 4 + Math.floor(n / 3) * 2.4;
      if (free(x, z, 0.5)) add("stretch", x, z, Math.PI);
    }
  // Views: the end of the pier, the hilltops, and round the plaza's edge.
  for (const side of [-1, 1])
    add(
      "view",
      Math.cos(pier.angle) * (pier.to - 3) - Math.sin(pier.angle) * side * 1.2,
      Math.sin(pier.angle) * (pier.to - 3) + Math.cos(pier.angle) * side * 1.2,
      Math.PI / 2 - pier.angle,
    );
  for (let n = 0; n < 16; n += 1) {
    const turn = (n / 16) * Math.PI * 2 + 0.1;
    const far = n % 2 === 0 ? plaza.edge - 0.9 : 108 + scatter(n, 91) * 9;
    const x = Math.cos(turn) * far;
    const z = Math.sin(turn) * far;
    if (free(x, z, 0.6) && heightAt(x, z) > -0.3)
      add("view", x, z, Math.atan2(n % 2 === 0 ? -x : x, n % 2 === 0 ? -z : z));
  }
  return out;
}
export const places: readonly Place[] = plan();
