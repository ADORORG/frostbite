import { Color, Vector3 } from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import { lostMoment } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import type { KeyLight, Lamp } from "../lights.ts";
import { lostAt, lostSet } from "./beats.ts";
import { lostShot } from "./shots.ts";

// The light in each of its places.
const suns = new Color("#ff9d4a");
export interface LostLight {
  readonly sky: Color;
  readonly bright: number;
  readonly key: KeyLight;
}
const lights = {
  hands: {
    bright: 0.62,
    key: {
      colour: new Color("#ffdcb0"),
      from: new Vector3(-3.4, 5.2, 4.6),
      power: 2.5,
    },
    sky: new Color("#6a86c8"),
  },
  inside: {
    bright: 0.75,
    key: { colour: suns, from: new Vector3(1.6, 3.2, -8), power: 4.6 },
    sky: new Color("#a884d8"),
  },
  outside: {
    bright: 0.9,
    key: { colour: suns, from: new Vector3(2, 3, -8), power: 4.2 },
    sky: new Color("#7c86d8"),
  },
} as const satisfies Record<string, LostLight>;
export const lostLight = (s: number): LostLight =>
  lights[lostSet(s) ?? "inside"];

// The light and the air of a film set far from everywhere, the lens it is seen through, what the light falls on, and whether the dragon is in it.
export interface LostAir extends LostLight {
  readonly air: Color;
  readonly thick: number;
  readonly focus: Vector3;
  readonly lens: number;
  readonly withHero: boolean;
}
const black = new Color("#000103");

// While the film of the last rocket is on, away from the Lair. Null at any other time.
export function lostAir(
  state: PlayState,
  alpha: number,
  time: number,
): LostAir | null {
  const s = (state.tick - state.momentAt + alpha) / ticksPerSecond;
  if (state.moment !== lostMoment || lostSet(s) === null) return null;
  return {
    ...lostLight(s),
    air: black,
    focus: lostAt,
    lens: lostShot(s, time),
    thick: 0,
    withHero: false,
  };
}

export const cyan = new Color("#38f3ff");
export const pink = new Color("#ff5fd2");
export const warm = new Color("#ffcf9a");
export const white = new Color("#fff6e6");
export const embers = new Color("#ff7a2a");

// A lamp of the film's own, put where it is wanted each frame.
export const filmLamp = (colour: Color): Lamp & { power: number } => ({
  at: new Vector3(),
  colour: new Color().copy(colour),
  flicker: 0.2,
  power: 0,
  reach: 7,
});
