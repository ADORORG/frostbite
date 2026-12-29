import type { WebGLRenderer } from "three";

import type { Shooting } from "./portrait.ts";
import type { Readying } from "./warm.ts";

import type { MatchState } from "../rules/match/types.ts";

// The player walking a place (`src/world/walker.ts`): where, which way they face and the camera looks (yaws and ground angles), and
// whether they are moving.
export interface Stroll {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly look: number;
  // How far down the camera looks (radians).
  readonly tilt?: number;
  readonly moving: boolean;
  // Sitting to meditate rather than standing or walking.
  readonly sitting?: boolean;
  // Riding the hoverboard.
  readonly board?: boolean;
  // Dancing where they stand: which dance, and since when (seconds).
  readonly dance?: { readonly id: number; readonly started: number };
  // How long they have been left standing (seconds), for what they get up to (`idles.ts`).
  readonly alone?: number;
  // Which way the two arrows of light point, and how plainly, while they are out (`arrows.ts`).
  readonly guide?: { readonly yaw: number; readonly much: number };
}

// What the show can be asked to put on screen: nothing; the opening's flight over the town to the Fate Gate (from `started` seconds into
// the show); a wrestler on the select screen, at the Fate Gate, in their hometown, inside one of its stores, at home (walking, when
// `walker` is given), or dancing a lesson in the main ring; an entrance; or a match.
export type Scene3 =
  | { readonly kind: "empty" }
  | { readonly kind: "opening"; readonly started: number }
  | {
      readonly kind: "select";
      readonly fighter: number;
      readonly bling: number;
    }
  | {
      readonly kind: "gate";
      readonly fighter: number;
      readonly bling: number;
      readonly hover: number;
      // When the way in began, and when fate was asked (below 0 before), in seconds.
      readonly started: number;
      readonly opened: number;
    }
  | {
      readonly kind: "town";
      readonly fighter: number;
      readonly bling: number;
      readonly home: number;
      readonly walker?: Stroll;
      // The fronts with a beacon over their doors.
      readonly lit?: readonly number[];
      // When the player arrived in town (seconds), for the flight down to their start pad.
      readonly arrived?: number;
      // Once the main event is made: the player and the top contender, on every billboard.
      readonly fight?: readonly [number, number];
      // How well known the player is, 0 to 1, for the townsfolk to go by.
      readonly fame?: number;
    }
  | {
      readonly kind: "store";
      readonly fighter: number;
      readonly bling: number;
      readonly store: number;
      readonly walker?: Stroll;
      // In the Mempool Arcade: the local waiting to square up, if one is.
      readonly challenger?: number;
    }
  | {
      readonly kind: "home";
      readonly fighter: number;
      readonly bling: number;
      readonly tier: number;
      readonly walker?: Stroll;
    }
  | {
      // Down in the Underground's metro station.
      readonly kind: "under";
      readonly fighter: number;
      readonly bling: number;
      readonly walker?: Stroll;
      // On a ride between stops: how far through it (0 to 1).
      readonly ride?: number;
      // On the platform: the local waiting to square up, if one is.
      readonly challenger?: number;
    }
  | {
      // Climbing the WAGMI mountain: which climb, how far along the trail (0 to 2000), and the time it started.
      readonly kind: "climb";
      readonly fighter: number;
      readonly bling: number;
      readonly stage: number;
      readonly at: number;
      readonly made: number;
      readonly started: number;
      // Failing (the camera comes in close, waiting for the power-up), and powered up now.
      readonly failing?: boolean;
      readonly surging?: boolean;
    }
  | {
      readonly kind: "studio";
      readonly fighter: number;
      readonly bling: number;
      readonly dance: number;
      readonly started: number;
      // A dance battle: the dancer across the square, and whether they are dancing the call (else the player answers).
      readonly rival?: number;
      readonly calling?: boolean;
    }
  // A game of H.O.V.E.R. in the Hover Park's bowl against `rider`: the lip on now (the rules' count), the last lip's outcome from the
  // rules' log (-1 for none) and the game's tick.
  // In the glass elevator up the spire to the penthouse (or back down): `rise` the way up, 0 to 1.
  | {
      readonly kind: "lift";
      readonly fighter: number;
      readonly bling: number;
      readonly rise: number;
    }
  | {
      readonly kind: "bowl";
      readonly fighter: number;
      readonly bling: number;
      readonly rider: number;
      readonly lip: number;
      readonly log: number;
      readonly tick: number;
    }
  // The walkout before a match on the Road: `at` the way down (0 to 1000), walking now or not, the last move on the beat and when, and
  // whether it was a dance; in the park before the main event is made (outdoors), in the arena for it.
  // Training in a real gym (0 the Proof-of-Work Gym, 1 the Zero-Knowledge Dojo, 2 the Smart Contract Lab): a drill on (its reps, and
  // when the last one landed), or standing on the mats for the cards between drills and matches.
  | {
      readonly kind: "gym";
      readonly fighter: number;
      readonly bling: number;
      readonly which: number;
      readonly drilling: boolean;
      readonly reps: number;
      readonly hit: number;
    }
  | {
      readonly kind: "walkout";
      readonly fighter: number;
      readonly bling: number;
      readonly at: number;
      readonly walking: boolean;
      readonly move: number;
      readonly moved: number;
      readonly dancing: boolean;
      readonly outdoors: boolean;
    }
  | {
      readonly kind: "entrance";
      readonly fighter: number;
      readonly bling: number;
      readonly belts: number;
      readonly started: number;
    }
  | {
      readonly kind: "match";
      readonly match: MatchState;
      readonly blings: readonly number[];
      readonly dances: readonly number[];
      // A spar, wrestled in the Sparring Grounds' rings out in the town rather than in the arena.
      readonly outdoors?: boolean;
    };

// What the app asks of whatever draws the picture: the show in three dimensions (`show.ts`), or the flat one (`flat/show.ts`).
export interface Picture {
  set(next: Scene3): void;
  // Moves everything on: `frac` is how far between the match's last tick and the next this frame falls.
  frame(dt: number, time: number, frac: number): void;
  // The last tick's events (as the rules code them), to land.
  land(events: readonly number[], match: MatchState): void;
}

// The show itself (`show.ts`).
export interface Show extends Picture {
  // How bright a flash the frame should carry, 0 to 1, and its colour.
  flash(): readonly [number, readonly [number, number, number]];
  // How hard the fourth wall is cracked right now, 0 to 1.
  crack(): number;
  // Draws the live picture for the big middle screen, before the frame.
  prerender(renderer: WebGLRenderer): void;
  // Draws a wrestler's face onto a square of canvas (`portrait.ts`).
  face(renderer: Shooting, fighter: number, into: HTMLCanvasElement): void;
  // Makes a little more of what is still to come ready to draw (`warm.ts`).
  warm(renderer: Readying & Shooting): void;
}
