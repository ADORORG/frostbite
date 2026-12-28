import { byHand, inHand } from "../in-hand.ts";
import { guideOf } from "../rules/guide.ts";
import type { PlayState } from "../rules/types.ts";
import { inMoment } from "../rules/moments.ts";
import { cueKeys, cueWords, lostWords } from "../script/lines.ts";
import { pointWords } from "../script/second.ts";
import { element } from "./elements.ts";
import { pointedAt } from "./second-quest.ts";
import type { Ground } from "./steer.ts";

// The way out, shown: while the Depths fall (or the sanctum's gate comes down), a big card says what to do about the next danger and which
// key or button does it (HOP THE GAP, FLY OVER THE DROP, ROLL THROUGH, GET CLEAR OF THE ROCK, RUN THIS WAY), and under it a great arrow
// turns to point at where to go, as the camera sees it; the card swells when it is time, and both are gone once the dragon is out. In the
// second quest (and the secret garden) they show the way on: after the ship, to a key, a door, a lift, the vines.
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
      const out = guideOf(state);
      const to = out === null && !inMoment(state) ? pointedAt(state) : null;
      const guide = out ?? to;
      if (guide !== null) {
        const want = turnTo(state, guide, forward);
        turned += ((((want - turned) % 360) + 540) % 360) - 180;
        way.style.setProperty("--turn", `${String(Math.round(turned))}deg`);
      }
      const cue = out?.cue ?? "run";
      // With its back to the way out, that comes before anything else.
      const lost =
        out !== null &&
        state.phase === "escape" &&
        Math.abs(turnTo(state, out, forward)) > 100;
      const turn = !lost
        ? ""
        : state.vision === 0 && state.visionRest === 0
          ? "seeing"
          : "resting";
      const now =
        guide === null
          ? ""
          : `${turn}${out?.cue ?? to?.word ?? ""}:${String(guide.now)}:${inHand()?.E ?? ""}`;
      if (now === shown) return;
      shown = now;
      card.hidden = guide === null;
      way.hidden = guide === null;
      if (guide === null) return;
      card.dataset.cue = cue;
      way.dataset.cue = cue;
      card.classList.toggle("now", guide.now);
      const [keyboard, touch, words] =
        turn !== ""
          ? lostWords[turn]
          : to === null
            ? ([...cueKeys[cue], cueWords[cue]] as const)
            : pointWords[to.word];
      key.textContent = byHand(keyboard, touch);
      word.textContent = words;
    },
  };
}
