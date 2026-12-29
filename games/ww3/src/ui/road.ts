import { roster } from "../roster/index.ts";
import { choicesFor } from "../rules/road/bookings.ts";
import { affordable, leverages, level, noBet } from "../rules/road/settle.ts";
import { phase, type RoadState } from "../rules/road/types.ts";
import { enterShop } from "../rules/road/shop.ts";
import { popularity } from "../rules/road/fame.ts";
import { canGoAgain, goAgain } from "../rules/road/manias.ts";
import { fameWords } from "./fame.ts";
import { button, card, el } from "./dom.ts";
import { homeTiers, streetWords } from "./feed-words.ts";
import { lessonLines, shopCard } from "./shop.ts";
import { methods, words } from "./words.ts";

// The Road's screens between the live parts: the week's story, the Commissioner's inspection, the three gyms, what a drill earned, the
// two bookings on offer, the bet, the Genesis Mania picks and undercard, each match's result, and the end of the Road. Each is a card
// whose buttons are the choices the rules accept on that screen.

export interface RoadCards {
  readonly choose: (choice: number) => void;
  // The high street's store on show, and walking into another.
  readonly store: number;
  readonly visit: (store: number) => void;
}

const nameOf = (index: number): string => roster[index]?.name ?? "";

// How many belts a Road has taken.
export function beltsOn(road: RoadState): number {
  let belts = 0;
  for (let bits = road.belts; bits > 0; bits >>= 1) belts += bits & 1;
  return belts;
}

// How blinged out a wrestler is on this Road: the gear bought at the Drip Shop, and a step more for each belt they hold.
export const blingOn = (road: RoadState): number =>
  Math.min(5, road.gear + beltsOn(road));

function standing(road: RoadState): HTMLElement {
  const row = el("p", "standing");
  row.textContent = `${words.level} ${String(level(road.xp))} · ${words.clout} ${String(road.clout)} · ${fameWords.popularity} ${String(popularity(road))} · ${words.dun} ${String(road.dun)} · ${homeTiers[road.home] ?? ""} · ${words.bling[blingOn(road)] ?? ""}`;
  return row;
}

export function roadCard(
  road: RoadState,
  cards: RoadCards,
): HTMLElement | null {
  const go = (label: string = words.goOn): HTMLButtonElement =>
    button(label, () => cards.choose(0), "primary");
  const me = nameOf(road.fighter);
  const head = `${road.mania > 0 ? `${words.mania(road.mania)} · ` : ""}${words.week(Math.max(1, road.week))} · ${me}`;
  let made: HTMLElement;
  switch (road.phase) {
    case phase.story:
      made = card(
        head,
        [
          road.week <= 1
            ? `The Golden Hash has found ${me}. Five weeks to the Main Event, and ${nameOf(road.partner)} has your back.`
            : "A new week on the Road. The Commissioner is watching, and so is the crowd.",
        ],
        [
          go(),
          button(streetWords.enter, () => cards.choose(enterShop), "choice"),
        ],
      );
      break;
    case phase.shop:
      made = shopCard(road, cards.store, cards.choose, cards.visit);
      break;
    case phase.inspect:
      made = card(
        "The Commissioner's inspection",
        [
          road.passed
            ? "Passed: your gear, your Clout and your level all check out."
            : "Not yet: more Clout, a higher level and proper ring gear will pass it.",
        ],
        [go()],
      );
      break;
    case phase.gym:
      made = card(
        head,
        [words.blingNext],
        words.gyms.map(([name, line], index) => {
          const pick = button(name, () => cards.choose(index), "choice");
          pick.title = line;
          return pick;
        }),
      );
      break;
    case phase.drilled:
      made = card(
        "Drill complete",
        [
          `${"★".repeat(road.stars)}${"☆".repeat(Math.max(0, 3 - road.stars))}`,
          ...lessonLines(road),
        ],
        [go()],
      );
      break;
    case phase.book:
      made = card(
        head,
        ["Two bookings are on offer this week. Pick one."],
        choicesFor(road).map((booked, index) =>
          button(
            words.bookings[booked] ?? "",
            () => cards.choose(index),
            "choice",
          ),
        ),
      );
      break;
    case phase.bet: {
      const options: HTMLButtonElement[] = [
        button(words.bets[0] ?? "", () => cards.choose(noBet), "choice"),
      ];
      leverages.forEach((times, index) => {
        for (const prop of [0, 1]) {
          const code = index | (prop << 2);
          if (!affordable(road, code)) continue;
          options.push(
            button(
              `${String(times)}x ${words.props[prop] ?? ""}`,
              () => cards.choose(code),
              "choice",
            ),
          );
        }
      });
      made = card(
        words.bookings[road.booking] ?? head,
        ["Back yourself with your $DUN, or just wrestle."],
        options,
      );
      break;
    }
    case phase.picks:
      made = card(
        "Genesis Mania: the undercard",
        ["Call the two big undercard matches before the Main Event."],
        words.picks.map((line, index) =>
          button(line, () => cards.choose(index), "choice"),
        ),
      );
      break;
    case phase.undercard: {
      const right =
        Number(road.undercard[2] === (road.picks & 1)) +
        Number(road.undercard[3] === ((road.picks >> 1) & 1));
      made = card(
        "Genesis Mania: the undercard",
        [`Your picks: ${String(right)} of 2 called right.`],
        [go(words.fight)],
      );
      break;
    }
    case phase.result: {
      const last = road.last;
      const lines =
        last === null
          ? []
          : [
              `${last.won ? words.won : words.lost} · ${methods[last.method] ?? ""}`,
              `+${String(last.clout)} ${words.clout} · +${String(last.xp)} XP · ${last.payout >= 0 ? "+" : ""}${String(last.payout)} ${words.dun}`,
            ];
      // The main event won below the ninth Mania: go again, a Mania up, or retire.
      made = canGoAgain(road)
        ? card(
            head,
            [...lines, `${words.mania(road.mania + 1)}: ${words.tougher}`],
            [
              button(
                `${words.goAgain}: ${words.mania(road.mania + 1)}`,
                () => cards.choose(goAgain),
                "primary",
              ),
              button(words.retire, () => cards.choose(0)),
            ],
          )
        : card(head, lines, [go()]);
      break;
    }
    case phase.over:
      made = card(
        "The Road is over",
        [`${words.legacy} ${String(road.score)}`],
        [],
      );
      break;
    default:
      return null;
  }
  made.append(standing(road));
  // Low in the picture, so the town, the stores and the ring stay in view above it.
  made.classList.add("low");
  return made;
}
