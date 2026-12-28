import type { Point } from "./nav.ts";
import type { Need, Place } from "./pastimes.ts";

// One of the townsfolk, as they are this moment: where they stand, what their body is doing, what they are about and what they want.

export type Errand =
  | { readonly kind: "go"; readonly to: Place | null; points: Point[] }
  | { readonly kind: "stay"; readonly at: Place }
  | { readonly kind: "idle" }
  // On the way to somebody to talk to, waiting for them, or talking with them.
  | { readonly kind: "meet"; readonly with: number; points: Point[] }
  | { readonly kind: "wait"; readonly for: number }
  | { readonly kind: "talk"; readonly with: number; readonly from: number }
  // Taken up with the player: a wave, a cheer, a jump out of the way, a dance along; or following them for a while.
  | { readonly kind: "greet" }
  | { readonly kind: "follow" };

export interface Shown {
  readonly name: string;
  // When it began, for one that is played by time.
  readonly from: number;
}

export interface Folk {
  readonly id: number;
  // How they are made: a number from 0 to 1 for each thing about them.
  readonly own: (salt: number) => number;
  // Metres a second they walk at, and whether they run instead when they are out for exercise.
  readonly brisk: number;
  // The place they always come back to, for the few who have one.
  readonly post: Place | null;
  readonly needs: Record<Need, number>;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  // Metres walked in all: a walk is played by this, so no foot slides.
  gone: number;
  // What the body is doing, what it was doing before, and when it changed.
  doing: Shown;
  before: Shown;
  changed: number;
  // How high they sit (0 standing).
  high: number;
  // Whether they are the one speaking, and whom they are looking at (another's number, -1 nobody, -2 the player).
  speaking: boolean;
  eyes: number;
  errand: Errand;
  // When they turned up where they are, for one brought near the player (`folk-company.ts`).
  came: number;
  // When this errand is over, when they next think about what to do, and when they last greeted the player.
  until: number;
  thinks: number;
  greeted: number;
}

// What they can see of the player.
export interface Seen {
  readonly x: number;
  readonly z: number;
  // Which way they look (a yaw, as bodies turn).
  readonly yaw: number;
  readonly speed: number;
  readonly board: boolean;
  readonly dancing: boolean;
  // How tall they stand (metres).
  readonly tall: number;
  // How well known they are, 0 to 1.
  readonly fame: number;
  // Out on the island at all.
  readonly here: boolean;
}
