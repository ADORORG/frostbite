import { homeNames, roster } from "../roster/index.ts";
import { foldable, smallScreen } from "./fold.ts";
import {
  dances,
  gearTiers,
  homeTiers,
  streetWords,
  symbols,
} from "./feed-words.ts";

// The world going on without you: a live feed across the top of the picture of what the other wrestlers of WW3 are up to, one
// continuous line streaming past like a news ticker, a new item every few seconds (a chain bought, a fence that zapped someone, a pin in
// another town, a dance mastered, a fight outside the café). It is the game's own world, made up as it goes from the roster; nobody
// else is connected, and nothing here changes a run. Its title folds it away; with reduced motion it holds the newest item still.

export interface WorldFeed {
  // Moves the feed on; it shows only where `visible` says (not over a live match).
  update(now: number, visible: boolean): void;
}

type Line = (
  a: string,
  b: string,
  town: string,
  pick: <T>(list: readonly T[]) => T | undefined,
) => string;

const lines: readonly Line[] = [
  (a, _b, _t, pick) =>
    `${a} just copped ${pick(gearTiers) ?? ""} at the Drip Shop`,
  (a, b, town) => `${a} pinned ${b} in ${town}`,
  (a, _b, _t, pick) =>
    `${a} moved into a ${(pick(homeTiers.slice(1)) ?? "").toLowerCase()}`,
  (a, _b, _t, pick) => `${a} mastered ${pick(dances) ?? ""}`,
  (a) => `whale alert: ${a} bet 10x on themselves`,
  (a, b) => `${a} and ${b} are brawling outside the GM Café`,
  (a, b) => `live on Testnet: ${a} vs ${b}`,
  (a) => `${a} rented TAPE-369. Again`,
  (a, _b, town) => `${a} got zapped by a shorted fence in ${town}`,
  (a, b) => `${a} landed the Moon Shot on ${b}`,
  (a, b) => `${a} laid ${b} to rest with a coffin`,
  (a) => `${a} topped the Mempool Arcade's high scores`,
  (a, b, town) => `${a} cut a promo on ${b} in ${town}`,
  (a, _b, _t, pick) =>
    `the Fate Gate's ${pick(symbols)?.[1] ?? ""} symbol picked ${a}`,
];

// How fast the line streams, in pixels a second, and how many items it keeps at most.
const speed = 42;
const kept = 12;

export function createWorldFeed(
  root: HTMLElement,
  random: () => number,
): WorldFeed {
  const page = root.ownerDocument;
  const title = foldable(root, streetWords.world, smallScreen(page));
  title.classList.add("world-title");
  const track = page.createElement("div");
  track.className = "world-track";
  const strip = page.createElement("p");
  strip.className = "world-strip";
  track.append(strip);
  root.append(title, track);
  const still =
    page.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)")
      .matches === true;
  const pool = roster.filter((w) => w.fighter.tier !== "npc");
  const towns = Object.values(homeNames);
  const pick = <T>(items: readonly T[]): T | undefined =>
    items[Math.floor(random() * items.length)];
  let next = 0;
  let last = -1;
  let offset = 0;
  const add = (): void => {
    const make = pick(lines);
    if (make === undefined) return;
    const text = make(
      pick(pool)?.name ?? "",
      pick(pool)?.name ?? "",
      pick(towns) ?? "",
      pick,
    );
    const item = page.createElement("span");
    item.className = "world-item";
    item.textContent = text.charAt(0).toUpperCase() + text.slice(1);
    if (still) strip.replaceChildren(item);
    else strip.append(item);
    while (strip.children.length > kept) strip.firstElementChild?.remove();
  };
  return {
    update(now, visible) {
      root.hidden = !visible;
      const dt = last < 0 ? 0 : Math.max(0, Math.min(0.1, now - last));
      last = now;
      // (Out of sight it waits: nothing on the page changes by itself before the first press.)
      if (!visible) return;
      if (now >= next) {
        next = now + 2.5 + random() * 3;
        add();
      }
      if (still) return;
      offset += dt * speed;
      // The line starts off the right edge; an item gone past the left edge is let go, and the line closes up behind it.
      const first = strip.firstElementChild;
      const width = first instanceof HTMLElement ? first.offsetWidth : 0;
      if (first !== null && width > 0 && offset > track.clientWidth + width) {
        first.remove();
        offset -= width;
      }
      strip.style.transform = `translateX(${String(-offset)}px)`;
    },
  };
}
