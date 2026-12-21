import { has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import {
  bestComboWord,
  packWords,
  scrollClues,
  skillWords,
} from "../script/lines.ts";
import { skillLines, skillNames } from "./skills.ts";
import { element } from "./elements.ts";
import { createFlyers } from "./flyers.ts";
import { createRelicShelf } from "./relics.ts";
import { countsOf, honorOf, purseOf, takings, type Counts } from "./tally.ts";

// The dragon's backpack, its honor and its $DUN purse, beside its face in the corner. The backpack folds away to one button (I, or a tap)
// and opens to show what it carries (eggs, shards, potions, the glyphs it has read, the braziers it has lit, the secret walls it has
// broken) and every clue scroll it has found, word for word. Honor counts its good deeds; the purse is a tally kept only in the game (no
// wallet, no chain, nothing that can be spent or sent anywhere). Every bit of honor and $DUN that comes in pops up over the corner, rises
// and fades away. All of it is worked out from the run's state, so a replay shows the same. The amounts are drafts for the owner.
export interface Pack {
  show(state: PlayState, time: number): void;
  // Opens or folds the backpack.
  toggle(): void;
}

export {
  countsOf,
  dunFor,
  honorFor,
  honorOf,
  purseOf,
  takings,
  type Counts,
  type Tx,
} from "./tally.ts";

// How long a popup stays (it rises and fades over this), and how far apart popups that come together start.
export const txMs = 2_600;
const staggerMs = 260;

export function createPack(): Pack {
  const slots = {
    eggs: element("pack-eggs", "strong"),
    glyphs: element("pack-glyphs", "strong"),
    lit: element("pack-lit", "strong"),
    potions: element("pack-potions", "strong"),
    shards: element("pack-shards", "strong"),
    walls: element("pack-walls", "strong"),
  };
  const honor = element("honor", "strong");
  const purse = element("purse", "strong");
  const box = element("pack", "div");
  const button = element("pack-toggle", "button");
  const panel = element("pack-panel", "div");
  const cluesHead = element("pack-clues-head", "p");
  const clueList = element("pack-clues", "ol");
  const popups = element("txs", "ol");
  const skillList = element("pack-skills", "ul");
  cluesHead.textContent = packWords.clues;
  const shelf = createRelicShelf();
  const flyers = createFlyers(document.getElementById("flyers"), button);
  element("pack-skills-head", "p").textContent = packWords.skills;
  let skillsShown = "";
  const shown = new Map<HTMLElement, string>();
  const write = (into: HTMLElement, text: string): void => {
    if (shown.get(into) === text) return;
    shown.set(into, text);
    into.textContent = text;
  };
  let last: Counts | null = null;
  let lastTick = -1;
  let cluesShown = "";
  let nextAt = 0;
  const live: { item: HTMLElement; until: number }[] = [];
  const toggle = (): void => {
    const open = box.dataset.open !== "true";
    box.dataset.open = String(open);
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  };
  button.addEventListener("click", toggle);
  document.addEventListener("keydown", (event) => {
    const typing =
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement;
    if (event.code === "KeyI" && !event.repeat && !typing) toggle();
  });
  return {
    show(state, time) {
      const now = countsOf(state);
      shelf.show(state);
      flyers.show(state, time);
      if (state.tick < lastTick || last === null) {
        for (const popup of live) popup.item.remove();
        live.length = 0;
      } else
        for (const tx of takings(last, now)) {
          const start = Math.max(time, nextAt);
          nextAt = start + staggerMs;
          const item = document.createElement("li");
          item.className = `tx ${tx.kind}`;
          item.textContent = tx.text;
          item.style.animationDelay = `${String(Math.round(start - time))}ms`;
          popups.append(item);
          live.push({ item, until: start + txMs });
        }
      for (let i = live.length - 1; i >= 0; i -= 1) {
        const popup = live[i];
        if (popup !== undefined && time > popup.until) {
          popup.item.remove();
          live.splice(i, 1);
        }
      }
      last = now;
      lastTick = state.tick;
      write(slots.eggs, `${String(now.eggs)}/3`);
      write(slots.shards, `${String(now.shards)}/24`);
      write(slots.potions, String(state.potions));
      write(slots.glyphs, `${String(now.glyphs)}/3`);
      write(slots.lit, String(now.lit));
      write(slots.walls, `${String(now.secrets)}/3`);
      write(honor, String(honorOf(now)));
      write(purse, String(purseOf(now)));
      const lines = skillLines(state);
      const skills = [
        ...skillNames.map(
          (skill, index) => `${skillWords[skill]}: ${lines[index] ?? ""}`,
        ),
        `${bestComboWord}: x${String(state.bestChain)}`,
      ];
      if (skills.join("|") !== skillsShown) {
        skillsShown = skills.join("|");
        skillList.replaceChildren(
          ...skills.map((text) => {
            const item = document.createElement("li");
            item.textContent = text;
            return item;
          }),
        );
      }
      const found = scrollClues.filter((_, index) => has(state.scrolls, index));
      const key = String(state.scrolls);
      if (key !== cluesShown) {
        cluesShown = key;
        clueList.replaceChildren(
          ...(found.length === 0 ? [packWords.none] : found).map((text) => {
            const item = document.createElement("li");
            item.textContent = text;
            return item;
          }),
        );
      }
    },
    toggle,
  };
}
