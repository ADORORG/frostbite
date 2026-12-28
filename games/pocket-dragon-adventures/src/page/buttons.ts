import { pauseCopy } from "@frostbite/game-sdk/pause";

import { byHand, whenInHand } from "../in-hand.ts";
import type { Hands } from "./controls.ts";
import { element } from "./elements.ts";

// The buttons under the screen, for a mouse and for a keyboard's Tab: Start (Go again after a run), Pause, Fire (held, it breathes), Hop,
// Roll, Nova, Act, Drink and End run (which sends the run as it stands). None of them ever leaves its place: a button not on offer is greyed out,
// and Start is only made invisible while a run goes. The page's main is marked `running` during a run, so a touch screen shows its thumb
// buttons only then (`styles.css`). `ending` is the end of a run playing out (the hatching, or the dragon sitting down) before the card; `after`
// is what comes after the end of the second quest, with the ancient dragon and the credits.
export type Phase = "after" | "ending" | "over" | "ready" | "running";

export interface Buttons {
  readonly show: (phase: Phase) => void;
  readonly start: HTMLButtonElement;
}

export function attachButtons(hands: Hands): Buttons {
  const start = element("start", "button");
  const pause = element("pause", "button");
  const fire = element("fire", "button");
  const plays = (["hop", "roll", "nova", "act", "drink"] as const).map(
    (name) => {
      const button = element(name, "button");
      button.addEventListener("click", () => hands[name]());
      return button;
    },
  );
  const end = element("end", "button");
  whenInHand(() => sayPaused(...said));
  const main = start.closest("main");
  start.addEventListener("click", () => hands.start());
  end.addEventListener("click", hands.end);
  pause.addEventListener("click", hands.pause);
  fire.addEventListener("pointerdown", () => hands.fire(true));
  fire.addEventListener("pointerup", () => hands.fire(false));
  fire.addEventListener("pointerleave", () => hands.fire(false));
  // A keyboard (or a screen reader) presses a focused button with a click no pointer began: a short breath.
  fire.addEventListener("click", (event) => {
    if (event.detail !== 0) return;
    hands.fire(true);
    setTimeout(() => hands.fire(false), 600);
  });
  return {
    show(phase) {
      const going = phase === "running" || phase === "after";
      start.hidden = going;
      pause.disabled = !going;
      fire.disabled = !going;
      for (const button of plays) button.disabled = !going;
      end.disabled = !going;
      main?.classList.toggle("running", going);
    },
    start,
  };
}

// How to play with a controller, by the keys its buttons are (`in-hand.ts`): said in a run, and again whenever it is paused.
const heldWords =
  "The stick walks and Shift runs. F breathes fire, Space hops, C rolls, B blasts, X unleashes a plasma nova, E reaches, V is dragon vision, Q drinks a potion and P pauses.";

// The line under the screen for each phase: how to begin, and, in a run, how to play.
export function noteFor(phase: Phase): string {
  if (phase === "over" || phase === "ending") return "";
  if (phase === "after")
    return byHand(
      "The quest is done. Stay as long as you like, or press Enter to choose a new dragon.",
      "The quest is done. Stay as long as you like, or choose a new dragon.",
    );
  if (phase === "running")
    return byHand(
      "Arrows walk and Shift runs. F breathes fire, Space hops, C rolls, X unleashes a plasma nova, E reaches and Q drinks a potion.",
      "Drag to walk and further to run. Tap to reach, and tap the flask to drink. The buttons breathe fire, hop, roll and unleash a nova.",
      heldWords,
    );
  return byHand(
    "Press Enter to start the quest.",
    "Tap the screen to start the quest.",
    "Press Space to start the quest. Shift and X pick any other button.",
  );
}

// The Pause button's word and the line beside it, as the run stops and goes on.
let said: readonly [boolean, Phase] = [false, "ready"];
export function sayPaused(paused: boolean, phase: Phase): void {
  said = [paused, phase];
  element("main", "main").dataset.paused = String(paused);
  element("pause", "button").textContent = paused
    ? pauseCopy.resume
    : pauseCopy.pause;
  element("note", "p").textContent = paused
    ? byHand(
        pauseCopy.paused,
        pauseCopy.paused,
        `Paused. Press P to carry on. ${heldWords}`,
      )
    : noteFor(phase);
}
