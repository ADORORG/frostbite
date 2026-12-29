import { el } from "./dom.ts";

// Keys drawn as buttons in the middle of words, so nobody reads "J" as a letter: a line marks one as [J]. The three that play the game
// have the colours of the three round buttons on the screen; to somebody playing with a thumb they go by those buttons' names.

const buttons: Readonly<Record<string, readonly [number, string]>> = {
  J: [0, "Use"],
  K: [1, "Board"],
  L: [2, "Dance"],
};

export const onTouch = (): boolean =>
  typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

export function cap(name: string, touch = onTouch()): HTMLElement {
  const [at, thumb] = buttons[name] ?? [];
  return el(
    "kbd",
    at === undefined ? "cap" : `cap b${String(at)}`,
    touch ? (thumb ?? name) : name,
  );
}

// A line's words and buttons, the first `letters` of it (a button is whole as soon as it is reached).
export function withCaps(
  text: string,
  letters = text.length,
): (HTMLElement | string)[] {
  const made: (HTMLElement | string)[] = [];
  let left = letters;
  for (const [at, part] of text.split(/\[([^\]]+)\]/u).entries()) {
    if (left <= 0) break;
    if (at % 2 === 1) made.push(cap(part));
    else if (part !== "") made.push(part.slice(0, left));
    left -= part.length;
  }
  return made;
}

// The line as it is read out.
export const plainly = (text: string): string =>
  text.replaceAll(/\[([^\]]+)\]/gu, (_, name: string) =>
    onTouch() ? (buttons[name]?.[1] ?? name) : name,
  );
