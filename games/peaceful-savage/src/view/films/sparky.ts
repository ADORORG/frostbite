import { Vector3 } from "three";

import { smooth } from "../body/profile.ts";
import { handKey } from "../body/keys.ts";
import { idle } from "../body/poses.ts";
import type { Direction } from "./films.ts";
import { shoot, type Shot } from "./shots.ts";

// Sparky comes: a storm of sparks in the lamp that would not go out, wild and frightened, drawing itself in and in, until it is somebody
// small with a smile. He tears round the hall for joy, and comes down into the lead's two hands: a wild thing held, not sent away.
export const lampAt = new Vector3(2.05, 1.32, 11.8);
export const [stormUntil, bornAt, heldAt] = [2.5, 2.35, 5.5];
const stand = new Vector3(1.0, 0, 10.7);
const toLamp = Math.atan2(lampAt.x - stand.x, lampAt.z - stand.z);
const toUs = Math.atan2(1.55 - stand.x, 9.1 - stand.z);

const shots: readonly Shot[] = [
  {
    eye: [
      [1.05, 1.62, 11.0],
      [1.4, 1.42, 11.25],
    ],
    fov: [36, 27],
    look: [
      [2.05, 1.32, 11.8],
      [2.05, 1.34, 11.8],
    ],
    until: 2.35,
  },
  {
    eye: [
      [1.8, 1.5, 12.75],
      [1.92, 1.62, 12.55],
    ],
    fov: [30, 27],
    look: [
      [2.05, 1.5, 11.8],
      [2.05, 1.62, 11.8],
    ],
    until: 3.9,
  },
  {
    eye: [
      [1.5, 1.15, 9.0],
      [1.32, 1.72, 9.55],
    ],
    fov: [50, 34],
    look: [
      [1.05, 1.35, 10.7],
      [1.03, 1.16, 10.65],
    ],
    until: 7.8,
  },
];

export const sparky: Direction = {
  cast(hero, { characters, film, lead, time }) {
    if (hero !== lead?.hero) return null;
    const { since } = film;
    const cupped = smooth(4.7, 5.5, since);
    return {
      acting:
        cupped > 0
          ? {
              arms: true,
              expression: since > heldAt - 0.2 ? "smile" : "open",
              pose: handKey("cup", cupped),
            }
          : {
              arms: false,
              expression: since > bornAt ? "smile" : "open",
              pose: idle(hero, time, true),
            },
      at: stand.clone().setY(characters[hero].height * 0),
      yaw: since < 3.9 ? toLamp : toUs,
    };
  },
  lasts: 7.6,
  shoot: ({ film }) => shoot(shots, film.since),
  world({ characters, film, lead, time }) {
    const { since } = film;
    if (since < bornAt) return { rings: 0, sparkyAt: lampAt.clone() };
    const up = lampAt.clone().setY(1.6);
    // Out of the lamp, round the hall twice and down.
    const round = smooth(3.8, heldAt, since);
    const angle = 0.9 + round * Math.PI * 3.6;
    const loop = new Vector3(
      1.0 + Math.sin(angle) * 1.35 * (1 - round * 0.75),
      1.75 + Math.sin(angle * 1.5) * 0.35,
      10.6 + Math.cos(angle) * 1.15 * (1 - round * 0.75),
    );
    const at = up
      .add(new Vector3(0, Math.sin(time * 5) * 0.02, 0))
      .lerp(loop, smooth(3.7, 4.2, since));
    if (lead !== null) {
      const who = characters[lead.hero];
      const held = who
        .hand("L")
        .lerp(who.hand("R"), 0.5)
        .add(new Vector3(0, 0.07 + Math.sin(time * 3) * 0.012, 0));
      at.lerp(held, smooth(4.9, heldAt, since));
    }
    return { rings: 3, sparkyAt: at };
  },
};
