import { byHand, whenInHand } from "../in-hand.ts";
import {
  type OutfitId,
  outfitIds,
  outfitsFor,
  styles,
} from "../view/beast/outfit.ts";
import { type Dragon, dragonOf, dragons } from "../view/dragons/catalog.ts";
import { type QuestId, questIds } from "../rules/quests.ts";
import { kit } from "../script/kit.ts";
import { lairLocked, lairOpened, questCards } from "../script/second.ts";
import type { Choice } from "../view/hero.ts";
import { element } from "./elements.ts";

// The carousel's card, over the three-dimensional ring: the dragon at the front, its name, what it is about and its four stats as bars,
// the outfits to pick from, and Choose. Left and right (the arrows, the keys, or a swipe) turn the ring; up and down change the outfit, Q the quest.
export interface LobbyPanel {
  choice(): Choice;
  // The quest picked: the Forgotten Depths, or straight to Defu's Lair.
  quest(): QuestId;
  // Whether the second quest may be picked: not until the first has been won.
  open(lair: boolean): void;
  // What became of the last run, over the ring, until the next one: what happened, and what it came to.
  tell(news: { readonly told: string; readonly score: string } | null): void;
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
  const news = element("lobby-news", "p");
  element("lobby-credit", "p").textContent =
    `${kit.community}. ${kit.official}.`;
  // (There from the first, so that the card never grows under a finger.)
  const tellHow = (): void => {
    hint.textContent = byHand(
      "Left and right turn the ring, up and down change the outfit, Q swaps the quest, Enter chooses.",
      "Swipe to turn the ring, tap an outfit and a quest, then tap your dragon or Choose.",
      "The stick turns the ring and changes the outfit, Q swaps the quest, Space chooses.",
    );
  };
  tellHow();
  whenInHand(tellHow);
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
  let quest: QuestId = "depths";
  let opened = false;
  let played = false;
  const cards = questIds.map((id) => {
    const card = document.createElement("button");
    card.type = "button";
    card.dataset.quest = id;
    card.setAttribute("role", "radio");
    const about = document.createElement("small");
    card.append(questCards[id].name, about);
    card.addEventListener("click", () => pick(id));
    return card;
  });
  element("lobby-quests", "div").replaceChildren(...cards);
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
    for (const card of cards) {
      const id = card.dataset.quest === "lair" ? "lair" : "depths";
      const shut = id === "lair" && !opened;
      card.setAttribute("aria-checked", String(id === quest));
      card.setAttribute("aria-disabled", String(shut));
      const about = card.querySelector("small");
      if (about !== null)
        about.textContent = shut
          ? lairLocked
          : id === "lair" && card.classList.contains("fresh")
            ? lairOpened
            : questCards[id].about;
    }
  };
  // The second quest's card, before the first has been won, only shakes its head.
  const pick = (id: QuestId): void => {
    if (id === "lair" && !opened) {
      const card = cards.find((one) => one.dataset.quest === id);
      card?.classList.remove("refused");
      void card?.offsetWidth;
      card?.classList.add("refused");
      return;
    }
    quest = id;
    render();
  };
  const swap = (): void => pick(quest === "depths" ? "lair" : "depths");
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
      q: swap,
      Q: swap,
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
    open(lair) {
      if (lair === opened) return;
      opened = lair;
      if (!lair) quest = "depths";
      // Opened while they were playing, it is something new; remembered from before, it is not.
      for (const card of cards)
        card.classList.toggle(
          "fresh",
          lair && played && card.dataset.quest === "lair",
        );
      render();
    },
    quest: () => quest,
    show(next) {
      if (next === on) return;
      if (!next) played = true;
      on = next;
      panel.hidden = !next;
    },
    shown: () => on,
    step,
    tell(told) {
      news.hidden = told === null;
      if (told === null) return;
      const score = document.createElement("strong");
      score.textContent = told.score;
      news.replaceChildren(told.told, score);
    },
  };
}
