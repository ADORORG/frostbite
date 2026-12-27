import { byHand } from "../in-hand.ts";
import { full } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import { drinkWords } from "../script/lines.ts";
import { element } from "./elements.ts";

// How much the dragon's life needs watching, from 0 (it has plenty) to 1 (almost none left): the page's bar brightens with it, its potion
// lights up, the edges of the picture warm, its heart is heard, and it says so itself.
const worry = 0.55;
export const lifeOf = (state: PlayState): number =>
  state.ended || state.phase === "hatching"
    ? 0
    : Math.max(0, Math.min(1, 1 - state.health / (full * worry)));

// Shows it: called with each state, it writes to the page only when something changes.
export function createLifeWarning(): (state: PlayState) => void {
  const meter = element("health-meter", "div");
  const overlay = meter.closest<HTMLElement>(".overlay");
  const potion = overlay?.querySelector<HTMLElement>(".potion") ?? null;
  const ask = document.createElement("span");
  ask.className = "potion-ask";
  ask.hidden = true;
  potion?.append(ask);
  let shown = "";
  return (state) => {
    const life = Math.round(lifeOf(state) * 20) / 20;
    const wanted = life > 0 && state.potions > 0;
    const words = byHand(drinkWords[0], drinkWords[1]);
    const now = `${String(life)}:${String(wanted)}:${words}`;
    if (now === shown) return;
    shown = now;
    overlay?.style.setProperty("--worry", String(life));
    overlay?.classList.toggle("hurting", life > 0);
    meter.classList.toggle("low", life > 0);
    potion?.classList.toggle("wanted", wanted);
    ask.hidden = !wanted;
    if (wanted) ask.textContent = words;
  };
}
