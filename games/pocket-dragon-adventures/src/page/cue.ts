import { byInput } from "@frostbite/game-sdk/touch";

import { guideOf } from "../rules/guide.ts";
import type { PlayState } from "../rules/types.ts";
import { cueKeys, cueWords } from "../script/lines.ts";
import { element } from "./elements.ts";
import type { Ground } from "./steer.ts";

// The way out, shown: while the Depths fall (or the sanctum's gate comes down), a big card says what to do about the next danger and which
// key or button does it (HOP THE GAP, FLY OVER THE DROP, ROLL THROUGH, GET CLEAR OF THE ROCK, RUN THIS WAY), and under it a great arrow
// turns to point at where to go, as the camera sees it; the card swells when it is time, and both are gone once the dragon is out.
export interface CueCard {
  // `forward` is the way the camera looks along the floor.
  show(state: PlayState, forward: Ground): void;
}

// How far round from straight ahead (degrees, clockwise) a thing at `to` is for someone at `from` looking along `forward`.
export function turnTo(
  from: { readonly x: number; readonly z: number },
  to: { readonly x: number; readonly z: number },
  forward: Ground,
): number {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const ahead = dx * forward.x + dz * forward.z;
  const right = -dx * forward.z + dz * forward.x;
  return (Math.atan2(right, ahead) * 180) / Math.PI;
}

export function createCue(): CueCard {
  const card = element("cue", "div");
  const key = element("cue-key", "span");
  const word = element("cue-word", "span");
  const way = element("way", "div");
  let shown = "";
  // Kept running on past a half turn, so the arrow never spins the long way round.
  let turned = 0;
  return {
    show(state, forward) {
      const guide = guideOf(state);
      if (guide !== null) {
        const want = turnTo(state, guide, forward);
        turned += ((((want - turned) % 360) + 540) % 360) - 180;
        way.style.setProperty("--turn", `${String(Math.round(turned))}deg`);
      }
      const now = guide === null ? "" : `${guide.cue}:${String(guide.now)}`;
      if (now === shown) return;
      shown = now;
      card.hidden = guide === null;
      way.hidden = guide === null;
      if (guide === null) return;
      card.dataset.cue = guide.cue;
      way.dataset.cue = guide.cue;
      card.classList.toggle("now", guide.now);
      const [keyboard, touch] = cueKeys[guide.cue];
      key.textContent = byInput(keyboard, touch);
      word.textContent = cueWords[guide.cue];
    },
  };
}
