import { attachTapToStart } from "@frostbite/game-sdk/touch-start";

import type { EffectName } from "./audio.ts";
import { deviceOf, keepTaps, page, stopAtButtons } from "./page.ts";
import type { Moment } from "./screen/happen.ts";
import { createDeal, type Deal } from "./ui/deal.ts";
import { heroFrame } from "./ui/guide-card.ts";
import { createLiving, type Living } from "./ui/living.ts";
import type { Hand } from "./ui/speech.ts";
import { createView, flatView, type GameView } from "./view.ts";
import { words } from "./words.ts";

// How the page opens: its buttons and taps are joined to what they do, and its screen is made and kept the size of its box.
export function wirePage(begin: () => void, pause: () => void): void {
  page.start.addEventListener("click", begin);
  page.pause.addEventListener("click", pause);
  // On a touch screen a tap on the screen starts a run; a tap on a panel's buttons is the button's own.
  attachTapToStart(page.stage, page.start);
  stopAtButtons(page.select, page.result);
  keepTaps(page.share, page.deal);
}

export async function openView(
  moment: Moment,
  touch: boolean,
): Promise<GameView> {
  const parts = {
    canvas: page.screen,
    moment,
    ratio: () => Math.min(2, window.devicePixelRatio || 1),
    room: () => heroFrame(page.screen, page.select, touch),
    touch,
  };
  const made = await createView(parts).catch(() => flatView(parts));
  if (typeof ResizeObserver === "function")
    new ResizeObserver(() => made.resize()).observe(page.stage);
  if (!made.depth) page.note.textContent = words.flat;
  return made;
}

// What keeps the player company: the cards, and the hero that speaks, points and warns.
export function keepCompany(
  sfx: (name: EffectName) => void,
  portrait: () => HTMLCanvasElement | null,
  hand: () => Hand,
  touch: boolean,
): { readonly deal: Deal; readonly living: Living } {
  const deal = createDeal(page.deal, portrait, () => sfx("select"));
  const living = createLiving({
    deal,
    device: deviceOf(touch),
    hand,
    sfx,
    signs: page.signs,
    speech: page.speech,
  });
  return { deal, living };
}
