import type { Metal } from "@frostbite/game-sdk/emblems";

// The four metals a card is framed in, as its badge is struck: how each runs from light to dark and back, and its light.
export interface MetalLook {
  readonly run: readonly string[];
  readonly glow: string;
  readonly word: string;
  readonly ink: string;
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
    glow: "#ff7ad8",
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
  run.forEach((colour, k) => sweep.addColorStop(k / (run.length - 1), colour));
  return sweep;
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
