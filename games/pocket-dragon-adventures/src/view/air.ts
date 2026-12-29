import { Color } from "three";

import type { PlayState } from "../rules/types.ts";
import type { Stage } from "./stage.ts";

// The air of the Depths: deep teal, smoky red as they come down, the evening's haze outside, and cold blue while dragon vision slows the
// world; the sky's light with it.
const deep = new Color("#08171a");
const dread = new Color("#2a0f0a");
const dusk = new Color("#c98f88");
const seeing = new Color("#123a6a");
const air = new Color();

export function setAir(stage: Stage, state: PlayState, outside: number): void {
  const escaping = state.phase === "escape" ? 1 : 0;
  air
    .copy(deep)
    .lerp(dread, escaping * 0.8)
    .lerp(dusk, outside)
    .lerp(seeing, state.vision > 0 ? 0.7 : 0);
  stage.air(air, 0.045 * (1 - outside) + 0.012 * outside);
  stage.sky.intensity = 1.1 + outside * 1.4;
  stage.sky.color.set(
    outside > 0.5 ? "#ffc9a8" : escaping > 0 ? "#b0584a" : "#4fa7b3",
  );
}
