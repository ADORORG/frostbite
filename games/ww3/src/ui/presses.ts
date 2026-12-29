import { climbGym, failing, summit } from "../rules/road/climb.ts";
import { battleGym } from "../rules/road/battle.ts";
import { bowlGym, lipTick, lipWindow, playersLip } from "../rules/road/bowl.ts";
import { danceWindow, studio } from "../rules/road/dance.ts";
import { cueOpen, liftAt, liftHalfWidth } from "../rules/road/drills.ts";
import {
  breathAt,
  breathGym,
  breaths,
  breathWindow,
} from "../rules/road/flow.ts";
import { classGym, runwayGym } from "../rules/road/practice.ts";
import type { Drill } from "../rules/road/types.ts";
import { beat, onBeat, walkoutGym } from "../rules/road/walkout.ts";
import { mode, type MatchState } from "../rules/match/types.ts";
import { battleRound } from "./practice.ts";
import { trickNames } from "./practice-words.ts";

// What the stick and the three round buttons do right now, for the page to write on them: each its word, and whether it is the one to
// press (it glows), and which way to hold the stick. So whatever the player is in the middle of, the buttons on the screen say it.

export interface Press {
  readonly word: string;
  readonly now: boolean;
}
export interface Presses {
  // Which of the eight ways to hold it glows too, if one does.
  readonly stick: (Press & { readonly way?: number }) | null;
  readonly buttons: readonly [Press | null, Press | null, Press | null];
}

const press = (word: string, now = false): Press => ({ now, word });
const every = (word: string, now: boolean): Presses["buttons"] => [
  press(word, now),
  press(word, now),
  press(word, now),
];

export const walkingPresses = (
  usable: boolean,
  riding: boolean,
  inTown: boolean,
): Presses => ({
  buttons: [
    press("Use", usable),
    inTown ? press(riding ? "Step off" : "Board") : null,
    press("Dance"),
  ],
  stick: press("Walk"),
});

const reach = 1_300;
export function matchPresses(match: MatchState): Presses {
  const you = match.wrestlers[0];
  const stick = press("Move");
  if (you === undefined) return { buttons: every("Strike", false), stick };
  const reversing =
    match.tick >= you.reverseFrom && match.tick <= you.reverseUntil;
  const full = you.momentum >= 1_000;
  switch (you.mode) {
    case mode.pinned:
      return { buttons: every("Kick out!", true), stick: null };
    case mode.held:
      return { buttons: every("Break free!", true), stick: null };
    case mode.holding:
      return { buttons: every("Squeeze!", true), stick: null };
    case mode.tieHeld:
    case mode.tossed:
      return {
        buttons: [null, press("Reverse!", reversing), null],
        stick: null,
      };
    case mode.tieLead:
      return {
        buttons: [
          press("Knee"),
          press("Throw", true),
          full ? press("Finisher!", true) : null,
        ],
        stick: press("Pick a throw", true),
      };
    case mode.down:
      return {
        buttons: [null, null, you.flow === 1 ? press("Flow!", true) : null],
        stick: null,
      };
    default: {
      const floored = match.wrestlers.some(
        (other) =>
          other.team !== you.team &&
          other.mode === mode.down &&
          Math.hypot(other.x - you.x, other.z - you.z) < reach,
      );
      return {
        buttons: [
          press(floored ? "Stomp" : "Strike"),
          press(floored ? "Pin!" : "Grapple", floored),
          full
            ? press("Finisher!", true)
            : you.item >= 0
              ? press("Use it!", true)
              : press(floored ? "Hold" : "Taunt"),
        ],
        stick,
      };
    }
  }
}

const words = ["Strike", "Grapple", "Special"] as const;
const only = (
  button: number,
  word: string,
  now: boolean,
): Presses["buttons"] => [
  button === 0 ? press(word, now) : null,
  button === 1 ? press(word, now) : null,
  button === 2 ? press(word, now) : null,
];
// A move of the stick and a button together, as the dances and the tricks are kept: the way it is held (8 for none), then the button.
const together = (
  move: number,
  names: readonly string[],
  now: boolean,
): Presses => {
  const way = move >> 2;
  return {
    buttons: only(move & 3, names[move & 3] ?? "", now),
    stick: way < 8 ? { ...press("Hold", now), way } : null,
  };
};
const nothing: Presses = { buttons: [null, null, null], stick: null };

export function drillPresses(drill: Drill, surge = 0): Presses {
  const { gym } = drill;
  if (gym === walkoutGym || gym === runwayGym) {
    const on = drill.tick % beat;
    const now = Math.min(on, beat - on) <= onBeat;
    return {
      buttons: [press("Flex", now), press("Point", now), press("Dance", now)],
      stick: { ...press("Walk", true), way: 2 },
    };
  }
  if (gym === climbGym)
    return {
      buttons: [
        null,
        null,
        failing(drill) ? press("Power up!", surge === 0) : null,
      ],
      stick: { ...press("Climb", true), way: drill.at < summit ? 2 : 6 },
    };
  if (gym === breathGym) {
    const next = breathAt(Math.min(drill.at, breaths - 1));
    return {
      buttons: every("Breathe", Math.abs(drill.tick - next) <= breathWindow),
      stick: null,
    };
  }
  if (gym === battleGym) {
    const { calling } = battleRound(drill.tick);
    return calling ? nothing : together(drill.code[drill.at] ?? 0, words, true);
  }
  if (gym === bowlGym) {
    if (!playersLip(drill.at)) return nothing;
    const now = Math.abs(drill.tick - lipTick(drill.at)) <= lipWindow;
    if (drill.cue >= 0) return together(drill.cue, trickNames, now);
    const [flip, grab, spin] = trickNames;
    return {
      buttons: [press(flip, now), press(grab, now), press(spin, now)],
      stick: press("Any way"),
    };
  }
  if (gym === studio || gym === classGym)
    return drill.cue < 0
      ? nothing
      : together(
          drill.cue,
          words,
          Math.abs(drill.tick - drill.cueAt) <= danceWindow,
        );
  if (gym === 0)
    return {
      buttons: every(
        "Lift!",
        Math.abs(liftAt(drill.tick) - drill.zone) <= liftHalfWidth(drill.score),
      ),
      stick: null,
    };
  if (gym === 1) {
    const open =
      drill.cue >= 0 &&
      drill.tick >= drill.cueAt &&
      drill.tick < drill.cueAt + cueOpen;
    return {
      buttons: only(1, "Parry!", open),
      stick: open ? { ...press("Hold", true), way: drill.cue } : null,
    };
  }
  const due = drill.code[drill.at] ?? 0;
  return { buttons: only(due, words[due] ?? "", true), stick: null };
}
