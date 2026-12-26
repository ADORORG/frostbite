import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../audio.ts";
import type { PlayState } from "../rules/types.ts";
import { stepSaying } from "./coach/steps.ts";
import { element } from "./elements.ts";
import { type Faces, names } from "./faces.ts";
import { plainOf, writeWithCaps } from "./keycaps.ts";

// In a challenge there is no time to wait for words to come out a letter at a time: whoever you play is in its panel, their face and their
// name beside it, and what to press at this step stands there whole the moment the step begins, with one syllable of their voice.
export interface StepVoice {
  show(state: PlayState): void;
}

export function createStepVoice(
  sfx: (effect: EffectName) => void,
  faces: Faces,
): StepVoice {
  const panel = element("moment", "div");
  const face = element("moment-face", "canvas");
  const name = element("moment-name", "strong");
  const hint = element("moment-hint", "span");
  const heard = element("moment-heard", "span");
  let shown = "";
  return {
    show(state) {
      const next = stepSaying(state);
      const { lead } = state;
      if (next === null || lead === null || state.ended) {
        shown = "";
        return;
      }
      const key = `${lead}${String(state.moment?.since ?? 0)}${next.key}`;
      if (key === shown) return;
      if (shown === "") {
        panel.dataset.who = lead;
        name.textContent = names[lead];
        faces.show(face, lead);
      }
      shown = key;
      const { line } = next;
      const text = byInput(line.words, line.touch ?? line.words);
      writeWithCaps(hint, text);
      heard.textContent = `${names[lead]}: ${plainOf(text)}`;
      sfx(`${lead}${line.mood === "open" ? "B" : "A"}`);
    },
  };
}
