import { cardCopy } from "../script/cards.ts";
import type { CardFacts } from "./facts.ts";
import {
  cardHigh,
  cardWide,
  gilded,
  heavy,
  type Pen,
  plain,
  plate,
} from "./metals.ts";
import { cover } from "./scene.ts";

// The three pictures a card can be sent as: the card itself; a square post, the card leaning on its own back with the words beside it;
// and a tall story, the card large with the place it was won thrown soft behind it.
export type Shape = "card" | "square" | "story";

export const sizes: Readonly<Record<Shape, readonly [number, number]>> = {
  card: [cardWide, cardHigh],
  square: [1_080, 1_080],
  story: [1_080, 1_920],
};

// A card laid down somewhere, turned a little, with its shadow and its corners round.
function lay(
  pen: Pen,
  face: HTMLCanvasElement,
  x: number,
  y: number,
  high: number,
  turn: number,
): void {
  const wide = (high * cardWide) / cardHigh;
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.shadowBlur = 70;
  pen.shadowColor = "rgb(0 0 0 / 0.75)";
  pen.shadowOffsetY = 26;
  pen.fillStyle = "#1a0f3a";
  plate(pen, -wide / 2, -high / 2, wide, high, high * 0.04);
  pen.fill();
  pen.shadowBlur = 0;
  pen.shadowOffsetY = 0;
  pen.clip();
  pen.drawImage(face, -wide / 2, -high / 2, wide, high);
  pen.restore();
}

function behind(
  pen: Pen,
  photo: HTMLCanvasElement,
  w: number,
  h: number,
): void {
  const soft = document.createElement("canvas");
  soft.width = 36;
  soft.height = Math.round((36 * h) / w);
  const small = soft.getContext("2d");
  if (small !== null) cover(small, photo, 0, 0, soft.width, soft.height);
  pen.fillStyle = "#150a30";
  pen.fillRect(0, 0, w, h);
  pen.imageSmoothingQuality = "high";
  cover(pen, soft, 0, 0, w, h);
  const glow = pen.createRadialGradient(
    w / 2,
    h / 2,
    60,
    w / 2,
    h / 2,
    h * 0.7,
  );
  glow.addColorStop(0, "rgb(255 180 90 / 0.34)");
  glow.addColorStop(0.45, "rgb(70 24 120 / 0.42)");
  glow.addColorStop(1, "rgb(8 3 24 / 0.94)");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
}

// Draws a card in a shape onto `canvas`; false where this browser cannot draw.
export function compose(
  canvas: HTMLCanvasElement,
  shape: Shape,
  faces: {
    readonly back: HTMLCanvasElement;
    readonly front: HTMLCanvasElement;
  },
  photo: HTMLCanvasElement,
  card: CardFacts,
): boolean {
  const [w, h] = sizes[shape];
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext("2d");
  if (pen === null) return false;
  if (shape === "card") {
    pen.drawImage(faces.front, 0, 0);
    return true;
  }
  behind(pen, photo, w, h);
  if (shape === "square") {
    lay(pen, faces.back, w / 2 + 150, h / 2 + 6, 930, 0.17);
    lay(pen, faces.front, w / 2 - 70, h / 2, 990, -0.045);
    return true;
  }
  lay(pen, faces.back, w / 2 + 70, 900, 1_270, 0.11);
  lay(pen, faces.front, w / 2 - 14, 900, 1_330, -0.03);
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.shadowBlur = 24;
  pen.shadowColor = "#ffab3a";
  pen.fillStyle = gilded(pen, 1_704, 58);
  pen.font = `900 58px ${heavy}`;
  pen.fillText(cardCopy.game, w / 2, 1_704);
  pen.shadowBlur = 0;
  pen.fillStyle = "#fff3dc";
  pen.font = `italic 700 34px ${plain}`;
  pen.fillText(card.words.title, w / 2, 1_762);
  return true;
}
