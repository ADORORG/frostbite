import { Color, type Object3D } from "three";

import type { Glows } from "../fx/glow.ts";
import type { Particles } from "../fx/particles.ts";
import type { Lamp, Lighting } from "../lights.ts";
import type { Stage } from "../stage.ts";
import type { Opening } from "./opening.ts";

// Playing the opening on the stage the Depths are drawn on: the Depths, the dragon and everything about them are put away, the opening's
// forest is shown, its flames, embers and smoke go into the same pools of glows, its fires light it, and the air turns to a smoky dark
// red. When it is over, the Depths come back.
export interface OpeningParts {
  readonly stage: Stage;
  readonly glows: Glows;
  readonly smoke: Glows;
  readonly fire: Particles;
  readonly dust: Particles;
  readonly lighting: Lighting;
  readonly lamps: Lamp[];
  // What belongs to the Depths, put away while the opening plays (the parts that show and hide themselves are put away too).
  readonly world: readonly Object3D[];
}

const smokyAir = new Color("#1c0b06");

export function playOpening(
  parts: OpeningParts,
  opening: Opening,
  t: number,
  dt: number,
  time: number,
  draw: boolean,
): void {
  for (const part of parts.world) part.visible = false;
  opening.group.visible = true;
  parts.lamps.length = 0;
  const shown = opening.frame(
    t,
    dt,
    parts.stage.camera,
    parts.glows,
    parts.fire,
    parts.dust,
    parts.lamps,
  );
  const flying = parts.fire.update(dt, parts.glows, shown.glows);
  parts.glows.clearFrom(shown.glows + flying);
  parts.glows.commit(time);
  parts.smoke.clearFrom(parts.dust.update(dt, parts.smoke, 0));
  parts.smoke.commit(time);
  parts.lighting.update(parts.lamps, opening.focus, time, 0);
  parts.stage.air(smokyAir, 0.03);
  parts.stage.sky.intensity = 0.55;
  parts.stage.sky.color.set("#ff7a3a");
  parts.stage.lens(shown.lens);
  if (draw) parts.stage.render();
}

// Brings the Depths back (the parts that show and hide themselves do so on the next frame) and lets the opening go.
export function endOpening(parts: OpeningParts, opening: Opening): void {
  for (const part of parts.world) part.visible = true;
  parts.stage.scene.remove(opening.group);
  parts.fire.clear();
  parts.dust.clear();
  opening.dispose();
}
