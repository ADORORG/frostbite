import type { Metal } from "@frostbite/game-sdk/emblems";

// The four metals a card is framed in, as its badge is struck: how each runs from light to dark and back, its light, and the ink on it.
export interface MetalLook {
  readonly glow: string;
  readonly ink: string;
  readonly run: readonly string[];
  readonly word: string;
}
export const metals: Readonly<Record<Metal, MetalLook>> = {
  gold: {
    glow: "#ffc24a",
    ink: "#4a2a04",
    run: ["#fff3c4", "#ffcf5a", "#b8741a", "#ffe9a0", "#d9942a", "#7a4508"],
    word: "Gold",
  },
  ice: {
    glow: "#7ae8ff",
    ink: "#04323e",
    run: ["#f4feff", "#a8ecff", "#3f9fc4", "#e0fbff", "#66c8e6", "#1d6384"],
    word: "Ice",
  },
  iris: {
    glow: "#ff9ae0",
    ink: "#2c0a40",
    run: ["#ffe4f6", "#ff8ad0", "#8a5aff", "#5ae0ff", "#9affa8", "#ffd86a"],
    word: "Iris",
  },
  silver: {
    glow: "#d8e4f0",
    ink: "#1d2733",
    run: ["#ffffff", "#d4dde6", "#7f8c9a", "#f1f6fa", "#a9b6c4", "#525e6c"],
    word: "Silver",
  },
};

export type Pen = CanvasRenderingContext2D;

// A card's picture, in dots: five by seven, as cards are.
export const cardWide = 1_000;
export const cardHigh = 1_400;

export const heavy = "'Arial Black', Impact, system-ui, sans-serif";
export const plain = "'Trebuchet MS', system-ui, sans-serif";

// Across a box, corner to corner, in a metal.
export function plated(
  pen: Pen,
  metal: Metal,
  x: number,
  y: number,
  w: number,
  h: number,
): CanvasGradient {
  const { run } = metals[metal];
  const sweep = pen.createLinearGradient(x, y, x + w, y + h);
  run.forEach((colour, k) => {
    sweep.addColorStop(k / (run.length - 1), colour);
  });
  return sweep;
}

// Down a line of big letters, in gold that is light enough to read all the way along.
export function gilded(pen: Pen, y: number, size: number): CanvasGradient {
  const fill = pen.createLinearGradient(0, y - size * 0.8, 0, y);
  ["#fff7d6", "#ffd86a", "#f0a02a", "#c8741a"].forEach((colour, k) => {
    fill.addColorStop(k / 3, colour);
  });
  return fill;
}

export function plate(
  pen: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  pen.beginPath();
  pen.roundRect(x, y, w, h, r);
}

// Writes a line no wider than `most`, made smaller if it must be.
export function fitted(
  pen: Pen,
  text: string,
  x: number,
  y: number,
  most: number,
  size: number,
  face: string,
): void {
  let big = size;
  pen.font = `900 ${String(big)}px ${face}`;
  while (big > 18 && pen.measureText(text).width > most) {
    big -= 2;
    pen.font = `900 ${String(big)}px ${face}`;
  }
  pen.fillText(text, x, y);
}

// Breaks words over as few lines no wider than `most` as will do, all about as long as one another.
export function wrapped(
  measure: (text: string) => number,
  text: string,
  most: number,
): readonly string[] {
  const broken = (wide: number): readonly string[] => {
    const lines: string[] = [];
    for (const word of text.split(" ")) {
      const last = lines.at(-1);
      if (last !== undefined && measure(`${last} ${word}`) <= wide)
        lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines;
  };
  let lines = broken(most);
  for (let wide = most * 0.95; wide > most * 0.4; wide *= 0.95) {
    const tighter = broken(wide);
    if (tighter.length > lines.length) break;
    lines = tighter;
  }
  return lines;
}
