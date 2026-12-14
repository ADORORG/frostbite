import type { Card } from "@frostbite/game-sdk/guide";
import { createGuideLayer } from "@frostbite/game-sdk/guide-layer";
import { isTouchScreen } from "@frostbite/game-sdk/touch";

import type { PlayState } from "../rules/types.ts";
import { drawMap, mapHeight, mapWidth } from "../screen/map.ts";
import { startingQuality } from "../view/stage.ts";
import { createDepthView, type DepthView } from "../view/view.ts";
import { element } from "./elements.ts";
import type { Hud } from "./hud.ts";
import { type Ground, north } from "./steer.ts";

// The screen and everything over it: the Forgotten Depths in three dimensions (made once the platform has answered, since making them
// takes a moment and the first-screen card covers the screen meanwhile) or, where WebGL 2 cannot be had, a flat map on the screen's own
// canvas; then the readouts, the tracker and the bars, and the card over the screen.
export interface ScreenFrame {
  readonly alpha: number;
  readonly best: number;
  // The first-screen card, the card after a run, or nothing.
  readonly card: Card | null;
  readonly previous: PlayState;
  readonly running: boolean;
  readonly state: PlayState;
  readonly time: number;
}

export interface Screen {
  // Makes the three-dimensional view; false where it cannot be made.
  readonly build: () => boolean;
  readonly draw: (frame: ScreenFrame) => void;
  // The way the camera looks, for steering by the screen.
  readonly forward: () => Ground;
}

export function createScreen(hud: Hud): Screen {
  const screen = element("screen", "canvas");
  const world = element("world", "canvas");
  const layer = createGuideLayer(screen);
  screen.width = mapWidth;
  screen.height = mapHeight;
  let depth: DepthView | null = null;
  let flat: CanvasRenderingContext2D | null = null;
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
      if (depth !== null)
        depth.show({
          alpha: frame.alpha,
          previous: frame.previous,
          running: frame.running,
          state: frame.state,
          time: frame.time,
        });
      else if (flat !== null) drawMap(flat, frame.state, frame.time / 1000);
      hud.show(frame.state, frame.best, frame.time);
      layer.show(frame.card);
    },
    forward: () => depth?.forward() ?? north,
  };
}
