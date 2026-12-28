import { type CanvasTexture, RepeatWrapping } from "three";

import { type Ink, paintedTexture } from "../canvas.ts";
import { scatter } from "../../world/scatter.ts";
import { cut } from "./glyphs.ts";

// What people painted along the cave's walls, in ochre, soot and chalk: hands, spirals, a herd running with a whale over it, the moon and a
// rocket going up to it, and, over and over, two of them wrestling with everybody round them.

const ochre = ["#8a3a1a", "#a8501c", "#6a2412", "#1c1410", "#d8c4a0"] as const;
const tint = (n: number): string =>
  ochre[Math.floor(scatter(n, 131) * ochre.length)] ?? "#8a3a1a";

function figure(
  ink: Ink,
  x: number,
  y: number,
  tall: number,
  lean: number,
  reach: number,
  colour: string,
): void {
  ink.strokeStyle = colour;
  ink.fillStyle = colour;
  ink.lineCap = "round";
  ink.lineWidth = tall * 0.1;
  const hipX = x + lean * tall * 0.1;
  const neckX = x + lean * tall * 0.32;
  const line = (...at: readonly number[]): void => {
    ink.beginPath();
    ink.moveTo(at[0] ?? 0, at[1] ?? 0);
    for (let n = 2; n < at.length; n += 2)
      ink.lineTo(at[n] ?? 0, at[n + 1] ?? 0);
    ink.stroke();
  };
  line(hipX, y - tall * 0.45, neckX, y - tall * 0.8);
  line(
    x - tall * 0.2,
    y,
    x - tall * 0.06,
    y - tall * 0.24,
    hipX,
    y - tall * 0.45,
  );
  line(
    x + tall * 0.22,
    y,
    x + tall * 0.14,
    y - tall * 0.24,
    hipX,
    y - tall * 0.45,
  );
  line(
    neckX,
    y - tall * 0.76,
    neckX + reach * tall * 0.24,
    y - tall * 0.72,
    neckX + reach * tall * 0.42,
    y - tall * 0.9,
  );
  line(
    neckX,
    y - tall * 0.74,
    neckX + reach * tall * 0.14,
    y - tall * 0.58,
    neckX + reach * tall * 0.38,
    y - tall * 0.6,
  );
  ink.beginPath();
  ink.arc(
    neckX + lean * tall * 0.05,
    y - tall * 0.92,
    tall * 0.085,
    0,
    Math.PI * 2,
  );
  ink.fill();
}

function handprint(
  ink: Ink,
  x: number,
  y: number,
  size: number,
  colour: string,
): void {
  // Blown round a hand held to the wall: the hand is bare rock, its edge a cloud of colour.
  for (let n = 0; n < 90; n += 1) {
    const a = scatter(n, x) * Math.PI * 2;
    const far = size * (0.55 + scatter(n, y) * 0.55);
    ink.globalAlpha = 0.16;
    ink.fillStyle = colour;
    ink.beginPath();
    ink.arc(
      x + Math.cos(a) * far * 0.7,
      y + Math.sin(a) * far,
      size * 0.16,
      0,
      7,
    );
    ink.fill();
  }
  ink.globalAlpha = 1;
  ink.globalCompositeOperation = "destination-out";
  ink.lineCap = "round";
  ink.beginPath();
  ink.ellipse(x, y + size * 0.18, size * 0.24, size * 0.28, 0, 0, 7);
  ink.fill();
  ink.lineWidth = size * 0.12;
  for (const [dx, dy] of [
    [-0.46, 0.02],
    [-0.24, -0.42],
    [-0.06, -0.52],
    [0.12, -0.46],
    [0.27, -0.3],
  ] as const) {
    ink.beginPath();
    ink.moveTo(x + dx * size * 0.45, y + size * 0.08);
    ink.lineTo(x + dx * size, y + dy * size);
    ink.stroke();
  }
  ink.globalCompositeOperation = "source-over";
}

export function caveArt(): CanvasTexture | null {
  const made = paintedTexture(2048, 512, (ink, wide, high) => {
    ink.clearRect(0, 0, wide, high);
    // Wrestlers, and those round them.
    for (let bout = 0; bout < 4; bout += 1) {
      const x = 180 + bout * 520;
      const y = high * (0.8 - (bout % 2) * 0.12);
      figure(ink, x - 44, y, 190, 0.7, 1, tint(bout * 3));
      figure(ink, x + 52, y, 200, -0.7, -1, tint(bout * 3 + 1));
      for (let n = 0; n < 9; n += 1)
        figure(
          ink,
          x - 170 + n * 42,
          y - 210 + Math.abs(n - 4) * 9,
          58,
          0,
          n % 2 === 0 ? 1 : -1,
          tint(bout * 11 + n),
        );
      ink.strokeStyle = tint(bout + 7);
      ink.lineWidth = 6;
      ink.beginPath();
      ink.ellipse(x, y + 12, 150, 22, 0, 0, 7);
      ink.stroke();
    }
    // The old signs, a herd of them.
    [8, 9, 10, 14, 4, 5, 18, 0, 20, 15].forEach((symbol, n) => {
      cut(
        ink,
        symbol,
        400 + n * 172,
        90 + scatter(n, 5) * 150,
        84 + scatter(n, 6) * 40,
        tint(n + 40),
        8,
      );
    });
    for (let n = 0; n < 22; n += 1)
      handprint(
        ink,
        40 + scatter(n, 7) * (wide - 80),
        60 + scatter(n, 8) * (high - 120),
        46 + scatter(n, 9) * 16,
        tint(n + 70),
      );
    // Spirals.
    for (let n = 0; n < 5; n += 1) {
      ink.strokeStyle = tint(n + 90);
      ink.lineWidth = 7;
      ink.beginPath();
      const [cx, cy] = [330 + n * 400, 330 - (n % 2) * 160];
      for (let a = 0; a < 18; a += 0.2) {
        const far = 4 + a * 3;
        ink.lineTo(cx + Math.cos(a) * far, cy + Math.sin(a) * far);
      }
      ink.stroke();
    }
  });
  if (made !== null) {
    made.wrapS = RepeatWrapping;
    made.anisotropy = 8;
  }
  return made;
}
