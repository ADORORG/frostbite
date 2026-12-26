import type { Group, Vector3 } from "three";

import type { EffectName } from "../audio.ts";
import type { PlayState } from "../rules/types.ts";
import type { Riding } from "./ride.ts";

// What the world is told each frame, and what it answers (see world.ts).
export interface WorldFrame {
  readonly dt: number;
  // The way the camera looks.
  readonly looking?: Vector3;
  readonly camera?: Vector3 | null;
  // Which of the books that can be read is out of its place, if one is.
  readonly taken?: number | null;
  // The lead's hands (for their gold trails), and where the lead stands, how tall and which way they face, if anyone leads.
  readonly hands: readonly Vector3[];
  readonly lead: {
    readonly at: Vector3;
    readonly height: number;
    readonly yaw: number;
  } | null;
  // Whoever walks with the lead, who push through things as the lead does.
  readonly others?: readonly { readonly at: Vector3; readonly yaw: number }[];
  readonly state: PlayState;
  readonly time: number;
  // How the run ended, if it has, and the seconds since: the tree lit, or the lead gone grey.
  readonly ending: Ending;
  // Where the farewell wants Sparky, if anywhere (null for the lead's shoulder).
  readonly sparkyAt: Vector3 | null;
  // Where the one the player moves on the stage stands, for the ring under them.
  readonly marked?: Vector3 | null;
  // The hover car after the show (null: not there).
  readonly car?: Riding | null;
  // What a film asks of the world while it plays: the seconds since the great snake began to rise (it stays up once its film is over), and
  // since it began to let its people go; since the ancestors began to come home; and how many of Sparky's rings are lit.
  readonly told?: Told | null;
  // How far forward the swing in the meadow has swung, in radians (0 at rest).
  readonly swing?: number;
  // Whether Sparky tugs the lead on toward the next step of the story.
  readonly tugging?: boolean;
}

export interface Told {
  readonly home?: number;
  readonly letting?: number;
  readonly rings?: number;
  readonly rising?: number;
  readonly sparkyAt?: Vector3;
}

export interface Ending {
  readonly kind: "grey" | "lit" | null;
  readonly since: number;
}

export interface World {
  readonly group: Group;
  // How warm the world is now, from grey (0) to full colour (1).
  readonly warmth: number;
  // Where the giant snake gathers, for the camera.
  readonly snake: Vector3;
  // How hard the ground shakes just now (0 for not at all).
  shaking(): number;
  // What has just been heard of what somebody walked into, once.
  sounds(): readonly EffectName[];
  update(frame: WorldFrame): void;
}
