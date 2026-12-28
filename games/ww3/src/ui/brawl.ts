import { venue } from "../rules/match/props.ts";
import { brawlPrize } from "../rules/road/brawl.ts";
import { button, el } from "./dom.ts";
import { nameOf } from "./practice-words.ts";

// Brawls on the page: the words, and the card when a local squares up on the Undercity's platform or in the Mempool Arcade.

export const brawlWords = {
  squareUp: "Square up to",
  today: "Brawled today: sleep at home first",
  later: "Not now: finish what the week asks first",
  brawl: "Brawl here",
  away: "Walk away",
  squares: "SQUARES UP",
  subway:
    "Right here on the platform? No ropes, and the benches are fair game.",
  arcade:
    "Right here between the cabinets? No ropes: throw them into the machines.",
  won: "BRAWL WON",
  lost: "LOST THE BRAWL",
  clout: "Clout",
  thrown: "$DUN from the crowd",
  crashed: "into the scenery!",
  smashed: "SMASHED TO BITS!",
} as const;

// The win line on the banner after a brawl.
export const brawlWinLine = `+${String(brawlPrize.clout)} ${brawlWords.clout} · +${String(brawlPrize.dun)} ${brawlWords.thrown}`;

export function brawlCard(
  challenger: number,
  where: number,
  brawl: () => void,
  away: () => void,
): HTMLElement {
  const made = el("div", "card low counter-card brawl-card");
  const actions = el("div", "choices");
  actions.append(
    button(brawlWords.brawl, brawl, "primary"),
    button(brawlWords.away, away),
  );
  made.append(
    el("p", "eyebrow", `${nameOf(challenger)} ${brawlWords.squares}`),
    el("p", "", where === venue.subway ? brawlWords.subway : brawlWords.arcade),
    actions,
  );
  return made;
}
