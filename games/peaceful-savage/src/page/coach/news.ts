import { type HeroId, heroIds } from "../../rules/constants.ts";
import { healedCount } from "../../rules/state.ts";
import { things } from "../../rules/things.ts";
import type { News, PlayState } from "../../rules/types.ts";
import { healedLines, threadLines } from "../../script/onward.ts";
import {
  againLine,
  fireLine,
  greetings,
  greyLines,
  type Line,
  madeLines,
  newsLines,
  type Speaker,
} from "../../script/speech.ts";

// What is said about something that has just happened, by whoever it is for; null for what needs no words.
const heroNamed = (detail: string): HeroId | undefined =>
  heroIds.find((hero) => hero === detail);

export function newsLine(news: News, state: PlayState): Line | null {
  const hero = heroNamed(news.detail);
  switch (news.kind) {
    case "found":
      return hero === undefined ? null : greetings[hero];
    case "made":
      return hero === undefined ? null : madeLines[hero];
    case "touch":
      return news.detail === "again" ? againLine : (newsLines.touch ?? null);
    case "greying":
      return greyLines[news.detail === "1" ? 0 : 1];
    case "thread":
      return threadLines[state.threads - 1] ?? null;
    case "healed": {
      const before = healedCount(state) - 2;
      return before < 0
        ? (newsLines.healed ?? null)
        : (healedLines[before % healedLines.length] ?? null);
    }
    case "thing": {
      const index = Number(news.detail);
      return things[index]?.id.startsWith("fire") === true &&
        state.thingsOn[index] === true
        ? fireLine
        : null;
    }
    default:
      return newsLines[news.kind] ?? null;
  }
}

// Whether a speaker is there to speak: the lead always, the found once found, Sparky once forged.
export const isHere = (state: PlayState, who: Line["who"]): boolean =>
  who === "lead" ||
  who === "guide" ||
  who === state.lead ||
  (who === "sparky" ? state.sparky : state.party.includes(who));

// Who it is that says a line: `guide` is Sparky once he is found, and the lead until then.
export const speakerOf = (
  who: Line["who"],
  lead: HeroId,
  sparky: boolean,
): Speaker =>
  who === "lead" ? lead : who === "guide" ? (sparky ? "sparky" : lead) : who;
