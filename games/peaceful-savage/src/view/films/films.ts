import type { Vector3 } from "three";

import type { HeroId } from "../../rules/constants.ts";
import type { Suit } from "../../script/deck.ts";
import type { Acting } from "../acting.ts";
import type { Character } from "../body/character.ts";
import type { Placed } from "../family.ts";
import type { Told } from "../world-frame.ts";
import { ancestors } from "./ancestors.ts";
import { family } from "./family.ts";
import { hologram } from "./hologram.ts";
import { jackets } from "./jackets.ts";
import { grow, kept } from "./made.ts";
import type { Seen } from "./shots.ts";
import { snake } from "./snake.ts";
import { sparky } from "./sparky.ts";
import { together } from "./together.ts";

// The films of the story: a few seconds each, at its turning points, with the family themselves in them, in their own house and meadow. The
// run stands still behind a film, and any key ends it. Nothing in a film changes the run.
export type FilmId =
  | "ancestors"
  | "family"
  | "grow"
  | "hologram"
  | "jackets"
  | "kept"
  | "snake"
  | "sparky"
  | "together";

export interface Filmed {
  // Whether the lead has found none of the family yet.
  readonly alone?: boolean;
  // Who made what is being shown, or whose turn it is.
  readonly by?: HeroId;
  readonly id: FilmId;
  readonly since: number;
  // The kind of card the family is answering together.
  readonly suit?: Suit;
}

// One of the family in a film: where they are, which way they face and what they do; and what they wear.
export interface Cast {
  readonly acting: Acting;
  readonly at: Vector3;
  readonly jacket?: boolean;
  // How brightly the jacket's gold shines (0 to 1).
  readonly shine?: number;
  readonly yaw: number;
}

export interface Scene {
  readonly characters: Readonly<Record<HeroId, Character>>;
  readonly film: Filmed;
  // Where the run has the lead, and how many steps of its making the thing being made has had, and all of them.
  readonly lead: Placed | null;
  readonly level: number;
  readonly party: readonly HeroId[];
  // The great snake's face.
  readonly snake: Vector3;
  readonly time: number;
}

export interface Direction {
  // Who is in it, and what they do (null for one who is not in it). Without a cast, everyone is where the run has them.
  readonly cast?: (hero: HeroId, scene: Scene) => Cast | null;
  // After the family is posed: hands brought exactly where they belong.
  readonly after?: (scene: Scene) => void;
  // Whether whoever stands between the camera and what it looks at thins out (where everyone is where the run has them).
  readonly clears?: boolean;
  readonly lasts: number;
  readonly shoot: (scene: Scene) => Seen;
  // What the world itself is to show for it.
  readonly world?: (scene: Scene) => Told;
}

export const films: Readonly<Record<FilmId, Direction>> = {
  ancestors,
  family,
  grow,
  hologram,
  jackets,
  kept,
  snake,
  sparky,
  together,
};
