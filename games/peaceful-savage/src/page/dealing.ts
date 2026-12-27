import type { EffectName } from "../audio.ts";
import { createDealer } from "./card-deal.ts";
import type { CardPanel } from "./card-panel.ts";
import type { Card, CardMaker } from "./cards.ts";

// Every share card comes up the moment it is won, in every run: the run stands still, the card whirls in, and it is there to turn over, to
// share and to save (`card-panel.ts`), and then the run goes on from exactly where it stood. A card never talks over anything: it waits for
// a film, a coin in the air or a moment with the family to be over, behind any card before it. None is ever dropped, not even one won as the
// run ends: that one comes up on the last screen. The player may turn this off on the card itself; then a card is only dealt at the side of
// the screen, on its way to the backpack.
export interface Dealing {
  clear(): void;
  // `quiet`: whether there is nothing it would talk over; `playing`: whether there is a run to go on with.
  frame(quiet: boolean, playing: boolean): void;
  give(card: Card): void;
  // Asked before another run begins: whether a card is still to come up first. If one is, it comes now.
  owed(): boolean;
}

export function createDealing(parts: {
  readonly bump: () => void;
  readonly cards: Pick<CardMaker, "hurry" | "owes">;
  readonly panel: Pick<CardPanel, "deal" | "isOpen" | "left">;
  readonly sfx: (effect: EffectName) => void;
  // Whether the player wants each card held up.
  readonly up: () => boolean;
}): Dealing {
  const { panel } = parts;
  const deal = createDealer();
  let waiting: Card[] = [];
  return {
    clear() {
      waiting = [];
    },
    frame(quiet, playing) {
      if (!quiet || panel.isOpen()) return;
      const [next] = waiting;
      if (next === undefined) return;
      waiting = waiting.slice(1);
      parts.sfx("card");
      if (!parts.up()) {
        deal(next.faces);
        return;
      }
      panel.deal(next, {
        away: parts.bump,
        left: waiting.length,
        onward() {
          waiting = [];
        },
        playing,
      });
    },
    give(card) {
      waiting = [...waiting, card];
      panel.left(waiting.length);
    },
    owed() {
      if (!parts.up()) return false;
      const owes = parts.cards.owes();
      if (owes) parts.cards.hurry();
      return owes || waiting.length > 0;
    },
  };
}
