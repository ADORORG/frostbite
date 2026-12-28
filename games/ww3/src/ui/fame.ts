import { holds, merchOf, popularity, ticketsOf } from "../rules/road/fame.ts";
import { homePrices } from "../rules/road/shop.ts";
import type { RoadState } from "../rules/road/types.ts";
import { button, el } from "./dom.ts";
import { homeTiers } from "./feed-words.ts";

// Fame on the page: the takings card at home (popularity, what merch and tickets bring in a night, what is waiting to collect, and the
// next home up to spend it on), and the words for the spire's glass elevator and the roof over the penthouse.

export const fameWords = {
  takings: "Takings",
  popularity: "Popularity",
  merch: "merch",
  tickets: "tickets",
  night: "a night",
  holds: "the home holds",
  collect: "Collect",
  moveUp: "Move up to",
  best: "The best home there is",
  leave: "Leave it",
  liftUp: "Glass elevator up to the penthouse",
  liftLocked: "Penthouse only: buy it at Block Realty",
  roof: "Roof: a private match with",
  roofToday: "Fought on the roof today: sleep first",
} as const;

export function takingsCard(
  road: RoadState,
  collect: () => void,
  upgrade: () => void,
  leave: () => void,
): HTMLElement {
  const made = el("div", "card low counter-card takings-card");
  const actions = el("div", "choices");
  const price = homePrices[road.home];
  const next = homeTiers[road.home + 1];
  if (road.vault > 0)
    actions.append(
      button(
        `${fameWords.collect} ${String(road.vault)} $DUN`,
        collect,
        "primary",
      ),
    );
  if (price !== undefined && next !== undefined) {
    const move = button(
      `${fameWords.moveUp} ${next} · ${String(price)} $DUN`,
      upgrade,
    );
    move.disabled = road.dun < price;
    actions.append(move);
  } else actions.append(el("p", "", fameWords.best));
  actions.append(button(fameWords.leave, leave));
  made.append(
    el("p", "eyebrow", `${fameWords.takings} · ${String(road.vault)} $DUN`),
    el(
      "p",
      "",
      `${fameWords.popularity} ${String(popularity(road))} · ${fameWords.merch} ${String(merchOf(road))} + ${fameWords.tickets} ${String(ticketsOf(road))} ${fameWords.night} · ${fameWords.holds} ${String(holds(road))}`,
    ),
    actions,
  );
  return made;
}
