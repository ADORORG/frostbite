import type { Act } from "./body/animate.ts";
import type { Shot } from "./camera.ts";
import {
  cameraAt,
  cardAt,
  darkAt,
  ease,
  heed,
  lead,
  openingLength,
  places,
  sparkPlace,
  stations,
  stoneHigh,
  turnedAway,
} from "./credits-path.ts";
import { danceAt } from "./dances.ts";
import type { Local } from "./locals.ts";
import type { Credits } from "./scenes/credits.ts";
import type { Gate } from "./scenes/gate.ts";
import type { Way } from "./scenes/gate-path.ts";

// The opening: one flight down the old cave after a spark, with the titles along it. Six of the show's top wrestlers, and the HUSS
// triplets, stand in the dark on cut stones by the way. The spark reaches each first and winds a trail of light up round them as they strike their pose; three lights in
// their colours throw three great shadows of them along the painted wall, which run on after one another as the camera goes by; their
// name is up beside them; and it is off to the next. It ends at the cave's mouth, where the Fate Gate's own flight goes on.

export const billedKey = (at: number, fighter: number): string =>
  `credit:${String(at)}:${String(fighter)}`;

// What each does in their few seconds: how they stand, what they go into, and how they turn from facing the camera.
const acts: readonly (readonly [Act["pose"], Act["pose"], number])[] = [
  ["stand", "belt", 0.15],
  ["stand", "point", -0.2],
  ["stance", "cheer", 0.1],
  ["stand", "discoUp", -0.2],
  ["stance", "shout", 0.1],
  ["stand", "stance", Math.PI * 0.86],
  ["stand", "cheer", 0.1],
];
// The dance the triplets do, a beat after one another.
const hussDance = 29;

// The spark's whole way, for the light it leaves hanging (`scenes/spark.ts`).
const sparkWay: Way = {
  at: (u) => sparkPlace(u * openingLength),
  step: 0.0015,
};

export function openingShot(
  t: number,
  time: number,
  credits: Credits,
  gate: Gate,
  local: Local,
): Shot {
  const { at, k } = cardAt(t);
  const from = cameraAt(t);
  stations.forEach(({ fighters, floor, side, x, z }, index) => {
    fighters.forEach((fighter, nth) => {
      const key = billedKey(index, fighter);
      // Whoever is up and the next, a shape in the dark ahead; the rest wait out of sight.
      if (index !== at && index !== at + 1)
        return local(key, fighter, { ground: -60, pose: "stand" }, x, z, 0);
      const [first, then, turned] = acts[index] ?? ["stand", "flex", 0];
      const into = index === at ? k : 0;
      const [across, back] = places[nth] ?? [0, 0];
      const yaw = -side * 0.72 + side * turned;
      const ground = floor + stoneHigh;
      local(
        key,
        fighter,
        fighters.length > 1 && into > 0.22
          ? { ...danceAt(hussDance, t * 1.35 + nth * 0.17).act, ground }
          : {
              face: index === 4 ? "yell" : "fierce",
              ground,
              mix: ease((into - 0.2) / 0.18),
              next: then,
              pose: first,
            },
        x + across * Math.cos(yaw) + back * Math.sin(yaw),
        z - across * Math.sin(yaw) + back * Math.cos(yaw),
        yaw,
      );
    });
  });
  const station = stations[at] ?? null;
  const lit =
    station === null
      ? 0
      : ease((k - 0.1) / 0.1) * (1 - ease((k - 0.86) / 0.12));
  // (Whoever has their back turned, a little less.)
  const front = at === turnedAway ? 0.7 : 1;
  credits.update(time, {
    eye: from,
    front,
    into: k,
    lit,
    station,
    trail: at < 0 ? ease((k - 0.25) / 0.4) : 1,
    was: (seconds) => sparkPlace(Math.max(0, t - seconds)),
  });
  gate.update(time, {
    dark: darkAt(t),
    device: null,
    eye: from.z,
    holo: 0,
    hover: -1,
    open: 0,
    picked: -1,
    power: 0,
    spark: {
      fade: at < 0 ? 1 - ease((k - 0.1) / 0.4) : 0,
      glow: 1 - 0.86 * heed(k) * (at < 0 ? 0 : 1),
      swell: 0.7 - 0.3 * heed(k) * (at < 0 ? 0 : 1),
      tail: 0.3,
      u: Math.min(1, t / openingLength),
      way: sparkWay,
    },
    wake: 0,
  });
  // Down the way, just over the spark; or at whoever is there, held to one side of the picture so their name has the other.
  const look = from
    .clone()
    .addScaledVector(lead, 1)
    .setZ(from.z - 7.5);
  const by = heed(k);
  if (station !== null) {
    const { floor, side, tall, x, z } = station;
    look.lerp(
      from
        .clone()
        .set(
          x - side * (0.7 + tall * 0.26),
          floor + stoneHigh + tall * 0.66,
          z,
        ),
      by,
    );
  }
  return {
    fov:
      46 - (station === null ? 0 : (station.fighters.length > 1 ? 3 : 12) * by),
    from,
    kind: "fly",
    look,
    rate: 1_000,
  };
}
