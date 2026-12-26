import type { EffectName } from "./audio.ts";

// Sounds the picture makes that the run does not know about (a loose rock kicked across the floor): the view asks for them here, and the
// page plays them on its next frame.
const waiting: EffectName[] = [];

export function ask(effect: EffectName): void {
  if (waiting.length < 8) waiting.push(effect);
}

export function heard(): EffectName[] {
  return waiting.splice(0, waiting.length);
}
