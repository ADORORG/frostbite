import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../audio.ts";
import { aftershock } from "../quakes.ts";
import { exitLine } from "../rules/level.ts";
import { momentOf, shakeMoment } from "../rules/moments.ts";
import type { PlayState } from "../rules/types.ts";
import {
  hints,
  type Line,
  type Mood,
  mutters,
  shouts,
  warnings,
} from "../script/speech.ts";
import { inScene } from "../rules/guide.ts";
import { readingNow, wordsRead } from "../view/reading.ts";
import { element } from "./elements.ts";
import { writeWithCaps } from "./keycaps.ts";
import { hintOrder, meets } from "./talk/meets.ts";
import { createRemarks } from "./talk/remarks.ts";
import { drawFace, speakers } from "./talk/faces.ts";
import { sceneLine } from "./talk/second.ts";

// The dragon speaks: its face, its name and its words in a bubble low on the screen, coming out a letter at a time in its own growling
// voice. It warns as the Depths shake for each egg (over the scene, each warning more frightened than the last), says what to press as it
// comes up to each thing it can use, mutters at the aftershocks, shouts in the escape, murmurs along as it reads, and has something to say about most of what it sees and
// does (`talk/remarks.ts`). Everything it
// says comes from the run's state, so a replay says it again.
export interface Speech {
  show(state: PlayState, time: number): void;
  // After the end: only what it is given to say.
  tell(line: Line | null, time: number): void;
  // Says no more.
  quiet(): void;
  // Whose voice it is.
  speaker(name: string): void;
}

// How it talks in each mood: letters a second, and how long the words stay once said (so much, and so much more for each letter), slow
// enough for a nine-year-old to read.
export const manner: Readonly<
  Record<Mood, { readonly pace: number; readonly stay: number }>
> = {
  calm: { pace: 15, stay: 42 },
  urgent: { pace: 20, stay: 26 },
  worried: { pace: 16, stay: 36 },
};
const stayMs = 900;
// How long a calm line has stood finished before what to press may take its place.
const heardMs = 700;

export interface Said {
  readonly line: Line;
  // Whether it may break in on whatever is being said.
  readonly breaksIn: boolean;
}

// What the dragon has to say about what came to pass between two moments of a run; `said` is what it has said already.
export function sayingOf(
  before: PlayState,
  after: PlayState,
  said: ReadonlySet<string>,
): (Said & { readonly key: string }) | null {
  const loud = (key: string, line: Line | undefined) =>
    line === undefined ? null : { breaksIn: true, key, line };
  if (after.phase === "escape") {
    if (before.phase === "explore") return loud("falls", warnings[2]);
    if (inScene(after)) return null;
    if (after.front - after.x < 3_200 && !said.has("behind"))
      return loud("behind", shouts.behind);
    if (after.x < exitLine / 2 - 3_000 && !said.has("half"))
      return loud("half", shouts.half);
    return null;
  }
  if (after.phase === "out" && after.bornTick < 0)
    return said.has("out") ? null : loud("out", shouts.out);
  if (after.phase !== "explore") return null;
  const moment = momentOf(after);
  if (moment === "shake" && after.momentAt !== before.momentAt)
    return loud(
      `shake${String(after.moment)}`,
      warnings[after.moment - shakeMoment],
    );
  if (moment !== "none") return null;
  const shock = aftershock(before, after);
  if (shock !== null) {
    const lines = mutters[after.eggs === 0b11 ? 2 : 1] ?? [];
    const line = lines[shock % Math.max(1, lines.length)];
    return line === undefined
      ? null
      : { breaksIn: false, key: `shock${String(shock)}`, line };
  }
  for (const key of hintOrder)
    if (!said.has(key) && meets[key](after))
      return { breaksIn: false, key, line: hints[key] };
  return null;
}

// What is said in a scene of its own (Defu's, the kart's, the vines').
const sceneSaying = (before: PlayState, after: PlayState) => {
  const line = sceneLine(before, after);
  return line === null ? null : { ...line, breaksIn: true };
};
const calmVoice = ["voiceA", "voiceC", "voiceB"] as const;
const fearVoice = ["cryA", "cryC", "cryB"] as const;

export function createSpeech(voice: (effect: EffectName) => void): Speech {
  const box = element("speech", "div");
  const name = element("speech-name", "strong");
  const words = element("speech-words", "span");
  const heard = element("speech-heard", "span");
  const face = element("speech-face", "canvas");
  const said = new Set<string>();
  const remarks = createRemarks();
  let last: PlayState | null = null;
  let line: Line | null = null;
  let since = 0;
  let voiced = 0;
  let letters = -1;
  let wordsSaid = 0;
  let dragon = "";
  // Whether what is being said is only small talk.
  let light = false;
  const hush = (): void => {
    line = null;
    box.hidden = true;
  };
  const say = (next: Line, time: number, small = false): void => {
    light = small;
    line = { ...next, text: byInput(next.text, next.touch ?? next.text) };
    since = time;
    voiced = 0;
    letters = -1;
    box.hidden = false;
    box.dataset.mood = next.mood;
    // Read out whole by a screen reader, once; the letters appearing are only for the eye.
    heard.textContent = line.text;
    words.textContent = "";
    if (next.who !== undefined) voice(speakers[next.who].begins);
    else if (next.mood === "urgent") voice("roar");
    const portrait = document.getElementById("portrait");
    const pen = face.getContext("2d");
    box.dataset.who = next.who ?? "dragon";
    name.textContent =
      next.who === undefined ? dragon : speakers[next.who].name;
    if (next.who !== undefined) {
      if (pen !== null) drawFace(pen, face.width, next.who);
    } else if (portrait instanceof HTMLCanvasElement && pen !== null)
      pen.drawImage(portrait, 0, 0, face.width, face.height);
  };
  const waits: Line[] = [];
  // Lets the words out as far as they have come, a syllable at a time, and is done with them once they have stood long enough.
  const utter = (time: number): void => {
    if (line === null) return;
    const total = line.text.length;
    const { pace, stay } = manner[line.mood];
    const spoken = Math.min(total, Math.floor(((time - since) / 1000) * pace));
    if (spoken !== letters) {
      letters = spoken;
      writeWithCaps(words, line.text, spoken);
    }
    // A syllable every three letters or so, as long as there are words.
    const syllable = Math.floor(spoken / 3);
    if (syllable > voiced && spoken < total) {
      voiced = syllable;
      const letter = line.text.charCodeAt(spoken) % 3;
      const voices =
        line.who !== undefined
          ? speakers[line.who].voice
          : line.mood === "calm"
            ? calmVoice
            : fearVoice;
      voice(voices[letter] ?? "voiceA");
    }
    if (time - since > total * (1000 / pace + stay) + stayMs) hush();
  };
  return {
    show(state, time) {
      const before = last ?? state;
      last = state;
      if (state.tick < before.tick || (state.tick < 2 && said.size > 0)) {
        said.clear();
        remarks.clear();
        hush();
      }
      if (state.ended) {
        if (line !== null) hush();
        return;
      }
      // Reading, it murmurs each word as its eye comes to it, and says nothing else.
      const reading = readingNow(state);
      if (reading !== null) {
        if (line !== null) hush();
        const now = Math.floor(wordsRead(reading.reading, reading.s));
        if (now > wordsSaid) voice(calmVoice[now % 3] ?? "voiceA");
        wordsSaid = now;
        return;
      }
      wordsSaid = 0;
      const next = sceneSaying(before, state) ?? sayingOf(before, state, said);
      // What to press may break in on small talk, and on anything calm once it has been said and had a moment.
      const idle =
        line === null ||
        light ||
        (line.mood === "calm" &&
          time - since >
            (line.text.length * 1000) / manner.calm.pace + heardMs);
      const quiet = line === null;
      const remark = remarks.next(before, state, time, quiet, idle);
      if (next !== null && (next.breaksIn || line === null)) {
        said.add(next.key);
        say(next.line, time);
      } else if (remark !== null) say(remark.line, time, remark.light);
      utter(time);
    },
    tell(next, time) {
      if (next !== null) waits.push(next);
      if (line === null) {
        const first = waits.shift();
        if (first !== undefined) say(first, time);
      }
      utter(time);
    },
    quiet() {
      waits.length = 0;
      if (line !== null) hush();
    },
    speaker(who) {
      dragon = who;
      name.textContent = who;
    },
  };
}
