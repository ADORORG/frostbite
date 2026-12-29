import type { Ink } from "../canvas.ts";

// The Fate Gate's twenty-one symbols as somebody cut them into the stone long ago: each a few bold strokes on a square a hundred across,
// drawn here so they are the same on every machine. A stroke is a run of points; a run ending in "z" is closed, one beginning with "o" is
// a ring (its middle and how far round), and one beginning with "f" is filled in.

const table: readonly string[] = [
  // The genesis block: a cube, seen corner on.
  "50,12 84,31 84,69 50,88 16,69 16,31 z|16,31 50,50 84,31|50,50 50,88",
  // A chain: three links.
  "o 28,28 14|o 50,50 14|o 72,72 14",
  // A key.
  "o 34,34 18|47,47 84,84|72,72 82,62|82,82 90,74",
  // A hash.
  "38,14 30,86|70,14 62,86|16,36 86,36|14,64 84,64",
  // The moon.
  "64,14 40,20 26,40 26,60 40,80 64,86 48,70 42,50 48,30 z",
  // A rocket.
  "50,8 66,30 66,64 34,64 34,30 z|34,50 18,74 34,70|66,50 82,74 66,70|o 50,36 7|42,72 50,92 58,72",
  // A diamond.
  "30,18 70,18 90,42 50,88 10,42 z|10,42 90,42|30,18 40,42 50,88 60,42 70,18",
  // A candle of the market, up, with its wicks.
  "50,8 50,28|f 34,28 66,28 66,72 34,72|50,72 50,92",
  // A whale.
  "8,52 22,34 48,30 70,42 84,30 94,22 92,44 80,56 62,72 30,72 z|o 26,50 3|14,60 34,60|40,22 34,10|44,22 52,10",
  // A bull.
  "10,16 20,36 38,38 62,38 80,36 90,16|38,38 30,56 38,82 62,82 70,56 62,38|o 42,54 3|o 58,54 3|42,72 58,72",
  // A bear.
  "o 26,24 10|o 74,24 10|o 50,54 32|o 38,48 3|o 62,48 3|40,64 60,64 50,74 z",
  // A coffin.
  "36,8 64,8 78,32 62,92 38,92 22,32 z|50,26 50,60|38,36 62,36",
  // A frog.
  "o 28,28 12|o 72,28 12|18,38 12,58 28,78 72,78 88,58 82,38|26,58 50,66 74,58|o 28,28 3|o 72,28 3",
  // A dog.
  "26,18 14,52 28,46|74,18 86,52 72,46|26,18 74,18 72,60 50,84 28,60 z|o 40,40 3|o 60,40 3|f 44,58 56,58 50,66",
  // An ape.
  "30,20 70,20 80,44 72,76 50,88 28,76 20,44 z|30,40 70,40|o 40,48 4|o 60,48 4|36,70 64,70|46,58 54,58",
  // Lightning.
  "f 58,6 24,54 46,54 38,94 78,42 54,42",
  // A node: one in the middle, joined to four.
  "o 50,50 12|o 50,14 6|o 50,86 6|o 14,50 6|o 86,50 6|50,20 50,38|50,62 50,80|20,50 38,50|62,50 80,50",
  // A lock.
  "24,46 76,46 76,88 24,88 z|34,46 34,28 50,14 66,28 66,46|o 50,62 6|50,68 50,78",
  // An eye.
  "8,50 30,28 50,22 70,28 92,50 70,72 50,78 30,72 z|o 50,50 16|o 50,50 5|50,8 50,16|24,14 28,22|76,14 72,22",
  // A crown.
  "12,76 12,30 32,52 50,18 68,52 88,30 88,76 z|12,88 88,88|o 50,64 5",
  // A flame.
  "50,8 66,32 78,54 70,80 50,92 30,80 22,54 36,44 42,24 z|50,52 60,68 50,82 40,68 z",
];
export const glyphCount = table.length;

const points = (run: string): readonly (readonly [number, number])[] =>
  run
    .split(" ")
    .filter((word) => word.includes(","))
    .map((word) => {
      const [x = 0, y = 0] = word.split(",").map(Number);
      return [x, y] as const;
    });

// Cuts a symbol into a square of the page `size` across, its middle at (x, y).
export function cut(
  ink: Ink,
  symbol: number,
  x: number,
  y: number,
  size: number,
  colour: string,
  wide = 7,
): void {
  const unit = size / 100;
  ink.save();
  ink.translate(x - size / 2, y - size / 2);
  ink.scale(unit, unit);
  ink.lineCap = "round";
  ink.lineJoin = "round";
  ink.lineWidth = wide;
  ink.strokeStyle = colour;
  ink.fillStyle = colour;
  for (const run of (table[symbol] ?? "").split("|")) {
    const words = run.trim();
    const [first, ...rest] = points(words);
    if (first === undefined) continue;
    ink.beginPath();
    if (words.startsWith("o")) {
      const far = Number(words.split(" ").at(-1));
      ink.arc(first[0], first[1], far, 0, Math.PI * 2);
      if (far <= 4) ink.fill();
    } else {
      ink.moveTo(...first);
      for (const next of rest) ink.lineTo(...next);
      if (words.endsWith("z") || words.startsWith("f")) ink.closePath();
      if (words.startsWith("f")) ink.fill();
    }
    ink.stroke();
  }
  ink.restore();
}
