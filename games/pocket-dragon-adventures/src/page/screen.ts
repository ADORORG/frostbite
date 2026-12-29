import type { Card } from "@frostbite/game-sdk/guide";
import { createGuideLayer } from "@frostbite/game-sdk/guide-layer";
import { isTouchScreen } from "@frostbite/game-sdk/touch";

import type { Scene } from "../encore.ts";
import type { PlayState } from "../rules/types.ts";
import type { Line } from "../script/speech.ts";
import { keepsStill } from "../still.ts";
import { drawMap, mapHeight, mapWidth } from "../screen/map.ts";
import { startingQuality } from "../view/stage.ts";
import { dragonOf } from "../view/dragons/catalog.ts";
import type { CloseUp } from "../view/close-up/close-up.ts";
import { type Choice, firstChoice } from "../view/hero.ts";
import { createDepthView, type DepthView } from "../view/view.ts";
import { element } from "./elements.ts";
import { closeUp, drawFront } from "./first-screen.ts";
import type { Hud } from "./hud.ts";
import type { Pack } from "./pack.ts";
import type { Speech } from "./speech.ts";
import { type Ground, north } from "./steer.ts";

// The screen and everything over it: the Forgotten Depths in three dimensions (made once the platform has answered, since making them
// takes a moment and the opening's first picture covers the screen meanwhile) or, where WebGL 2 cannot be had, a flat map on the screen's own
// canvas; then the readouts, the tracker and the bars, and the card over the screen.
export interface ScreenFrame {
  readonly alpha: number;
  readonly best: number;
  // What fills the screen before a run (`first-screen.ts`), the card after one, or nothing.
  readonly card: Card | null;
  readonly previous: PlayState;
  readonly running: boolean;
  readonly state: PlayState;
  readonly time: number;
  // Seconds into the opening, while it plays.
  readonly opening?: number;
  // A find held up close.
  readonly close?: CloseUp;
  // After the end: what the ancient dragon is about, and what has just been said.
  readonly scene?: Scene | null;
  readonly saying?: Line | null;
  // The carousel, while the player chooses.
  readonly lobby?: { readonly choice: Choice; readonly chosen: number | null };
}

export interface Screen {
  // Makes the three-dimensional view; false where it cannot be made.
  readonly build: () => boolean;
  readonly draw: (frame: ScreenFrame) => void;
  // The run is won: the readouts are left as it left them, clear of the last scene, for as long as the ancient dragon is company.
  readonly rest: (state: PlayState, best: number, time: number) => void;
  // The way the camera looks, for steering by the screen.
  readonly forward: () => Ground;
  // Whether the opening can be played, and whether the carousel can.
  readonly openingReady: () => boolean;
  readonly lobbyReady: () => boolean;
  // Leads with a dragon in an outfit.
  readonly choose: (choice: Choice) => void;
  // The whole of a dragon in an outfit, for a card.
  readonly figure: (choice: Choice) => Promise<ImageData | null>;
  // Whether there is a view to hold a find up in.
  readonly deep: () => boolean;
}

export function createScreen(
  hud: Hud,
  pack: Pack,
  speech: Speech,
  still = keepsStill(),
): Screen {
  const screen = element("screen", "canvas");
  const world = element("world", "canvas");
  const layer = createGuideLayer(screen, { draw: drawFront });
  screen.width = mapWidth;
  screen.height = mapHeight;
  let depth: DepthView | null = null;
  let flat: CanvasRenderingContext2D | null = null;
  let face: ImageData | null = null;
  speech.speaker(dragonOf(firstChoice.dragon).name);
  return {
    build() {
      depth = createDepthView(
        world,
        startingQuality(isTouchScreen(), navigator.hardwareConcurrency || 4),
      );
      world.hidden = depth === null;
      flat = depth === null ? screen.getContext("2d") : null;
      return depth !== null;
    },
    draw(frame) {
      // Where motion is kept down nothing plays between the choosing and the run, so there is nothing to draw: the run comes the sooner.
      const chosen = (frame.lobby?.chosen ?? null) !== null;
      if (depth !== null && !(still && chosen))
        depth.show({
          alpha: frame.alpha,
          covered: frame.card === closeUp,
          previous: frame.previous,
          running: frame.running,
          scene: frame.scene ?? null,
          state: frame.state,
          time: frame.time,
          ...(frame.opening === undefined ? {} : { opening: frame.opening }),
          ...(frame.lobby === undefined ? {} : { lobby: frame.lobby }),
          ...(frame.close === undefined ? {} : { close: frame.close }),
        });
      else if (flat !== null) drawMap(flat, frame.state, frame.time / 1000);
      // The face in the corner is painted again whenever the chosen dragon changes.
      const next = depth?.face.now() ?? null;
      if (next !== face && showPortrait(next)) face = next;
      // While something is held up, the readouts, the backpack, the dragon's words and the card over the screen wait behind it.
      layer.show(frame.close === undefined ? frame.card : null);
      if (frame.close !== undefined) return;
      if (frame.scene !== undefined && frame.scene !== null) {
        speech.tell(frame.saying ?? null, frame.time);
        return;
      }
      hud.show(frame.state, frame.best, frame.time, depth?.forward() ?? north);
      pack.show(frame.state, frame.time);
      // (A run that is over has nothing more to say: the bubble goes.)
      if (frame.running || frame.state.ended)
        speech.show(frame.state, frame.time);
      else speech.quiet();
    },
    rest: (state, best, time) =>
      hud.show({ ...state, moment: 0 }, best, time, north),
    forward: () => depth?.forward() ?? north,
    choose(choice) {
      depth?.choose(choice);
      speech.speaker(dragonOf(choice.dragon).name);
    },
    deep: () => depth !== null,
    figure: (choice) => depth?.face.figure(choice) ?? Promise.resolve(null),
    lobbyReady: () => depth?.lobbyReady() ?? false,
    openingReady: () => depth?.openingReady() ?? false,
  };
}

// Paints the dragon's face into the portrait in the corner, over a dark round ground; true once done.
function showPortrait(image: ImageData | null): boolean {
  const canvas = document.getElementById("portrait");
  if (image === null || !(canvas instanceof HTMLCanvasElement)) return false;
  const context = canvas.getContext("2d");
  const scratch = document.createElement("canvas");
  scratch.width = image.width;
  scratch.height = image.height;
  const pen = scratch.getContext("2d");
  if (context === null || pen === null) return false;
  pen.putImageData(image, 0, 0);
  const ground = context.createRadialGradient(
    canvas.width / 2,
    canvas.height * 0.4,
    0,
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.7,
  );
  ground.addColorStop(0, "#1f4a50");
  ground.addColorStop(1, "#061214");
  context.fillStyle = ground;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(scratch, 0, 0, canvas.width, canvas.height);
  canvas.hidden = false;
  return true;
}
