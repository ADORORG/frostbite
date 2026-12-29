// The speaking box: the hero's face, its name, and one line at a time, coming out a letter at a time in its own voice, slowly enough for a
// nine-year-old. A move it names is drawn as whatever makes it: a key, a thumb button, or a button of the controller in hand.
export type Mood = "calm" | "urgent";
export type Move = "duck" | "grow" | "hop" | "shoot" | "vision";
export type Hand = "keys" | "pad" | "shapes" | "thumbs";

export const caps: Readonly<Record<Hand, Readonly<Record<Move, string>>>> = {
  keys: { duck: "Shift", grow: "G", hop: "Space", shoot: "F", vision: "V" },
  pad: { duck: "B", grow: "Y", hop: "A", shoot: "X", vision: "LB" },
  // A controller whose buttons are named by their shapes.
  shapes: { duck: "○", grow: "△", hop: "✕", shoot: "□", vision: "L1" },
  thumbs: {
    duck: "DUCK",
    grow: "GROW",
    hop: "HOP",
    shoot: "SHOOT",
    vision: "SEE",
  },
};
const isMove = (word: string): word is Move => word in caps.keys;

const pace: Readonly<Record<Mood, number>> = { calm: 24, urgent: 34 };
const stays = { each: 34, least: 1100 } as const;
// How long a calm line has stood finished before something more useful may take its place.
const heard = 600;

export interface Saying {
  readonly text: string;
  readonly mood?: Mood;
  // Small talk: said only if nobody is speaking.
  readonly light?: boolean;
}

export interface Speaker {
  readonly name: string;
  readonly face: HTMLCanvasElement | null;
  // A syllable, one of three.
  readonly voice: (syllable: number) => void;
}

export interface Speech {
  readonly speaker: (speaker: Speaker) => void;
  // Whether it was said, or will be.
  readonly say: (saying: Saying) => boolean;
  readonly quiet: () => void;
  // Called every frame with the milliseconds gone by.
  readonly update: (ms: number) => void;
}

interface Piece {
  readonly cap: boolean;
  readonly text: string;
}
export const piecesOf = (text: string, hand: Hand): readonly Piece[] =>
  text
    .split(/\{(\w+)\}/u)
    .map((part, k) =>
      k % 2 === 1 && isMove(part)
        ? { cap: true, text: caps[hand][part] }
        : { cap: false, text: part },
    )
    .filter((piece) => piece.text !== "");

export function createSpeech(box: HTMLElement, hand: () => Hand): Speech {
  const page = box.ownerDocument;
  const make = <Tag extends keyof HTMLElementTagNameMap>(
    tag: Tag,
    name: string,
    into: HTMLElement,
  ): HTMLElementTagNameMap[Tag] => {
    const made = page.createElement(tag);
    made.className = name;
    into.append(made);
    return made;
  };
  const face = make("div", "speech-face", box);
  const words = make("p", "speech-words", box);
  const name = make("strong", "speech-name", words);
  const spoken = make("span", "speech-line", words);
  spoken.setAttribute("aria-hidden", "true");
  // Read out whole and once by a screen reader; the letters appearing are only for the eye.
  const read = make("span", "speech-heard", words);
  read.setAttribute("aria-live", "polite");
  box.hidden = true;
  let who: Speaker | null = null;
  let line: { mood: Mood; light: boolean; pieces: readonly Piece[] } | null =
    null;
  let long = 0;
  let since = 0;
  let shown = -1;
  let next: Saying | null = null;

  const hush = (): void => {
    line = null;
    box.hidden = true;
  };
  const begin = ({ light = false, mood = "calm", text }: Saying): void => {
    const pieces = piecesOf(text, hand());
    line = { light, mood, pieces };
    long = pieces.reduce((sum, piece) => sum + piece.text.length, 0);
    since = 0;
    shown = -1;
    box.dataset.mood = mood;
    read.textContent = pieces.map((piece) => piece.text).join("");
    box.hidden = false;
  };
  const write = (letters: number): void => {
    let left = letters;
    spoken.replaceChildren(
      ...(line?.pieces ?? []).flatMap(({ cap, text }): (string | Node)[] => {
        if (left <= 0) return [];
        const from = left;
        left -= text.length;
        if (!cap) return [text.slice(0, from)];
        // A button is whole as soon as its first letter is out.
        const key = page.createElement("kbd");
        key.textContent = text;
        return [key];
      }),
    );
  };
  return {
    quiet() {
      next = null;
      hush();
    },
    say(saying) {
      const urgent = saying.mood === "urgent";
      const done =
        line !== null &&
        line.mood === "calm" &&
        since > (long * 1000) / pace.calm + heard;
      if (line === null || done || (urgent && line.mood !== "urgent")) {
        begin(saying);
        return true;
      }
      if (saying.light === true) return false;
      if (line.light) begin(saying);
      else next = saying;
      return true;
    },
    speaker(speaker) {
      who = speaker;
      name.textContent = speaker.name;
      face.replaceChildren(...(speaker.face === null ? [] : [speaker.face]));
      face.hidden = speaker.face === null;
    },
    update(ms) {
      if (line === null) {
        if (next === null) return;
        begin(next);
        next = null;
      }
      since += ms;
      const { mood } = line ?? { mood: "calm" as const };
      const out = Math.min(long, Math.floor((since * pace[mood]) / 1000));
      if (out !== shown) {
        // A syllable every three letters or so, and the same line always sounds the same.
        if (Math.floor(out / 3) > Math.floor(shown / 3) && out < long)
          who?.voice((out * 7 + long) % 3);
        shown = out;
        write(out);
      }
      const whole = (long * 1000) / pace[mood];
      if (since > whole + long * stays.each + stays.least) hush();
    },
  };
}
