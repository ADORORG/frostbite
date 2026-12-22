import { byInput } from "@frostbite/game-sdk/touch";

import {
  type OutfitId,
  outfitIds,
  outfitsFor,
  styles,
} from "../view/beast/outfit.ts";
import { type Dragon, dragonOf, dragons } from "../view/dragons/catalog.ts";
import type { Choice } from "../view/hero.ts";
import { element } from "./elements.ts";

// The carousel's card, over the three-dimensional ring: the dragon at the front, its name, what it is about and its four stats as bars,
// the outfits to pick from, and Choose. Left and right (the arrows, the keys, or a swipe) turn the ring; up and down change the outfit.
export interface LobbyPanel {
  choice(): Choice;
  show(on: boolean): void;
  shown(): boolean;
  step(by: number): void;
  dress(by: number): void;
}

const statNames = ["speed", "fire", "flight", "stealth"] as const;
const swipe = 40;

export function statsOf(
  dragon: Dragon,
): { readonly name: string; readonly value: number }[] {
  return statNames.map((name) => ({ name, value: dragon[name] }));
}

export function attachLobby(choose: () => void): LobbyPanel {
  const panel = element("lobby", "div");
  const name = element("lobby-name", "h2");
  const count = element("lobby-count", "p");
  const blurb = element("lobby-blurb", "p");
  const stats = element("lobby-stats", "dl");
  const outfits = element("lobby-outfits", "div");
  const hint = element("lobby-hint", "p");
  let index = 0;
  let outfit: OutfitId = "street";
  let on = false;
  const chips = outfitIds.map((id) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.textContent = styles[id].name;
    chip.dataset.outfit = id;
    chip.setAttribute("role", "radio");
    chip.addEventListener("click", () => {
      outfit = id;
      render();
    });
    return chip;
  });
  outfits.replaceChildren(...chips);
  const render = (): void => {
    const dragon = dragons[index] ?? dragonOf("tiger");
    name.textContent = dragon.name;
    count.textContent = `${String(index + 1)} / ${String(dragons.length)}`;
    blurb.textContent = dragon.blurb;
    stats.replaceChildren(
      ...statsOf(dragon).flatMap((stat) => {
        const term = document.createElement("dt");
        term.textContent = stat.name;
        const bar = document.createElement("dd");
        bar.style.setProperty("--fill", `${String(stat.value * 10)}%`);
        bar.setAttribute("aria-label", `${String(stat.value)} of 10`);
        return [term, bar];
      }),
    );
    // Only the outfits this dragon may wear (the bow is Pinky's alone).
    const allowed = outfitsFor(dragon.id);
    if (!allowed.includes(outfit)) outfit = "street";
    for (const chip of chips) {
      chip.hidden = !allowed.some((id) => id === chip.dataset.outfit);
      chip.setAttribute("aria-checked", String(chip.dataset.outfit === outfit));
    }
  };
  const step = (by: number): void => {
    index = (index + by + dragons.length) % dragons.length;
    render();
  };
  const dress = (by: number): void => {
    const allowed = outfitsFor((dragons[index] ?? dragonOf("tiger")).id);
    const at = allowed.indexOf(outfit);
    outfit = allowed[(at + by + allowed.length) % allowed.length] ?? outfit;
    render();
  };
  element("lobby-prev", "button").addEventListener("click", () => step(-1));
  element("lobby-next", "button").addEventListener("click", () => step(1));
  element("lobby-choose", "button").addEventListener("click", choose);
  window.addEventListener("keydown", (event) => {
    if (!on) return;
    const moves: Record<string, () => void> = {
      ArrowDown: () => dress(1),
      ArrowLeft: () => step(-1),
      ArrowRight: () => step(1),
      ArrowUp: () => dress(-1),
    };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    move();
  });
  let downX = Number.NaN;
  const stage = element("stage", "div");
  stage.addEventListener("pointerdown", (event) => {
    downX = event.clientX;
  });
  stage.addEventListener("pointerup", (event) => {
    const dx = event.clientX - downX;
    if (on && Math.abs(dx) > swipe) step(dx < 0 ? 1 : -1);
    downX = Number.NaN;
  });
  render();
  return {
    choice: () => ({
      dragon: (dragons[index] ?? dragonOf("tiger")).id,
      outfit,
    }),
    dress,
    show(next) {
      if (next === on) return;
      on = next;
      panel.hidden = !next;
      hint.textContent = byInput(
        "Left and right turn the ring, up and down change the outfit, Enter chooses.",
        "Swipe to turn the ring, tap an outfit, then tap your dragon or Choose.",
      );
    },
    shown: () => on,
    step,
  };
}
