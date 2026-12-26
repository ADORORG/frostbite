import { CanvasTexture, LinearFilter, NoColorSpace, type Texture } from "three";

// Words laid out on a page, and drawn so that the page knows, at every point of every letter, which word it belongs to: the ink of each can
// then catch light as the eye comes to it (as in Dungeon Quest, whose stones are read the same way).
export interface PlacedWord {
  readonly word: string;
  // The middle of it, and the line it stands on, in shares of the page's width, from its top left corner.
  readonly x: number;
  readonly y: number;
}
export interface Lettering {
  readonly placed: readonly PlacedWord[];
  // The size of a letter, in shares of the page's width.
  readonly size: number;
}

export interface Room {
  // The page's height against its width, how much of its width is left clear at each side, and where the words begin and may not pass.
  readonly from: number;
  readonly margin: number;
  readonly to: number;
}

const guess = (text: string): number => text.length * 0.48;
const lineHeight = 1.38;

// As large as the words can be and still stand in the room there is, in as many lines as that takes.
export function layOut(
  text: string,
  room: Room,
  measure: (text: string) => number = guess,
): Lettering {
  const words = text.split(" ");
  const across = 1 - room.margin * 2;
  let best: Lettering = { placed: [], size: 0 };
  for (let size = 0.15; size > 0.03; size -= 0.004) {
    const lines: string[][] = [[]];
    for (const word of words) {
      const line = lines[lines.length - 1] ?? [];
      if (line.length > 0 && measure([...line, word].join(" ")) * size > across)
        lines.push([word]);
      else line.push(word);
    }
    const tall = lines.length * size * lineHeight;
    const wide = Math.max(...lines.map((line) => measure(line.join(" "))));
    if (tall > room.to - room.from || wide * size > across) continue;
    const top = room.from + (room.to - room.from - tall) / 2;
    best = {
      placed: lines.flatMap((line, row) => {
        const start = 0.5 - (measure(line.join(" ")) * size) / 2;
        return line.map((word, k) => {
          const before = measure([...line.slice(0, k), ""].join(" ")) * size;
          return {
            word,
            x: start + before + (measure(word) * size) / 2,
            y: top + (row + 0.5) * size * lineHeight,
          };
        });
      }),
      size,
    };
    break;
  }
  return best;
}

export const font = (pixels: number): string =>
  `600 ${pixels.toFixed(1)}px Georgia, "Times New Roman", serif`;

// Something to draw with, where the page can have one.
export function penOn(
  wide: number,
  high: number,
): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  return canvas.getContext("2d");
}

export function measureWith(
  pen: CanvasRenderingContext2D,
): (text: string) => number {
  pen.font = font(100);
  return (text) => pen.measureText(text).width / 100;
}

export function textureOf(canvas: HTMLCanvasElement): Texture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = 8;
  return texture;
}

export const across = 896;

// The words in red, each with its place (times six) in green; other ink may be drawn in blue by `more`. Null where there is no pen.
export function drawWords(
  text: string,
  tall: number,
  room: Room,
  more: (pen: CanvasRenderingContext2D, wide: number, high: number) => void,
): { readonly count: number; readonly texture: Texture } | null {
  const pen = penOn(across, Math.round(across * tall));
  if (pen === null) return null;
  const { canvas } = pen;
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  more(pen, canvas.width, canvas.height);
  const letters = layOut(text, room, measureWith(pen));
  pen.font = font(letters.size * across);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  letters.placed.forEach((one, k) => {
    pen.fillStyle = `rgb(255, ${String(Math.min(250, k * 6))}, 0)`;
    pen.fillText(one.word, one.x * across, one.y * across);
  });
  return { count: letters.placed.length, texture: textureOf(canvas) };
}
