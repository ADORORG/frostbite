import { ticksPerSecond } from "../../rules/constants.ts";
import { zoneAt } from "../../rules/geometry.ts";
import type { PlayState } from "../../rules/types.ts";
import { firstLines, roomLines } from "../../script/speech.ts";
import { nextOf } from "../../view/compass.ts";
import { isHere, newsLine } from "./news.ts";
import { createOnward } from "./onward.ts";
import { besideOf, createPressing } from "./pressing.ts";
import type { Saying } from "./saying.ts";
import { createTips } from "./tips.ts";

// The family helping whoever plays: what has just happened first; then, beside something, what to press; then what to do next; then how to
// use their hands; and last a word about the room they are in. Everything here is worked out from the run's state and its ticks, so a paused
// game waits, and none of it can change a run. What to do in a challenge is said in the challenge's own panel (step-voice.ts).
export interface Hearing {
  // Whether what is being said, if anything is, may be broken in on by something of use.
  readonly idle: boolean;
  // Whether nobody is speaking.
  readonly quiet: boolean;
}

export interface Coach {
  // `sat` is what the lead sits on, and `tugging` whether the arrows show the way.
  next(
    state: PlayState,
    tugging: boolean,
    sat: "seat" | "swing" | null,
    hearing: Hearing,
  ): Saying | null;
}

const roomAfter = ticksPerSecond * 12;
const roomBreath = ticksPerSecond * 2;

export function createCoach(): Coach {
  const said = new Set<string>();
  const pressing = createPressing();
  const onward = createOnward();
  const tips = createTips();
  let heard = -1;
  let seen = -1;
  let spoke = 0;
  const once = (saying: Saying): Saying | null => {
    if (said.has(saying.key)) return null;
    said.add(saying.key);
    return saying;
  };
  return {
    next(state, tugging, sat, { idle, quiet }) {
      if (state.tick < seen) {
        said.clear();
        pressing.clear();
        onward.clear();
        tips.clear();
        heard = -1;
        spoke = 0;
      }
      seen = state.tick;
      if (!quiet) spoke = state.tick;
      const { news } = state;
      if (news !== null && news.tick !== heard) {
        heard = news.tick;
        const line = newsLine(news, state);
        if (line !== null && isHere(state, line.who))
          return {
            breaksIn: true,
            key: `${news.kind}${String(news.tick)}`,
            line,
          };
      }
      const start = once({ key: "start", line: firstLines.start });
      if (start !== null) return start;
      // Sat down, they rest: a word about how to get up, or go higher, and no more.
      if (sat !== null)
        return idle ? once({ key: `sat:${sat}`, line: firstLines[sat] }) : null;
      // Beside what the story waits for, what to press comes first; beside anything else, what the story waits for does.
      const arrived = besideOf(state)?.kind === nextOf(state)?.what;
      const press = pressing.next(state, idle && arrived);
      if (press !== null) return press;
      const on = onward.next(state, tugging, idle);
      if (on !== null) return on;
      const side =
        arrived || onward.pending() ? null : pressing.next(state, idle);
      if (side !== null) return side;
      const quietFor = quiet ? state.tick - spoke : -1;
      const tip = tips.next(state, quietFor);
      if (tip !== null) return tip;
      if (quietFor < roomBreath || state.tick < roomAfter) return null;
      const zone = zoneAt(state);
      return once({ key: `room:${zone}`, light: true, line: roomLines[zone] });
    },
  };
}

// Whether something said is over with: what to press at a thing, once the lead has left it or it is done.
export const isOver = (state: PlayState, key: string): boolean =>
  key.startsWith("press:") && `press:${besideOf(state)?.id ?? ""}` !== key;
