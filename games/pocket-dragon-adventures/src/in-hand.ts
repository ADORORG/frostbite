import { byInput } from "@frostbite/game-sdk/touch";

// What the player has in hand, for the words. A keyboard and a finger each have lines of their own; a controller has the keyboard's, with
// the names of its own buttons put where the keys were ("Press E" is "Press X", or "Press □"). The controller tells of itself with its
// first press, and is put down as soon as a key or a finger is used again.
export type KeyName =
  | "B"
  | "C"
  | "E"
  | "Enter"
  | "F"
  | "P"
  | "Q"
  | "Shift"
  | "Space"
  | "V"
  | "X"
  | "Z";
export type Names = Readonly<Record<KeyName, string>>;

let held: Names | null = null;
const told = new Set<() => void>();

export const inHand = (): Names | null => held;
export function takeInHand(names: Names | null): void {
  if (names === held) return;
  held = names;
  for (const tell of told) tell();
}
// Tells `tell` each time the player changes hands; returns the way to stop it.
export function whenInHand(tell: () => void): () => void {
  told.add(tell);
  return () => told.delete(tell);
}

// Round each name put in, so that it is known for a button when it is written (`keycaps.ts`): a mark with no width of its own.
export const mark = "\u2060";
const named =
  /\b(?:[BCEFPQVXZ]|Space|Shift|Enter|SPACE|SHIFT|ENTER)\b(?!')|\b(?:the )?arrows\b/giu;
const isKey = (word: string): word is KeyName =>
  /^(?:[BCEFPQVXZ]|Space|Shift|Enter)$/u.test(word);

// A keyboard's line with the buttons of the controller in hand.
export function renamed(line: string, names: Names): string {
  return line.replace(named, (word) => {
    if (/arrows$/iu.test(word))
      return word.replace(/arrows/u, "stick").replace(/Arrows/u, "Stick");
    const upper = word.length > 1 && word === word.toUpperCase();
    const key = upper ? word.charAt(0) + word.slice(1).toLowerCase() : word;
    if (!isKey(key)) return word;
    const name = upper ? names[key].toUpperCase() : names[key];
    return `${mark}${name}${mark}`;
  });
}

// What to say for what is in hand: a line that names a key has one for a finger too, and `held` is for a controller where the keyboard's
// would not do.
export const byHand = (
  keys: string,
  touch: string,
  forHeld: string = keys,
): string =>
  held === null
    ? byInput(keys, touch)
    : forHeld === touch
      ? keys
      : renamed(forHeld, held);
