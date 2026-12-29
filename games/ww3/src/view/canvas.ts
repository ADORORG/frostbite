import { CanvasTexture, SRGBColorSpace } from "three";

// Pictures painted in code onto a canvas and used as textures: emblems, the ring's mat, the big screen, belt plates. Where there is no
// document (a test in node) or no 2D context, there is no picture and the thing is drawn without it.

export type Ink = CanvasRenderingContext2D;

export function makeCanvas(
  width: number,
  height: number,
): { readonly canvas: HTMLCanvasElement; readonly ink: Ink } | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ink = canvas.getContext("2d");
  return ink === null ? null : { canvas, ink };
}

export function paintedTexture(
  width: number,
  height: number,
  draw: (ink: Ink, width: number, height: number) => void,
): CanvasTexture | null {
  const made = makeCanvas(width, height);
  if (made === null) return null;
  draw(made.ink, width, height);
  const texture = new CanvasTexture(made.canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Brush-like text: a dark shadow under it, then the colour, so it reads on anything.
export function lettering(
  ink: Ink,
  text: string,
  x: number,
  y: number,
  size: number,
  colour: string,
  font = "Georgia, 'Times New Roman', serif",
): void {
  ink.font = `bold ${String(size)}px ${font}`;
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillStyle = "rgba(20, 12, 8, 0.65)";
  ink.fillText(text, x + size * 0.05, y + size * 0.06);
  ink.fillStyle = colour;
  ink.fillText(text, x, y);
}

// Soft paint daubs over an area, for the look of a hand-painted surface.
export function daubs(
  ink: Ink,
  width: number,
  height: number,
  colours: readonly string[],
  count: number,
  seed: number,
): void {
  let state = seed;
  const next = (): number => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
  for (let at = 0; at < count; at += 1) {
    ink.globalAlpha = 0.05 + next() * 0.08;
    ink.fillStyle = colours[at % colours.length] ?? "#ffffff";
    ink.beginPath();
    ink.ellipse(
      next() * width,
      next() * height,
      6 + next() * 40,
      3 + next() * 14,
      next() * Math.PI,
      0,
      Math.PI * 2,
    );
    ink.fill();
  }
  ink.globalAlpha = 1;
}
