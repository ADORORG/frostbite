import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../audio.ts";
import type { HeroId } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import type { Mood, Speaker } from "../script/speech.ts";
import { syllables } from "../sound/speaking.ts";
import { createSeating } from "../view/seats.ts";
import { createCoach, isOver } from "./coach/coach.ts";
import { speakerOf } from "./coach/news.ts";
import type { Saying } from "./coach/saying.ts";
import { element } from "./elements.ts";
import { type Faces, names } from "./faces.ts";
import { plainOf, writeWithCaps } from "./keycaps.ts";

// The box the family talks in, low on the screen: who it is, their face, their name, and their words coming out a letter at a time in their
// own voice, while their lips move in the world. They help you play: what to press, what to do next, where to go (`coach/`). One voice at a
// time: what has happened breaks in on anything, help breaks in on small talk and on a line that has been read, and a line about a thing
// goes away as soon as the thing is done or left behind. A badge just earned, with what earned it written under it, is read first: whoever
// would talk waits until it has gone, and then says what they had to.
export interface Speech {
  // Whether the box is up, somebody's words in it.
  readonly up: () => boolean;
  // Who is talking this moment (their words still coming out), if anyone.
  readonly talking: () => Speaker | null;
  // `quiet` while they had better not (a moment under way, a book open); `waits` while a badge and its line are read.
  show(
    state: PlayState | null,
    time: number,
    tugging: boolean,
    quiet: boolean,
    waits?: boolean,
  ): void;
}

// How each mood talks: letters a second, and how long the words stay once said: so much, and so much more a letter; slow enough for a
// nine-year-old to read.
const pace: Readonly<Record<Mood, number>> = {
  calm: 19,
  open: 21,
  smile: 20,
  smirk: 19,
  worry: 21,
};
const stayMs = 1_300;
const stayLetterMs = 42;
// How long a line has stood finished before something of use may take its place; and how long any line stands before it is put away early.
const heardMs = 700;
const leastMs = 1_100;

export const speechMs = (words: string, mood: Mood = "calm"): number =>
  words.length * (1_000 / pace[mood] + stayLetterMs) + stayMs;

interface Said {
  readonly key: string;
  readonly length: number;
  readonly light: boolean;
  readonly mood: Mood;
  readonly plain: string;
  readonly saying: Saying;
  readonly text: string;
  readonly who: Speaker;
}

export function createSpeech(
  sfx: (effect: EffectName) => void,
  faces: Faces,
): Speech {
  const box = element("speech", "div");
  const name = element("speech-name", "strong");
  const words = element("speech-words", "span");
  const heard = element("speech-heard", "span");
  const face = element("speech-face", "canvas");
  const coach = createCoach();
  const seating = createSeating();
  let now: Said | null = null;
  // What is to be said once a badge has gone.
  let kept: Saying | null = null;
  let since = 0;
  let letters = -1;
  let syllable = 0;
  const hush = (): void => {
    now = null;
    box.hidden = true;
  };
  const say = (
    saying: Saying,
    lead: HeroId,
    sparky: boolean,
    time: number,
  ): void => {
    const { key, light = false, line } = saying;
    const who = speakerOf(line.who, lead, sparky);
    const text =
      line.own?.who === lead
        ? line.own.words
        : byInput(line.words, line.touch ?? line.words);
    const plain = plainOf(text);
    const { length } = plain;
    now = { key, length, light, mood: line.mood, plain, saying, text, who };
    since = time;
    letters = -1;
    syllable = 0;
    box.hidden = false;
    box.dataset.who = who;
    box.dataset.mood = line.mood;
    name.textContent = names[who];
    // Read out whole by a screen reader, once; the letters appearing are only for the eye.
    heard.textContent = `${names[who]}: ${plain}`;
    words.textContent = "";
    faces.show(face, who);
  };
  // Lets the words out as far as they have come, a syllable at a time, and is done with them once they have stood long enough.
  const utter = (time: number): void => {
    if (now === null) return;
    const { length, mood, plain } = now;
    const spoken = Math.min(
      length,
      Math.floor(((time - since) / 1_000) * pace[mood]),
    );
    if (spoken !== letters) {
      letters = spoken;
      writeWithCaps(words, now.text, spoken);
    }
    const beat = Math.floor(spoken / 3);
    if (beat > syllable && spoken < length) {
      syllable = beat;
      const which = syllables[plain.charCodeAt(spoken) % 3] ?? "A";
      if (plain.charAt(spoken) !== " ") sfx(`${now.who}${which}`);
    }
    if (time - since > speechMs(plain, mood)) hush();
  };
  // Whether something of use may take the place of what is being said.
  const idle = (time: number): boolean =>
    now === null ||
    now.light ||
    time - since > (now.length * 1_000) / pace[now.mood] + heardMs;
  return {
    show(state, time, tugging, quiet, waits = false) {
      if (state === null || state.lead === null || state.ended || quiet) {
        kept = null;
        if (now !== null) hush();
        return;
      }
      if (now !== null && time - since > leastMs && isOver(state, now.key))
        hush();
      const sat = seating.update(state, 0)?.seat.kind ?? null;
      if (waits) {
        // Whoever was in the middle of a line begins it again, unless what has happened gives them something else to say.
        if (now !== null && letters < now.length) kept = now.saying;
        kept =
          coach.next(state, tugging, sat, { idle: false, quiet: false }) ??
          kept;
        hush();
        return;
      }
      const had = kept !== null && !isOver(state, kept.key) ? kept : null;
      kept = null;
      const next =
        coach.next(state, tugging, sat, {
          idle: had === null && idle(time),
          quiet: now === null,
        }) ?? had;
      if (next !== null) say(next, state.lead, state.sparky, time);
      utter(time);
    },
    up: () => now !== null,
    talking: () => (now !== null && letters < now.length ? now.who : null),
  };
}
