import { byInput } from "@frostbite/game-sdk/touch";

import { momentOf } from "../rules/moments.ts";
import {
  airHopsOf,
  dashesOf,
  flightLevelOf,
  flyMaxOf,
  visionFor,
} from "../rules/powers.ts";
import { sight, skillsMost, speed } from "../rules/strength.ts";
import { ticksPerSecond } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import { grownWords } from "../script/grown.ts";
import { element } from "./elements.ts";

// The words over a skill's growing: what has grown, how far it has come (a mark for each step, the new one lighting up last), and what the
// dragon can do now that it could not. They come up as the power tears loose, and go with it.
export interface Grown {
  readonly name: string;
  readonly now: string;
  readonly step: number;
  readonly most: number;
}

const seconds = (ticks: number): string => (ticks / ticksPerSecond).toFixed(1);

export function grownOf(state: PlayState): Grown | null {
  if (momentOf(state) !== "power") return null;
  const step = state.felt[state.grew] ?? 0;
  const most = skillsMost[state.grew] ?? step;
  if (state.grew === speed)
    return {
      most,
      name: grownWords.speed.name,
      now: grownWords.speed.now(airHopsOf(state), dashesOf(state)),
      step,
    };
  if (state.grew === sight)
    return {
      most,
      name: grownWords.sight.name,
      now: grownWords.sight.now(seconds(visionFor(state))),
      step,
    };
  return {
    most,
    name: grownWords.wings.name,
    now: byInput(...grownWords.wings.now(seconds(flyMaxOf(state)))),
    step: flightLevelOf(state),
  };
}

// How far into the scene they come up (ticks): as it breaks loose.
const comesUp = 54;

export function createGrown(): (state: PlayState) => void {
  const card = element("grown", "div");
  const name = element("grown-name", "strong");
  const marks = element("grown-marks", "span");
  const now = element("grown-now", "span");
  let shown = "";
  return (state) => {
    const grown =
      state.tick - state.momentAt >= comesUp ? grownOf(state) : null;
    const key = grown === null ? "" : `${grown.name}${String(state.momentAt)}`;
    if (key === shown) return;
    shown = key;
    card.hidden = grown === null;
    if (grown === null) return;
    card.dataset.skill = String(state.grew);
    name.textContent = grown.name;
    now.textContent = grown.now;
    marks.replaceChildren(
      ...Array.from({ length: grown.most }, (_, k) => {
        const mark = document.createElement("span");
        mark.className =
          k === grown.step - 1 ? "new" : k < grown.step ? "had" : "";
        return mark;
      }),
    );
  };
}
