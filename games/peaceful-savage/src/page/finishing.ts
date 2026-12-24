import type { PlayState } from "../rules/types.ts";
import type { HeroId } from "../rules/constants.ts";
import { homeAlready } from "../view/farewell.ts";
import type { Aside } from "./aside/aside.ts";
import type { Phase } from "./buttons.ts";
import type { CardMaker } from "./cards.ts";
import type { Ending } from "./ending.ts";
import type { StageHands } from "./stage-hands.ts";

// The end of a run, played out: for the lit tree, the film of the ancestors coming home first, and then the farewell, from where the film
// leaves the family; then the card after the run.
export interface Finishing {
  readonly aside: Pick<Aside, "settled">;
  readonly cards: Pick<CardMaker, "hear">;
  readonly deep: () => boolean;
  readonly ending: Pick<Ending, "begin">;
  readonly lead: () => HeroId;
  readonly now: () => number;
  readonly phase: (next: Phase) => void;
  readonly show: Pick<StageHands, "begin">;
}

export async function playOut(
  state: PlayState,
  { aside, cards, deep, ending, lead, now, phase, show }: Finishing,
): Promise<void> {
  const filmed = state.cause === "lit" && deep();
  if (filmed) {
    phase("ending");
    await aside.settled();
  }
  const already = filmed ? homeAlready * 1_000 : 0;
  // The lit tree's cards are pictures of the farewell.
  if (state.news?.kind === "lit")
    cards.hear(state.news, state, now() - already);
  phase(ending.begin(state.cause, already) ? "ending" : "over");
  show.begin(state.lead ?? lead(), already);
}
