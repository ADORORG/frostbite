import { countOf, has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import {
  bestComboWord,
  packWords,
  scrollClues,
  skillWords,
} from "../script/lines.ts";
import { skillLines, skillNames } from "./skills.ts";
import { element } from "./elements.ts";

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

export const dunFor = {
  egg: 50,
  glyph: 10,
  potion: 5,
  scroll: 15,
  secret: 40,
  shard: 5,
} as const;

export const honorFor = {
  brazier: 10,
  egg: 100,
  glyph: 25,
  combo: 15,
  scroll: 10,
  secret: 30,
  trap: 20,
  vine: 15,
} as const;

export interface Counts {
  readonly eggs: number;
  readonly shards: number;
  readonly glyphs: number;
  readonly found: number;
  readonly lit: number;
  readonly burnt: number;
  readonly dark: number;
  readonly scrolls: number;
  readonly secrets: number;
  readonly combos: number;
}

export const countsOf = (state: PlayState): Counts => ({
  burnt: countOf(state.burnt),
  combos: state.combos,
  dark: countOf(state.dark),
  eggs: countOf(state.eggs),
  found: countOf(state.found),
  glyphs: countOf(state.read),
  lit: countOf(state.lit),
  scrolls: countOf(state.scrolls),
  secrets: countOf(state.broken),
  shards: countOf(state.shards),
});

export const purseOf = (c: Counts): number =>
  c.eggs * dunFor.egg +
  c.shards * dunFor.shard +
  c.glyphs * dunFor.glyph +
  c.found * dunFor.potion +
  c.scrolls * dunFor.scroll +
  c.secrets * dunFor.secret;

export const honorOf = (c: Counts): number =>
  c.eggs * honorFor.egg +
  c.glyphs * honorFor.glyph +
  c.lit * honorFor.brazier +
  c.burnt * honorFor.vine +
  c.dark * honorFor.trap +
  c.scrolls * honorFor.scroll +
  c.secrets * honorFor.secret +
  c.combos * honorFor.combo;

export interface Tx {
  readonly kind: "dun" | "honor";
  readonly text: string;
}

// What came in between two counts, $DUN and honor, in the order it is shown.
export function takings(before: Counts, after: Counts): Tx[] {
  const txs: Tx[] = [];
  const add = (key: keyof Counts, dun: number, honor: number): void => {
    for (let i = 0; i < after[key] - before[key]; i += 1) {
      if (dun > 0) txs.push({ kind: "dun", text: `+${String(dun)} $DUN` });
      if (honor > 0)
        txs.push({ kind: "honor", text: `+${String(honor)} Honor` });
    }
  };
  add("shards", dunFor.shard, 0);
  add("glyphs", dunFor.glyph, honorFor.glyph);
  add("found", dunFor.potion, 0);
  add("eggs", dunFor.egg, honorFor.egg);
  add("lit", 0, honorFor.brazier);
  add("burnt", 0, honorFor.vine);
  add("dark", 0, honorFor.trap);
  add("scrolls", dunFor.scroll, honorFor.scroll);
  add("secrets", dunFor.secret, honorFor.secret);
  add("combos", 0, honorFor.combo);
  return txs;
}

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
