import { cardWords } from "../script/cards.ts";
import { kit } from "../script/kit.ts";
import type { DragonId } from "../view/dragons/catalog.ts";
import type { Pen } from "./metals.ts";

// Whose artwork a card shows, in two small lines at its foot: the community project's own words and where the kit is, then the maker of
// Blinky and Pinky where one of them is on the card, and that $DUN is a tally.
const godwins: ReadonlySet<DragonId> = new Set<DragonId>(["blinky", "pinky"]);

export const creditOf = (dragon: DragonId): readonly [string, string] => [
  cardWords.credit,
  godwins.has(dragon) ? `${kit.makers}. ${cardWords.tally}` : cardWords.tally,
];

// The lower of the two lines stands at `y`; neither is ever wider than the card's own dark middle.
export function creditLines(
  pen: Pen,
  dragon: DragonId,
  x: number,
  y: number,
  font: string,
): void {
  pen.fillStyle = "rgb(230 220 240 / 0.8)";
  pen.font = `500 13.5px ${font}`;
  for (const [k, line] of creditOf(dragon).entries())
    pen.fillText(line, x, y - 15 + k * 15, 870);
}
