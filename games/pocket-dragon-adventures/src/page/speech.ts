import type { EffectName } from "../audio.ts";
import { aftershock } from "../quakes.ts";
import {
  braziers,
  eggs,
  exitLine,
  runeStones,
  traps,
  vines,
} from "../rules/level.ts";
import { momentOf, shakeMoment } from "../rules/moments.ts";
import { crackedWalls } from "../rules/secrets.ts";
import { has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { shrineReady } from "../rules/world.ts";
import {
  type HintKey,
  hints,
  type Line,
  mutters,
  shouts,
  warnings,
} from "../script/speech.ts";
import { inScene } from "../rules/guide.ts";
import { readingNow, wordsRead } from "../view/reading.ts";
import { element } from "./elements.ts";

// The dragon speaks: its face, its name and its words in a bubble low on the screen, coming out a letter at a time in its own growling
// voice. It warns as the Depths shake for each egg (over the scene, each warning more frightened than the last), says what to do about a
// thing the first time it comes near one, mutters at the aftershocks, shouts in the escape, and murmurs along as it reads. Everything it
// says comes from the run's state, so a replay says it again.
export interface Speech {
  show(state: PlayState, time: number): void;
  // Whose voice it is.
  speaker(name: string): void;
}

// Letters a second, how long the words stay once said, and how near a thing is before the dragon speaks of it (millimetres).
const lettersASecond = 34;
const stayMs = 1_700;
const nearby = 3_300;

interface Edges {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}
const point = (at: { readonly x: number; readonly z: number }): Edges => ({
  x0: at.x,
  x1: at.x,
  z0: at.z,
  z1: at.z,
});
const close = (state: PlayState, box: Edges): boolean =>
  Math.hypot(
    Math.max(box.x0 - state.x, 0, state.x - box.x1),
    Math.max(box.z0 - state.z, 0, state.z - box.z1),
  ) < nearby;

// What each hint is said about: true once the dragon is near one that is still there.
const meets: Readonly<Record<HintKey, (state: PlayState) => boolean>> = {
  begin: (state) => state.tick > 75,
  brazier: (state) =>
    braziers.some((at, k) => !has(state.lit, k) && close(state, point(at))),
  egg: (state) =>
    eggs
      .slice(0, 2)
      .some((at, k) => !has(state.eggs, k) && close(state, point(at))),
  rune: (state) =>
    runeStones.some((at, k) => !has(state.read, k) && close(state, point(at))),
  shrine: (state) => shrineReady(state) && state.eggs === 0b11,
  trap: (state) =>
    traps.some(
      (x, k) =>
        !has(state.dark, k) &&
        close(state, { x0: x, x1: x, z0: -22_000, z1: -18_000 }),
    ),
  vine: (state) =>
    vines.some((box, k) => !has(state.burnt, k) && close(state, box)),
  wall: (state) =>
    crackedWalls.some((box, k) => !has(state.broken, k) && close(state, box)),
};
const order: readonly HintKey[] = [
  "begin",
  "trap",
  "wall",
  "egg",
  "rune",
  "vine",
  "brazier",
  "shrine",
];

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
  if (after.phase === "out")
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
  for (const key of order)
    if (!said.has(key) && meets[key](after))
      return { breaksIn: false, key, line: hints[key] };
  return null;
}

const calmVoice = ["voiceA", "voiceC", "voiceB"] as const;
const fearVoice = ["cryA", "cryC", "cryB"] as const;

export function createSpeech(voice: (effect: EffectName) => void): Speech {
  const box = element("speech", "div");
  const name = element("speech-name", "strong");
  const words = element("speech-words", "span");
  const heard = element("speech-heard", "span");
  const face = element("speech-face", "canvas");
  const said = new Set<string>();
  let last: PlayState | null = null;
  let line: Line | null = null;
  let since = 0;
  let voiced = 0;
  let letters = -1;
  let wordsSaid = 0;
  const hush = (): void => {
    line = null;
    box.hidden = true;
  };
  const say = (next: Line, time: number): void => {
    line = next;
    since = time;
    voiced = 0;
    letters = -1;
    box.hidden = false;
    box.dataset.mood = next.mood;
    // Read out whole by a screen reader, once; the letters appearing are only for the eye.
    heard.textContent = next.text;
    words.textContent = "";
    if (next.mood === "urgent") voice("roar");
    const portrait = document.getElementById("portrait");
    const pen = face.getContext("2d");
    if (portrait instanceof HTMLCanvasElement && pen !== null)
      pen.drawImage(portrait, 0, 0, face.width, face.height);
  };
  return {
    show(state, time) {
      const before = last ?? state;
      last = state;
      if (state.tick < before.tick || (state.tick < 2 && said.size > 0)) {
        said.clear();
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
      const next = sayingOf(before, state, said);
      if (next !== null && (next.breaksIn || line === null)) {
        said.add(next.key);
        say(next.line, time);
      }
      if (line === null) return;
      const total = line.text.length;
      const spoken = Math.min(
        total,
        Math.floor(((time - since) / 1000) * lettersASecond),
      );
      if (spoken !== letters) {
        letters = spoken;
        words.textContent = line.text.slice(0, spoken);
      }
      // A syllable every four letters or so, as long as there are words.
      const syllable = Math.floor(spoken / 4);
      if (syllable > voiced && spoken < total) {
        voiced = syllable;
        const letter = line.text.charCodeAt(spoken) % 3;
        voice(
          (line.mood === "calm" ? calmVoice : fearVoice)[letter] ?? "voiceA",
        );
      }
      if (time - since > (total / lettersASecond) * 1000 + stayMs) hush();
    },
    speaker(who) {
      name.textContent = who;
    },
  };
}
