import { Color, type Object3D, type Vector3 } from "three";

import type { Glows } from "../fx/glow.ts";
import type { Particles } from "../fx/particles.ts";
import type { Lamp, Lighting } from "../lights.ts";
import type { Stage } from "../stage.ts";

// Playing a scene of its own (the opening, the carousel) on the stage the Depths are drawn on: the Depths, the dragon and everything about
// them are put away, the scene is shown, its glows, embers and smoke go into the same pools, its own lamps light it, and the air takes the
// scene's mood. When it is over, the Depths come back.
export interface OpeningParts {
  readonly stage: Stage;
  readonly glows: Glows;
  readonly smoke: Glows;
  readonly fire: Particles;
  readonly dust: Particles;
  readonly lighting: Lighting;
  readonly lamps: Lamp[];
  // What belongs to the Depths, put away while a scene plays (the parts that show and hide themselves are put away too).
  readonly world: readonly Object3D[];
}

export interface Mood {
  readonly air: Color;
  readonly density: number;
  readonly sky: string;
  readonly skyPower: number;
}

export const smoky: Mood = {
  air: new Color("#1c0b06"),
  density: 0.03,
  sky: "#ff7a3a",
  skyPower: 0.55,
};

export const glade: Mood = {
  air: new Color("#06141a"),
  density: 0.035,
  sky: "#6fb8d8",
  skyPower: 0.7,
};

// Draws a scene whose frame has already been set up (camera, glows from 0, lamps) with `shown` glows written.
export function playScene(
  parts: OpeningParts,
  scene: { readonly group: Object3D; readonly focus: Vector3 },
  shown: { readonly glows: number; readonly lens: number },
  mood: Mood,
  dt: number,
  time: number,
  draw: boolean,
): void {
  for (const part of parts.world) part.visible = false;
  scene.group.visible = true;
  const flying = parts.fire.update(dt, parts.glows, shown.glows);
  parts.glows.clearFrom(shown.glows + flying);
  parts.glows.commit(time);
  parts.smoke.clearFrom(parts.dust.update(dt, parts.smoke, 0));
  parts.smoke.commit(time);
  parts.lighting.update(parts.lamps, scene.focus, time, 0);
  parts.stage.air(mood.air, mood.density);
  parts.stage.sky.intensity = mood.skyPower;
  parts.stage.sky.color.set(mood.sky);
  parts.stage.lens(shown.lens);
  if (draw) parts.stage.render();
}

// Brings the Depths back (the parts that show and hide themselves do so on the next frame) and puts the scene away.
export function leaveScene(parts: OpeningParts, group: Object3D): void {
  for (const part of parts.world) part.visible = true;
  group.visible = false;
  parts.fire.clear();
  parts.dust.clear();
}
