import type { Seal } from "./code.ts";
import { type Entry, entryIn, sealLong } from "./sealed.ts";

// How a seal looks, right under the card's picture: a dark plate in fine print, with a line in words, the code, and the same code again as two
// rows of small bars, which the page can read off a saved picture.
export const cardSize = { high: 1400, wide: 1000 } as const;
export const plate = { high: 48, wide: 720, x: 140, y: 1064 } as const;
const across = Math.ceil(sealLong / 2);
const bar = { high: 7, left: 18, top: 32, wide: 684 / across } as const;
const barAt = (k: number): readonly [x: number, y: number] => [
  plate.x + bar.left + (k % across) * bar.wide,
  plate.y + bar.top + Math.trunc(k / across) * bar.high,
];
const mono = "ui-monospace, Menlo, Consolas, 'DejaVu Sans Mono', monospace";

export function paintPlate(
  pen: CanvasRenderingContext2D,
  { bits, code }: Seal,
  words: string,
  light: string,
): void {
  const most = plate.wide - 2 * bar.left;
  pen.save();
  pen.fillStyle = "#070b18";
  pen.beginPath();
  pen.roundRect(plate.x, plate.y, plate.wide, plate.high, 9);
  pen.fill();
  pen.textAlign = "left";
  pen.textBaseline = "alphabetic";
  pen.fillStyle = "#cfe0f2";
  pen.font = `600 12px ${mono}`;
  pen.fillText(words, plate.x + bar.left, plate.y + 14, most);
  pen.fillStyle = light;
  pen.font = `700 12px ${mono}`;
  pen.fillText(
    code.replace(/(.{8})(?=.)/gu, "$1 "),
    plate.x + bar.left,
    plate.y + 27,
    most,
  );
  for (const [k, bit] of bits.entries()) {
    const [x, y] = barAt(k);
    if (bit === 1) pen.fillRect(x, y, bar.wide, bar.high);
  }
  pen.restore();
}

// Reads the bars off the picture of a whole card, at the size it was drawn. One that has been through a messenger is soft and may be a dot
// out, so it looks a little to every side; the seal's own check says which look was right.
const looks = [-2, -1, 0, 1, 2]
  .flatMap((x) => [-1, 0, 1].map((y) => [x, y] as const))
  .sort(([a, b], [c, d]) => Math.hypot(a, b) - Math.hypot(c, d));
export function readPlate({
  data,
  width,
}: Pick<ImageData, "data" | "width">): Entry | null {
  const lightAt = (x: number, y: number): number => {
    let sum = 0;
    for (const u of [0.3, 0.5, 0.7])
      for (const v of [2, 3, 4]) {
        const k =
          (Math.round(y + v) * width + Math.floor(x + u * bar.wide)) * 4;
        sum += (data[k] ?? 0) + (data[k + 1] ?? 0) + (data[k + 2] ?? 0);
      }
    return sum;
  };
  for (const [dx, dy] of looks) {
    const lights = Array.from({ length: sealLong }, (_, k) => {
      const [x, y] = barAt(k);
      return lightAt(x + dx, y + dy);
    });
    const middle = (Math.max(...lights) + Math.min(...lights)) / 2;
    const said = entryIn(lights.map((light) => (light > middle ? 1 : 0)));
    if (said !== null) return said;
  }
  return null;
}
