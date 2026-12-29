// The keys and buttons named in the family's words, picked out as round gold buttons, so the one to press stands out from the words. In a
// line they are written in square brackets ("Press [E] to sit down"); a screen reader hears the line without them.
export interface Piece {
  readonly cap: boolean;
  readonly text: string;
}

export function piecesOf(line: string): readonly Piece[] {
  const pieces: Piece[] = [];
  let from = 0;
  for (const found of line.matchAll(/\[([^\]]+)\]/gu)) {
    if (found.index > from)
      pieces.push({ cap: false, text: line.slice(from, found.index) });
    pieces.push({ cap: true, text: found[1] ?? "" });
    from = found.index + found[0].length;
  }
  if (from < line.length) pieces.push({ cap: false, text: line.slice(from) });
  return pieces;
}

// A line as it is heard: its words, without the brackets.
export const plainOf = (line: string): string =>
  piecesOf(line)
    .map(({ text }) => text)
    .join("");

// Writes the first `letters` of a line, its keys as buttons; a button is whole as soon as its first letter is out.
export function writeWithCaps(
  into: HTMLElement,
  line: string,
  letters = line.length,
): void {
  let left = letters;
  const nodes: Node[] = [];
  for (const { cap, text } of piecesOf(line)) {
    if (left <= 0) break;
    if (cap) {
      const key = document.createElement("kbd");
      key.className = text.length > 1 ? "keycap wide" : "keycap";
      key.textContent = text;
      nodes.push(key);
    } else nodes.push(document.createTextNode(text.slice(0, left)));
    left -= text.length;
  }
  into.replaceChildren(...nodes);
}
