import { byInput } from "@frostbite/game-sdk/touch";

import { guideOf } from "../rules/guide.ts";
import type { PlayState } from "../rules/types.ts";
import { cueKeys, cueWords } from "../script/lines.ts";
import { element } from "./elements.ts";

// The escape's cue: while the Depths fall, a big flashing card says what to do about the next danger and which key or button does it
// (HOP THE CRACK · SPACE, ROLL THROUGH · C, GET CLEAR OF THE ROCK, RUN WEST · SHIFT); it flashes hard when it is time, and is gone
// once the dragon is out.
export interface CueCard {
  show(state: PlayState): void;
}

export function createCue(): CueCard {
  const card = element("cue", "div");
  const key = element("cue-key", "span");
  const word = element("cue-word", "span");
  let shown = "";
  return {
    show(state) {
      const guide = guideOf(state);
      const now = guide === null ? "" : `${guide.cue}:${String(guide.now)}`;
      if (now === shown) return;
      shown = now;
      card.hidden = guide === null;
      if (guide === null) return;
      card.dataset.cue = guide.cue;
      card.classList.toggle("now", guide.now);
      const [keyboard, touch] = cueKeys[guide.cue];
      key.textContent = byInput(keyboard, touch);
      word.textContent = cueWords[guide.cue];
    },
  };
}
