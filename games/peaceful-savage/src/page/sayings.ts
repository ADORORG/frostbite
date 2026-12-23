import { type HeroId, heroIds, ticksPerSecond } from "../rules/constants.ts";
import { zoneAt } from "../rules/geometry.ts";
import { aimOf } from "../rules/act.ts";
import type { News, PlayState } from "../rules/types.ts";
import {
  againLine,
  firstLines,
  greetings,
  greyLines,
  type Line,
  madeLines,
  newsLines,
  roomLines,
  type Speaker,
} from "../script/speech.ts";
import { chatter, wayLines } from "../script/ways.ts";
import { nextOf } from "../view/compass.ts";

// What there is to say about where a run has come to: something that has just happened, the way on when the story has stood still, the first
// time a thing matters, a room walked into; and, when there is nothing at all, something about nothing. All of it from the run's state.
export interface Saying {
  // Whether it may break in on what is being said.
  readonly breaksIn: boolean;
  readonly key: string;
  readonly line: Line;
}

const heroNamed = (detail: string): HeroId | undefined =>
  heroIds.find((hero) => hero === detail);

// What is said about news, by whoever it is for.
export function newsLine(news: News): Line | null {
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
    default:
      return newsLines[news.kind] ?? null;
  }
}

// Whether a speaker is there to speak: the lead always, the found once found, Sparky once forged.
export const isHere = (state: PlayState, who: Speaker | "lead"): boolean =>
  who === "lead" ||
  who === state.lead ||
  (who === "sparky" ? state.sparky : state.party.includes(who));

// How long a quiet lasts before somebody fills it.
const quietTicks = ticksPerSecond * 26;

export interface Sayings {
  // What to say now, if anything. `sat` is what the lead sits on, `quiet` whether nothing is being said.
  next(
    state: PlayState,
    tugging: boolean,
    sat: "seat" | "swing" | null,
    quiet: boolean,
  ): Saying | null;
}

export function createSayings(): Sayings {
  const said = new Set<string>();
  let heard = -1;
  let seen = -1;
  let spoke = 0;
  let pointed = 0;
  let wasTugging = false;
  let idle = 0;
  const once = (key: string, line: Line): Saying | null => {
    if (said.has(key)) return null;
    said.add(key);
    return { breaksIn: false, key, line };
  };
  // The first time a thing matters, each in its turn.
  const first = (
    state: PlayState,
    sat: "seat" | "swing" | null,
  ): Saying | null => {
    const start = once("start", firstLines.start);
    if (start !== null) return start;
    if (state.tick < spoke + ticksPerSecond * 2) return null;
    if (sat !== null) {
      const sitting = once(sat, firstLines[sat]);
      if (sitting !== null) return sitting;
    }
    if (state.spark < 25) {
      const dim = once("dim", firstLines.dim);
      if (dim !== null) return dim;
    }
    if (aimOf(state) !== null) {
      const act = once("act", firstLines.act);
      if (act !== null) return act;
    }
    const zone = zoneAt(state);
    return state.tick > ticksPerSecond * 12
      ? once(zone, roomLines[zone])
      : null;
  };
  return {
    next(state, tugging, sat, quiet) {
      if (state.tick < seen) {
        said.clear();
        heard = -1;
        spoke = 0;
        wasTugging = false;
        pointed = 0;
      }
      seen = state.tick;
      if (!quiet) spoke = state.tick;
      const news = state.news;
      if (news !== null && news.tick !== heard) {
        heard = news.tick;
        const line = newsLine(news);
        if (line !== null)
          return {
            breaksIn: true,
            key: `${news.kind}${String(news.tick)}`,
            line,
          };
      }
      const starts = tugging && !wasTugging;
      // Still standing still a good while later: said again, another way.
      const again =
        tugging && state.tick - spoke > ticksPerSecond * 14 && quiet;
      wasTugging = tugging;
      const next = nextOf(state);
      if ((starts || again) && next !== null) {
        const pair = wayLines[next.what];
        const line = pair[pointed % 2] ?? pair[0];
        pointed += 1;
        return { breaksIn: false, key: `way${String(state.tick)}`, line };
      }
      if (!quiet) return null;
      const now = first(state, sat);
      if (now !== null) return now;
      if (state.tick - spoke < quietTicks) return null;
      // Whoever is there and has something to say about nothing, one after another.
      for (let k = 0; k < chatter.length; k += 1) {
        const line = chatter[(idle + k) % chatter.length];
        if (line === undefined || !isHere(state, line.who)) continue;
        idle += k + 1;
        return { breaksIn: false, key: `idle${String(idle)}`, line };
      }
      return null;
    },
  };
}
