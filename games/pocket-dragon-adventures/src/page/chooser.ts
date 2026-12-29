import type { QuestId } from "../rules/quests.ts";
import { lostNews } from "../script/second.ts";
import { keepsStill } from "../still.ts";
import { dragonOf } from "../view/dragons/catalog.ts";
import type { Choice } from "../view/hero.ts";
import { throughAt } from "../view/lobby/lobby.ts";
import type { Phase } from "./buttons.ts";
import { element } from "./elements.ts";
import { attachLobby } from "./lobby.ts";

// Choosing a dragon before a run: the carousel's card while the ring is shown, then, once the player chooses, the chosen dragon leaping
// into the portal and the light flooding the screen, and the run beginning once it is through (at once, with no leap and no flash, where
// motion is to be kept down). After a run, the Dragons button goes back to the carousel.
export interface Chooser {
  // What to show this frame (the carousel, or nothing), and whether the run should begin now.
  frame(
    time: number,
    phase: Phase,
    ready: boolean,
  ): {
    readonly lobby: {
      readonly choice: Choice;
      readonly chosen: number | null;
    } | null;
    readonly begin: boolean;
    // Nothing is being played or shown: a run is over, or the carousel waits for a choice. A card may be held up.
    readonly resting: boolean;
  };
  // Start was pressed: true if it chose (the run begins once the leap is over), or if a choice is already playing out.
  press(time: number, phase: Phase): boolean;
  // A tap `across` the screen (0 to 1): true if it was to one side of the carousel, and turned it that way.
  turn(across: number): boolean;
  // The dragon chosen, by name; and the quest picked on the card.
  name(): string;
  choice(): Choice;
  quest(): QuestId;
  // The run has begun.
  started(): void;
  // The last rocket got away: said over the carousel, with what the run came to.
  lost(score: number, best: number): void;
  // Shows the Dragons button for the phase, and the second quest open or shut.
  phase(phase: Phase, lair: boolean): void;
}

export function attachChooser(
  start: () => void,
  choose: (choice: Choice) => void,
  back: () => void,
  still = keepsStill(),
): Chooser {
  const leapt = still ? 0 : throughAt;
  const lobby = attachLobby(start);
  const flash = element("flash", "p");
  const dragons = element("dragons", "button");
  dragons.addEventListener("click", back);
  let chosenAt = Number.NaN;
  let launched = false;
  return {
    frame(time, phase, ready) {
      const inLobby = phase === "ready" && ready;
      const chosen = Number.isNaN(chosenAt) ? null : (time - chosenAt) / 1000;
      lobby.show(inLobby && chosen === null);
      flash.classList.toggle(
        "on",
        !still &&
          phase === "ready" &&
          chosen !== null &&
          chosen > throughAt - 0.45,
      );
      const begin = chosen !== null && chosen >= leapt && !launched;
      if (begin) launched = true;
      return {
        begin,
        lobby: inLobby ? { choice: lobby.choice(), chosen } : null,
        resting: phase === "over" || (inLobby && chosen === null),
      };
    },
    phase(phase, lair) {
      lobby.open(lair);
      dragons.disabled = phase !== "over" && phase !== "after";
    },
    choice: () => lobby.choice(),
    name: () => dragonOf(lobby.choice().dragon).name,
    quest: () => lobby.quest(),
    press(time, phase) {
      if (!Number.isNaN(chosenAt)) return true;
      if (phase !== "ready" || !lobby.shown()) return false;
      choose(lobby.choice());
      chosenAt = time;
      return true;
    },
    turn(across) {
      if (!lobby.shown() || Math.abs(across - 0.5) < 0.2) return false;
      lobby.step(across < 0.5 ? -1 : 1);
      return true;
    },
    lost(score, best) {
      lobby.tell({
        score: `${lostNews.score} ${String(score)}, ${lostNews.best} ${String(best)}`,
        told: lostNews.told,
      });
    },
    started() {
      lobby.tell(null);
      chosenAt = Number.NaN;
      launched = false;
    },
  };
}
