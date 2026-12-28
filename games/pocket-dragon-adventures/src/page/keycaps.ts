import { mark } from "../in-hand.ts";

// The keys and buttons named in what the dragon says, picked out as round buttons, so the one to press stands out from the words. On a
// keyboard those are the single letters it uses, Space and Shift; on a touch screen, the names of the thumb buttons after "hold" or "tap";
// and with a controller in hand, its own buttons, which come marked (`in-hand.ts`).
const named =
  /\b(?:[BCEFQVXZ]|Space|Shift)\b(?!')|(?<=\b(?:[Hh]old|[Tt]ap) )(?:Fire|Blast|Hop|Roll)\b/gu;

const marked = new RegExp(`${mark}[^${mark}]+${mark}`, "gu");

export interface Piece {
  readonly text: string;
  readonly cap: boolean;
}

export function piecesOf(text: string): readonly Piece[] {
  const pieces: Piece[] = [];
  let from = 0;
  for (const found of text.matchAll(text.includes(mark) ? marked : named)) {
    if (found.index > from)
      pieces.push({ cap: false, text: text.slice(from, found.index) });
    pieces.push({ cap: true, text: found[0].replaceAll(mark, "") });
    from = found.index + found[0].length;
  }
  if (from < text.length) pieces.push({ cap: false, text: text.slice(from) });
  return pieces;
}

// Writes the first `letters` of a line, its keys as buttons; a button is whole as soon as its first letter is out.
export function writeWithCaps(
  into: HTMLElement,
  text: string,
  letters = text.length,
): void {
  let left = letters;
  const nodes: Node[] = [];
  for (const { cap, text: words } of piecesOf(text)) {
    if (left <= 0) break;
    if (cap) {
      const key = document.createElement("kbd");
      key.className = words.length > 1 ? "keycap wide" : "keycap";
      key.textContent = words;
      nodes.push(key);
    } else nodes.push(document.createTextNode(words.slice(0, left)));
    left -= words.length;
  }
  into.replaceChildren(...nodes);
}
