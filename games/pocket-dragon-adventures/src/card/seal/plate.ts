import type { Pen } from "../metals.ts";
import { cardWide } from "../size.ts";
import type { Seal } from "./code.ts";
import { type Sealed, sealedIn, sealLong } from "./sealed.ts";

// How a seal looks, right under the card's picture: a dark plate in fine print, with a line in words, the code, and the same code again as two
// rows of small bars, which the page can read off a saved picture.
export const plateSize = { high: 46, wide: 656 } as const;
export type Place = readonly [x: number, y: number];
// Under the picture's frame, ending at the badge, like wax on a letter; and under the ribbon, or over the final score, on the great cards.
export const sealPlaces = {
  final: [(cardWide - plateSize.wide) / 2, 776],
  front: [64, 846],
  ultimate: [(cardWide - plateSize.wide) / 2, 908],
} as const satisfies Record<string, Place>;

const bar = { high: 6, left: 14, top: 32, wide: 5 } as const;
const across = Math.ceil(sealLong / 2);
const barAt = (k: number): Place => [
  bar.left + (k % across) * bar.wide,
  bar.top + Math.trunc(k / across) * bar.high,
];
const mono =
  "ui-monospace, 'SF Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace";
const most = plateSize.wide - 2 * bar.left;

export function paintPlate(
  pen: Pen,
  { bits, code }: Seal,
  words: string,
  [x, y]: Place,
  glow: string,
): void {
  pen.save();
  pen.fillStyle = "#0b0710";
  pen.beginPath();
  pen.roundRect(x, y, plateSize.wide, plateSize.high, 8);
  pen.fill();
  pen.textAlign = "left";
  pen.textBaseline = "alphabetic";
  pen.fillStyle = "#d8cfe0";
  pen.font = `600 11.5px ${mono}`;
  pen.fillText(words, x + bar.left, y + 13, most);
  pen.fillStyle = glow;
  pen.font = `700 12.5px ${mono}`;
  pen.fillText(spaced(code), x + bar.left, y + 27, most);
  for (const [k, bit] of bits.entries()) {
    const [left, top] = barAt(k);
    if (bit === 1) pen.fillRect(x + left, y + top, bar.wide, bar.high);
  }
  pen.restore();
}
export const spaced = (code: string): string =>
  code.replace(/(.{7})(?=.)/gu, "$1 ");

// Reads the bars off the picture of a whole card, at the size it was drawn. One that has been through a messenger is soft, and may be a dot
// out, so it looks a little to every side; the seal's own check says which look was right.
const looks: readonly Place[] = [-2, -1, 0, 1, 2]
  .flatMap((x) => [-1, 0, 1].map((y): Place => [x, y]))
  .sort(([a, b], [c, d]) => Math.hypot(a, b) - Math.hypot(c, d));
export function readPlate({
  data,
  width,
}: Pick<ImageData, "data" | "width">): Sealed | null {
  const lightAt = (x: number, y: number): number => {
    let sum = 0;
    for (const u of [1, 2, 3])
      for (const v of [2, 3]) {
        const at = ((y + v) * width + x + u) * 4;
        sum += (data[at] ?? 0) + (data[at + 1] ?? 0) + (data[at + 2] ?? 0);
      }
    return sum;
  };
  for (const [x, y] of Object.values(sealPlaces))
    for (const [dx, dy] of looks) {
      const lights = Array.from({ length: sealLong }, (_, k) => {
        const [left, top] = barAt(k);
        return lightAt(x + dx + left, y + dy + top);
      });
      const middle = (Math.max(...lights) + Math.min(...lights)) / 2;
      const said = sealedIn(lights.map((light) => (light > middle ? 1 : 0)));
      if (said !== null) return said;
    }
  return null;
}
