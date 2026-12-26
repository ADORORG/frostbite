import type { EffectName } from "../audio.ts";
import type { Ground } from "../ground.ts";

// The next footstep on each kind of ground: three of each in turn, never the same twice running.
const steps: Readonly<Record<Ground, readonly EffectName[]>> = {
  grass: ["grassA", "grassC", "grassB"],
  gravel: ["gravelA", "gravelC", "gravelB"],
  moss: ["mossA", "mossC", "mossB"],
  stone: ["stoneA", "stoneC", "stoneB"],
  water: ["waterA", "waterC", "waterB"],
};
let count = 0;
export function nextStep(ground: Ground): EffectName {
  count += 1;
  return steps[ground][count % 3] ?? "stoneA";
}
