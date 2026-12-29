import { flag } from "../rules/road/flags.ts";
import { level } from "../rules/road/settle.ts";
import type { RoadState } from "../rules/road/types.ts";
import { button, el } from "./dom.ts";
import { foldable, smallScreen } from "./fold.ts";
import { shopWords, storeWords } from "./feed-words.ts";
import { createMinimap, type Minimap } from "./minimap.ts";
import { offer } from "./shop.ts";
import { createTalk, type Talk, type TalkOptions } from "./talk.ts";
import { questWords, ranks, townWords } from "./town-words.ts";

// What sits over the picture while the player walks their hometown: the week and their rank in the corner with what to do next, a
// banner when they arrive, what a neighbour says, the button for the door or person in front of them, and a store's counter when they
// order. It is built once and its words changed in place, so nothing flickers as they walk.

export interface Overlay {
  readonly root: HTMLElement;
  readonly map: Minimap;
  quest(head: string, rank: string, line: string, days: string): void;
  // The places worth going, numbered (1 to 9 or a tap heads there), the one being headed for marked.
  // The one quest showing now, glowing in the quest box.
  next(label: string): void;
  // The door or person in front of the player: what using it does, and whether it can be used now (null for nothing in reach).
  prompt(label: string | null, usable: boolean): void;
  // Somebody says something, in the speaking box.
  readonly talk: Talk;
  banner(big: string, small: string, seconds: number): void;
  counter(card: HTMLElement | null): void;
  open(): boolean;
  tick(dt: number): void;
}

// The player's standing on the Road: a newbie until they level up, a champion once they hold a belt, a legend once they win it all.
export function rankOf(road: RoadState): string {
  if ((road.flags & flag("genesis-champion")) !== 0) return ranks[4];
  if (road.belts !== 0) return ranks[3];
  const reached = level(road.xp);
  return reached >= 5 ? ranks[2] : reached >= 3 ? ranks[1] : ranks[0];
}

const silent: TalkOptions = {
  face: () => undefined,
  voice: () => undefined,
};

export function createOverlay(
  onUse: () => void,
  talks: TalkOptions = silent,
): Overlay {
  const root = el("section", "explore");
  const chip = el("span", "rank");
  const head = el("span", "week");
  const line = el("p", "goal");
  const quest = el("div", "quest");
  const top = el("p", "quest-top");
  const days = el("p", "days");
  top.append(chip, head);
  const now = el("p", "next-quest");
  // The quest box folds to its one glowing quest line.
  const fold = foldable(quest, questWords.box, smallScreen(document));
  quest.append(fold, top, line, now, days, el("p", "how", townWords.howTo));
  const map = createMinimap();
  const talk = createTalk(talks);
  const banner = el("div", "arrival");
  const big = el("p", "big");
  const small = el("p", "small");
  banner.append(big, small);
  const use = button("", onUse, "use");
  use.dataset["key"] = "J";
  const slot = el("div", "counter");
  root.append(quest, map.root, banner, talk.root, use, slot);
  let bannerLeft = 0;
  const set = (node: HTMLElement, text: string): void => {
    if (node.textContent !== text) node.textContent = text;
  };
  use.hidden = true;
  banner.hidden = true;
  return {
    banner(bigText, smallText, seconds) {
      set(big, bigText);
      set(small, smallText);
      banner.hidden = false;
      bannerLeft = seconds;
    },
    counter(card) {
      slot.replaceChildren(...(card === null ? [] : [card]));
      root.classList.toggle("ordering", card !== null);
    },
    map,
    open: () => slot.childElementCount > 0,
    prompt(label, usable) {
      use.hidden = label === null;
      set(use, label ?? "");
      use.disabled = !usable;
    },
    next(label) {
      set(now, `${questWords.title} · ${label}`);
    },
    quest(headText, rank, goal, dayText) {
      set(chip, rank);
      set(head, headText);
      set(line, goal);
      set(days, dayText);
    },
    root,
    talk,
    tick(dt) {
      bannerLeft -= dt;
      if (bannerLeft <= 0) banner.hidden = true;
      talk.tick(dt);
    },
  };
}

// A store's counter: what it sells today and the $DUN to pay for it, and Done to step back from the counter.
export function counterCard(
  road: RoadState,
  store: number,
  choose: (choice: number) => void,
  done: () => void,
): HTMLElement {
  const [name = "", shelves = ""] = storeWords[store] ?? [];
  const made = el("div", "card low counter-card");
  const actions = el("div", "choices");
  actions.append(
    offer(road, store, choose),
    button(townWords.done, done, "primary"),
  );
  made.append(
    el("h3", "", name),
    el("p", "", shelves),
    el("p", "", `${shopWords.dun} ${road.dun.toLocaleString("en-US")}`),
    actions,
  );
  return made;
}

// The Underground's metro: a train to any district (off in the middle of its court), or Done to stay on the platform.
