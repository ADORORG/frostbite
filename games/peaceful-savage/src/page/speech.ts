import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../audio.ts";
import type { HeroId } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import type { Line, Speaker } from "../script/speech.ts";
import { syllables } from "../sound/speaking.ts";
import { createSeating } from "../view/seats.ts";
import { element } from "./elements.ts";
import { createSayings, isHere } from "./sayings.ts";

// The box the family talks in, low on the screen: who it is, their face, their name, and their words coming out a letter at a time in their
// own voice, while their lips move in the world. They say what has happened, help when you are stuck, and talk about nothing now and then.
export interface Speech {
  // Who is talking this moment (their words still coming out), if anyone.
  readonly talking: () => Speaker | null;
  // `quiet` while they had better not (a moment under way, a book open).
  show(
    state: PlayState | null,
    time: number,
    tugging: boolean,
    quiet: boolean,
  ): void;
}

// Letters a second, and how long the words stay once said: so much, and so much more a letter; slow enough for a nine-year-old to read.
const pace = 24;
const stayMs = 1_300;
const stayLetterMs = 42;

export const speechMs = (words: string): number =>
  words.length * (1_000 / pace + stayLetterMs) + stayMs;

// What they are called at home.
const names: Readonly<Record<Speaker, string>> = {
  ali: "Daddy",
  heerah: "Mama",
  kai: "Kai",
  sparky: "Sparky",
  zora: "Zora",
};

// Sparky has no portrait to film: he is drawn, a smiling light in three rings.
export function drawSparky(pen: CanvasRenderingContext2D, size: number): void {
  const c = size / 2;
  pen.clearRect(0, 0, size, size);
  const glow = pen.createRadialGradient(c, c, 0, c, c, c);
  glow.addColorStop(0, "#fff3c4");
  glow.addColorStop(0.35, "#ffc23d");
  glow.addColorStop(1, "rgba(70, 30, 110, 0)");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, size, size);
  pen.strokeStyle = "#ffe19a";
  pen.lineWidth = size * 0.018;
  for (let k = 0; k < 3; k += 1) {
    const lean = (k * Math.PI) / 3 + 0.3;
    pen.beginPath();
    pen.ellipse(c, c, size * 0.44, size * 0.16, lean, 0, Math.PI * 2);
    pen.stroke();
    pen.fillStyle = "#fffbe8";
    pen.beginPath();
    pen.arc(
      c + Math.cos(lean) * size * 0.44,
      c + Math.sin(lean) * size * 0.44,
      size * 0.03,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  const ball = pen.createRadialGradient(
    c * 0.88,
    c * 0.82,
    0,
    c,
    c,
    size * 0.24,
  );
  ball.addColorStop(0, "#fffbe0");
  ball.addColorStop(1, "#ffb52a");
  pen.fillStyle = ball;
  pen.beginPath();
  pen.arc(c, c, size * 0.225, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#3a1c08";
  for (const s of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(
      c + s * size * 0.078,
      c - size * 0.03,
      size * 0.026,
      size * 0.042,
      0,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  pen.strokeStyle = "#3a1c08";
  pen.lineCap = "round";
  pen.beginPath();
  pen.arc(c, c + size * 0.02, size * 0.095, 0.25, Math.PI - 0.25);
  pen.stroke();
}

export function createSpeech(
  sfx: (effect: EffectName) => void,
  faceOf: (hero: HeroId) => HTMLCanvasElement | null,
): Speech {
  const box = element("speech", "div");
  const name = element("speech-name", "strong");
  const words = element("speech-words", "span");
  const heard = element("speech-heard", "span");
  const face = element("speech-face", "canvas");
  const sayings = createSayings();
  const seating = createSeating();
  const faces = new Map<HeroId, HTMLCanvasElement>();
  let now: { readonly text: string; readonly who: Speaker } | null = null;
  let since = 0;
  let letters = -1;
  let syllable = 0;
  const hush = (): void => {
    now = null;
    box.hidden = true;
  };
  const show = (who: Speaker): void => {
    const pen = face.getContext("2d");
    if (pen === null) return;
    if (who === "sparky") {
      drawSparky(pen, face.width);
      return;
    }
    // Filmed once, when they first speak.
    const known = faces.get(who) ?? faceOf(who);
    pen.clearRect(0, 0, face.width, face.height);
    if (known === null) return;
    faces.set(who, known);
    pen.drawImage(known, 0, 0, face.width, face.height);
  };
  const say = (line: Line, lead: HeroId, time: number): void => {
    const who = line.who === "lead" ? lead : line.who;
    now = { text: byInput(line.words, line.touch ?? line.words), who };
    since = time;
    letters = -1;
    syllable = 0;
    box.hidden = false;
    box.dataset.who = who;
    box.dataset.mood = line.mood;
    name.textContent = names[who];
    // Read out whole by a screen reader, once; the letters appearing are only for the eye.
    heard.textContent = `${names[who]}: ${now.text}`;
    words.textContent = "";
    show(who);
  };
  // Lets the words out as far as they have come, a syllable at a time, and is done with them once they have stood long enough.
  const utter = (time: number): void => {
    if (now === null) return;
    const spoken = Math.min(
      now.text.length,
      Math.floor(((time - since) / 1_000) * pace),
    );
    if (spoken !== letters) {
      letters = spoken;
      words.textContent = now.text.slice(0, spoken);
    }
    const beat = Math.floor(spoken / 3);
    if (beat > syllable && spoken < now.text.length) {
      syllable = beat;
      const which = syllables[now.text.charCodeAt(spoken) % 3] ?? "A";
      if (now.text.charAt(spoken) !== " ") sfx(`${now.who}${which}`);
    }
    if (time - since > speechMs(now.text)) hush();
  };
  return {
    show(state, time, tugging, quiet) {
      if (state === null || state.lead === null || state.ended || quiet) {
        if (now !== null) hush();
        return;
      }
      const sat = seating.update(state, 0);
      const next = sayings.next(
        state,
        tugging,
        sat?.seat.kind ?? null,
        now === null,
      );
      if (
        next !== null &&
        (next.breaksIn || now === null) &&
        isHere(state, next.line.who)
      )
        say(next.line, state.lead, time);
      utter(time);
    },
    talking: () => (now !== null && letters < now.text.length ? now.who : null),
  };
}
