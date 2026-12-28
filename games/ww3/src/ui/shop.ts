import { mastered, signatures, studio } from "../rules/road/dance.ts";
import {
  arcadePrice,
  gearPrices,
  homePrices,
  lattePrice,
  shopping,
  tapePrice,
} from "../rules/road/shop.ts";
import type { RoadState } from "../rules/road/types.ts";
import { button, card, el } from "./dom.ts";
import {
  dances,
  gearTiers,
  homeTiers,
  shopWords,
  storeWords,
  streetWords,
  studioWords,
} from "./feed-words.ts";

// The high street's card: a tab for each store (the 3D view walks inside it), what is on its shelves, and what it sells: the next gear
// at the Drip Shop, the next home at Block Realty, a weekly errand at the others, each with its price in $DUN. And what a Dance
// Studio lesson taught.

// By store (the fronts' order): the rules' choice, its price, and the errand's bit (0 for the tiers).
const sales = (
  road: RoadState,
): readonly (readonly [number, number | undefined, number])[] => [
  [shopping.cafe, lattePrice, 1],
  [shopping.arcade, arcadePrice, 2],
  [shopping.gear, gearPrices[road.gear], 0],
  [shopping.tape, tapePrice, 4],
  [shopping.home, homePrices[road.home], 0],
];

export function offer(
  road: RoadState,
  store: number,
  choose: (choice: number) => void,
): HTMLButtonElement {
  const [choice, price, bit] = sales(road)[store] ?? [
    shopping.leave,
    undefined,
    0,
  ];
  const done = bit !== 0 && (road.errands & bit) !== 0;
  const what =
    store === 2
      ? gearTiers[road.gear] === undefined
        ? undefined
        : `${shopWords.gear}: ${gearTiers[road.gear] ?? ""}`
      : store === 4
        ? homeTiers[road.home + 1] === undefined
          ? undefined
          : `${shopWords.home}: ${homeTiers[road.home + 1] ?? ""}`
        : storeWords[store]?.[2];
  const label =
    what === undefined || price === undefined
      ? shopWords.maxed
      : done
        ? `${what} · ${streetWords.done}`
        : `${what} · ${price.toLocaleString("en-US")} ${shopWords.dun}`;
  const made = button(label, () => choose(choice), "choice");
  made.disabled =
    done || price === undefined || what === undefined || road.dun < price;
  return made;
}

export function shopCard(
  road: RoadState,
  store: number,
  choose: (choice: number) => void,
  visit: (store: number) => void,
): HTMLElement {
  const [name = "", shelves = ""] = storeWords[store] ?? [];
  const tabs = el("div", "tabs");
  storeWords.forEach(([label], index) =>
    tabs.append(
      button(label, () => visit(index), index === store ? "tab on" : "tab"),
    ),
  );
  const made = card(streetWords.title, [], []);
  made.append(
    tabs,
    el("h3", "", name),
    el("p", "", shelves),
    el("p", "", `${shopWords.dun} ${road.dun.toLocaleString("en-US")}`),
  );
  const actions = el("div", "choices");
  actions.append(
    offer(road, store, choose),
    button(shopWords.leave, () => choose(shopping.leave), "primary"),
  );
  made.append(actions);
  return made;
}

// After a lesson: the dance, and the signature dances so far.
export function lessonLines(road: RoadState): string[] {
  if (road.drill?.gym !== studio) return [];
  const learned = road.moves.at(-1) ?? 0;
  const lines = [dances[learned >> 2] ?? ""];
  if ((learned & 3) === 3) lines.push(studioWords.mastered);
  lines.push(
    `${studioWords.signature}: ${String(signatures(road))} (${String(mastered(road))} mastered)`,
  );
  return lines;
}
