import { roster } from "../roster/index.ts";
import { plainly, withCaps } from "./caps.ts";
import { el } from "./dom.ts";

// The speaking box (from the living game kit): whoever is speaking, their own face and name, and one line at a time low on the picture,
// coming out a letter at a time in their own voice, slow enough for a nine-year-old. The buttons it names are drawn as buttons. One
// voice at a time: help breaks in on small talk, and small talk is dropped if anybody is speaking.

export interface Line {
  readonly text: string;
  // The wrestler speaking (a number in the roster).
  readonly who: number;
  // Excited lines come faster, and the box jumps with them.
  readonly excited?: boolean;
  // Small talk: said only if nobody is speaking.
  readonly light?: boolean;
}

export interface Talk {
  readonly root: HTMLElement;
  // Whether it is being said (or was dropped).
  say(line: Line): boolean;
  busy(): boolean;
  quiet(): void;
  // Moves it on by `dt` seconds.
  tick(dt: number): void;
}

export interface TalkOptions {
  // Draws a wrestler's face, if it can.
  readonly face: (fighter: number, into: HTMLCanvasElement) => void;
  // One short sound of a voice: low, middle or high.
  readonly voice: (which: number) => void;
}

// Letters a second, and how long the words stay once they are out (so much, and so much more for each letter).
const pace = 26;
const stays = 1.6;
const staysMore = 0.034;

export function createTalk({ face, voice }: TalkOptions): Talk {
  const root = el("div", "speech");
  root.hidden = true;
  const picture = el("canvas", "speech-face");
  picture.width = 160;
  picture.height = 160;
  const words = el("p", "speech-line");
  const name = el("strong", "speech-name");
  const spoken = el("span", "spoken");
  spoken.setAttribute("aria-hidden", "true");
  // Read out whole and once by a screen reader; the letters coming are only for the eye.
  const heard = el("span", "heard");
  words.append(name, spoken, heard);
  root.append(picture, words);
  let line: Line | null = null;
  let since = 0;
  let shown = -1;
  let shownFace = -1;
  const quiet = (): void => {
    line = null;
    root.hidden = true;
  };
  return {
    busy: () => line !== null,
    quiet,
    root,
    say(next) {
      if (line !== null && next.light === true) return false;
      line = next;
      since = 0;
      shown = -1;
      name.textContent = roster[next.who]?.name ?? "";
      heard.textContent = plainly(next.text);
      root.classList.toggle("excited", next.excited === true);
      if (shownFace !== next.who) face(next.who, picture);
      shownFace = next.who;
      root.hidden = false;
      return true;
    },
    tick(dt) {
      if (line === null) return;
      since += dt;
      const { excited, text, who } = line;
      const quick = excited === true ? pace * 1.4 : pace;
      const out = Math.min(text.length, Math.floor(since * quick));
      if (out !== shown) {
        // (A syllable every four letters or so, by the letter, so the same line always sounds the same.)
        if (out % 4 === 1 && out < text.length)
          voice((text.charCodeAt(out) + who) % 3);
        shown = out;
        spoken.replaceChildren(...withCaps(text, out));
      }
      if (since > text.length / quick + stays + text.length * staysMore)
        quiet();
    },
  };
}
