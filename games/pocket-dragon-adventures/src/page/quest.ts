import { reachable } from "../rules/act.ts";
import { bananaCount, bananasBlasted } from "../rules/bananas.ts";
import { crossingBraziers } from "../rules/level.ts";
import { countOf } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { shrineReady } from "../rules/world.ts";
import { prompts, questTitle, steps } from "../script/lines.ts";

// The quest tracker in the corner of the screen, as the reference game shows it: the quest's title and its steps, each with how far along
// it is and ticked once done. While exploring it offers the eggs and whichever of the shrine's conditions are still to meet; once the
// shrine is ready, the banana bunch once it is out, and the Heart Egg. And the prompt for the one thing the dragon could reach for now.
export interface Step {
  readonly text: string;
  readonly done: boolean;
}

export interface Quest {
  readonly title: string;
  readonly steps: readonly Step[];
}

const counted = (text: string, have: number, of: number): Step => ({
  done: have >= of,
  text: `${text} (${String(Math.min(have, of))}/${String(of)})`,
});

export function questOf(state: PlayState): Quest {
  const eggs = counted(steps.eggs, countOf(state.eggs), 3);
  switch (state.phase) {
    case "escape":
      return {
        steps: [eggs, { done: false, text: steps.run }],
        title: questTitle.escape,
      };
    case "out":
      return {
        steps: [{ done: false, text: steps.incubator }],
        title: questTitle.out,
      };
    case "hatching":
      return {
        steps: [{ done: state.cause === "hatched", text: steps.wait }],
        title: questTitle.hatching,
      };
    case "explore":
      break;
  }
  if (shrineReady(state)) {
    const bunch =
      state.bananas.length === 0
        ? []
        : [counted(steps.bananas, bananasBlasted(state), bananaCount)];
    return {
      steps: [eggs, ...bunch, { done: false, text: steps.heart }],
      title: questTitle.explore,
    };
  }
  const lit = countOf(state.lit & crossingBraziers);
  const shown: Step[] = [
    eggs,
    counted(steps.crossing, lit, 4),
    counted(steps.runes, countOf(state.read), 3),
  ];
  return { steps: shown, title: questTitle.explore };
}

// What the act key would do now, or nothing.
export function promptOf(state: PlayState): string | null {
  if (state.ended) return null;
  const thing = reachable(state);
  return thing === null ? null : prompts[thing.kind];
}
