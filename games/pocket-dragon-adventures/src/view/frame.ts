import type { Scene } from "../encore.ts";
import type { PlayState } from "../rules/types.ts";
import type { CloseUp } from "./close-up/close-up.ts";
import type { Choice } from "./hero.ts";
import type { LobbyChoice } from "./lobby/lobby.ts";
import type { Face } from "./portrait.ts";

// What the view is shown each frame, and what the page can ask of it.
export interface DepthFrame {
  readonly state: PlayState;
  readonly previous: PlayState;
  readonly alpha: number;
  // Milliseconds, from the page's clock.
  readonly time: number;
  readonly running: boolean;
  // False to move everything on without drawing (to let the camera and the motion settle).
  readonly draw?: boolean;
  // True while a picture on the page covers the whole screen: a machine that draws in software saves itself the drawing.
  readonly covered?: boolean;
  // Seconds into the opening, while it plays.
  readonly opening?: number;
  // The carousel, while the player chooses: the choice at its front, and seconds since they chose (null before).
  readonly lobby?: {
    readonly choice: LobbyChoice;
    readonly chosen: number | null;
  };
  // A find held up close, in place of everything else.
  readonly close?: CloseUp;
  // What the ancient dragon is about, once a run is won and over.
  readonly scene?: Scene | null;
}

export interface DepthView {
  show(frame: DepthFrame): void;
  // The way the camera looks across the ground, for steering by the screen.
  forward(): { readonly x: number; readonly z: number };
  // The chosen dragon's face for the corner of the screen, once its model is read and painted (null until then, or where it cannot be).
  readonly face: Face;
  // Leads with a dragon in an outfit (the hero changes, and its face is painted again).
  choose(choice: Choice): void;
  // Whether the opening is ready to play (every model is read); false once it has been played.
  openingReady(): boolean;
  // Whether the carousel is ready.
  lobbyReady(): boolean;
  dispose(): void;
}
