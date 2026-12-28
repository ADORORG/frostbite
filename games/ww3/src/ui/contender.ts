import { roster } from "../roster/index.ts";
import { setupFor } from "../rules/road/bookings.ts";
import {
  badgesOf,
  powerOf,
  ratingNeeded,
  ratingOf,
  ticketsFor,
} from "../rules/road/contender.ts";
import { booking, type RoadState } from "../rules/road/types.ts";
import { pick } from "../world/pick.ts";
import { button, el } from "./dom.ts";

// The main event, earned: the line in the quest box while the player works toward it (their rating, power and badges against what a
// contender needs), and the card when the top contender calls them out (who, the match, what the tickets will sell for, accept or not
// yet).

export const contenderWords = {
  rating: "Contender rating",
  power: "power",
  badges: "badges",
  needs:
    "Main event: practise at the outdoor rings, climb Mt. WAGMI, earn badges",
  calledOut: "CALLED OUT",
  match: "Genesis Mania main event · Iron-Node triple threat",
  tickets: "Ticket sales to you",
  accept: "Accept the fight",
  later: "Not yet",
  made: "THE FIGHT IS MADE",
  sold: "tickets sold · the town is papered with it",
  practice: "Practise at the outdoor rings? G takes you there",
} as const;

// The top contender: the first of the main event's two opponents.
export const contenderOf = (road: RoadState): number =>
  pick(setupFor(road, booking.main).entrants, 1).fighter;

export const ratingLine = (road: RoadState): string =>
  `${contenderWords.rating} ${String(ratingOf(road))}/${String(ratingNeeded)} · ${contenderWords.power} ${String(powerOf(road))} · ${contenderWords.badges} ${String(badgesOf(road))}`;

export function challengeCard(
  road: RoadState,
  accept: () => void,
  later: () => void,
): HTMLElement {
  const them = pick(roster, contenderOf(road));
  const made = el("div", "card low counter-card challenge-card");
  const actions = el("div", "choices");
  actions.append(
    button(contenderWords.accept, accept, "primary"),
    button(contenderWords.later, later),
  );
  made.append(
    el("p", "eyebrow", contenderWords.calledOut),
    el("h3", "", them.name),
    el("p", "", them.nick),
    el("p", "", contenderWords.match),
    el(
      "p",
      "tickets",
      `${contenderWords.tickets}: ${ticketsFor(road).toLocaleString("en-US")} $DUN`,
    ),
    actions,
  );
  return made;
}
