import type { NurseryRun } from "../bonus/nursery-run.ts";
import type { CardFacts, LastRun } from "../card/content.ts";
import { createCardPanel } from "./card-panel.ts";

// What the player has to share, and the button that offers it: the card of their last run (its facts read when it is opened), or the cards
// of a Sky Nursery visit that has just ended. All of it is one player's, so it goes when the player does.
export function createShareDesk({
  busy,
  button,
  facts,
  learn,
}: {
  // A run is going: no card is opened over it.
  readonly busy: () => boolean;
  readonly button: HTMLElement;
  readonly facts: (last: LastRun | null) => CardFacts;
  // Asks the platform again for the badges, so a run just checked counts on the card.
  readonly learn: () => Promise<void>;
}) {
  let last: LastRun | null = null;
  let visit: NurseryRun | null = null;
  const card = createCardPanel(() => button.focus());
  function open(): void {
    if (busy()) return;
    button.classList.remove("fresh");
    card.open(facts(last));
    void learn().then(() => card.update(facts(last)));
  }
  button.addEventListener("click", () =>
    visit === null ? open() : card.openNursery(visit.nursery()),
  );
  return {
    isOpen: (): boolean => card.isOpen(),
    // A run that counted just ended.
    played(run: LastRun): void {
      last = run;
      button.classList.add("fresh");
    },
    // Some run just ended: the Nursery visit it was, or none.
    visited(ended: NurseryRun | null): void {
      visit = ended;
    },
    // The player changed: nothing of the last one's is left to share.
    forget(): void {
      last = null;
      visit = null;
      button.classList.remove("fresh");
      card.close();
    },
  };
}
