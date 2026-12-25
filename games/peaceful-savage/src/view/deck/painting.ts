import { deckWords, promptCards, type Suit } from "../../script/deck.ts";

// What is printed on the family's deck: its cards, its box and the runner it is laid out on. Whatever is gold is pressed in foil, so each is
// painted twice: once in its colours, and once to say which of it shines (sheets.ts).
export interface Inks {
  readonly gold: (colour: string) => string;
  readonly plain: (colour: string) => string;
}
export const colours: Inks = { gold: (c) => c, plain: (c) => c };

const suits: Readonly<
  Record<Suit, { readonly deep: string; readonly light: string }>
> = {
  deep: { deep: "#23104f", light: "#7a5ad0" },
  light: { deep: "#8a3b12", light: "#f3a63c" },
  see: { deep: "#0e4a54", light: "#46c9bb" },
};

const serif = 'Georgia, "Times New Roman", serif';

// Lines of `text` no wider than there is room for.
function lines(
  pen: CanvasRenderingContext2D,
  text: string,
  wide: number,
): string[] {
  const out: string[] = [];
  for (const word of text.split(" ")) {
    const last = out[out.length - 1];
    if (last !== undefined && pen.measureText(`${last} ${word}`).width <= wide)
      out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

// The sign of each suit, drawn in one line of gold: a leaping spiral, two eyes that meet, and a wave going down.
function sign(
  pen: CanvasRenderingContext2D,
  suit: Suit,
  x: number,
  y: number,
  size: number,
): void {
  pen.beginPath();
  if (suit === "light")
    for (let a = 0; a < 15; a += 0.12) {
      const r = (size * a) / 15;
      const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.86];
      if (a === 0) pen.moveTo(px, py);
      else pen.lineTo(px, py);
    }
  else if (suit === "see")
    for (const side of [-1, 1]) {
      const cx = x + side * size * 0.5;
      pen.moveTo(cx - size * 0.5, y);
      pen.quadraticCurveTo(cx, y - size * 0.62, cx + size * 0.5, y);
      pen.quadraticCurveTo(cx, y + size * 0.62, cx - size * 0.5, y);
      pen.moveTo(cx + size * 0.17, y);
      pen.arc(cx, y, size * 0.17, 0, Math.PI * 2);
    }
  else
    for (let row = 0; row < 4; row += 1) {
      const half = size * (1 - row * 0.2);
      for (let t = -1; t <= 1; t += 0.05) {
        const px = x + t * half;
        const py =
          y - size * 0.6 + row * size * 0.42 + Math.sin(t * 6) * size * 0.1;
        if (t === -1) pen.moveTo(px, py);
        else pen.lineTo(px, py);
      }
    }
  pen.stroke();
}

export function ground(
  pen: CanvasRenderingContext2D,
  wide: number,
  high: number,
  from: string,
  to: string,
): void {
  const fill = pen.createLinearGradient(0, 0, wide * 0.4, high);
  fill.addColorStop(0, from);
  fill.addColorStop(1, to);
  pen.fillStyle = fill;
  pen.fillRect(0, 0, wide, high);
}

// The woven border every card has: steps and diamonds, as in the jackets.
function border(
  pen: CanvasRenderingContext2D,
  wide: number,
  high: number,
): void {
  pen.lineWidth = 3;
  pen.strokeRect(26, 26, wide - 52, high - 52);
  pen.lineWidth = 2;
  pen.strokeRect(58, 58, wide - 116, high - 116);
  const step = 22;
  pen.beginPath();
  const run = (
    count: number,
    at: (k: number) => readonly [number, number],
  ): void => {
    for (let k = 0; k <= count; k += 1) {
      const [x, y] = at(k);
      if (k === 0) pen.moveTo(x, y);
      else pen.lineTo(x, y);
    }
  };
  const across = Math.floor((wide - 60) / step);
  const down = Math.floor((high - 60) / step);
  for (const y of [42, high - 42])
    run(across, (k) => [
      30 + (k * (wide - 60)) / across,
      y + (k % 2 === 0 ? -9 : 9),
    ]);
  for (const x of [42, wide - 42])
    run(down, (k) => [
      x + (k % 2 === 0 ? -9 : 9),
      30 + (k * (high - 60)) / down,
    ]);
  pen.stroke();
}

export function paintFront(
  pen: CanvasRenderingContext2D,
  index: number,
  { gold, plain }: Inks = colours,
): void {
  const card = promptCards[index];
  if (card === undefined) return;
  const { deep, light } = suits[card.suit];
  ground(pen, 720, 1020, plain(light), plain(deep));
  pen.strokeStyle = gold("#ffe2a0");
  border(pen, 720, 1020);
  pen.lineWidth = 6;
  pen.lineCap = "round";
  sign(pen, card.suit, 360, 250, 92);
  pen.textAlign = "center";
  pen.font = `600 30px ${serif}`;
  pen.fillStyle = gold("#ffe2a0");
  pen.fillText(deckWords.suits[card.suit].toUpperCase(), 360, 424);
  pen.fillStyle = plain("#fff6e0");
  pen.font = `700 62px ${serif}`;
  pen.fillText(card.title, 360, 500);
  pen.font = `400 43px ${serif}`;
  lines(pen, card.ask, 540).forEach((line, k) => {
    pen.fillText(line, 360, 584 + k * 56);
  });
}

// A tree of light whose roots mirror its boughs, about the middle of where the pen is.
function treeOfLight(pen: CanvasRenderingContext2D, gold: string): void {
  pen.strokeStyle = gold;
  pen.lineWidth = 4;
  for (const way of [1, -1])
    for (let k = -3; k <= 3; k += 1) {
      const [x, y] = [k * 62, -way * (300 - Math.abs(k) * 34)];
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.bezierCurveTo(0, -way * 150, k * 52, -way * 130, x, y);
      pen.stroke();
      pen.beginPath();
      pen.arc(x, y, way > 0 ? 13 : 6, 0, Math.PI * 2);
      pen.stroke();
    }
  pen.beginPath();
  pen.arc(0, 0, 40, 0, Math.PI * 2);
  pen.fillStyle = gold;
  pen.fill();
}

export function paintBack(
  pen: CanvasRenderingContext2D,
  { gold, plain }: Inks = colours,
): void {
  ground(pen, 720, 1020, plain("#3a1c74"), plain("#120a34"));
  pen.strokeStyle = gold("#ffcf6a");
  border(pen, 720, 1020);
  pen.save();
  pen.translate(360, 510);
  treeOfLight(pen, gold("#ffcf6a"));
  pen.restore();
}

// The box's sheet, laid flat (art/things/cards.py folds it): the front, its right side, the back and its left side along the bottom, and the
// top over the front with the bottom over the back. In tenths of a millimetre, near enough.
export const boxSheet = { deep: 760, high: 1_860, wide: 1_340 } as const;

export function paintBox(
  pen: CanvasRenderingContext2D,
  { gold, plain }: Inks = colours,
): void {
  const { deep, high, wide } = boxSheet;
  const foil = gold("#ffcf6a");
  const panel = (
    x: number,
    y: number,
    w: number,
    h: number,
    paint: () => void,
  ): void => {
    pen.save();
    pen.translate(x, y);
    ground(pen, w, h, plain("#4a2292"), plain("#150b3a"));
    pen.strokeStyle = foil;
    pen.save();
    pen.scale(1.6, 1.6);
    border(pen, w / 1.6, h / 1.6);
    pen.restore();
    paint();
    pen.restore();
  };
  const signs = (x: number, y: number, size: number, apart: number): void => {
    pen.strokeStyle = foil;
    pen.lineWidth = size / 11;
    pen.lineCap = "round";
    (["light", "see", "deep"] as const).forEach((suit, k) => {
      sign(pen, suit, x + (k - 1) * apart, y, size);
    });
  };
  const name = (x: number, y: number, size: number): void => {
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillStyle = foil;
    pen.font = `700 ${String(size)}px ${serif}`;
    pen.fillText(deckWords.name, x, y);
  };
  panel(0, deep, wide, high, () => {
    pen.save();
    pen.translate(wide / 2, 720);
    pen.scale(1.42, 1.42);
    treeOfLight(pen, foil);
    pen.restore();
    // Its name stands in a band of its own, clear of the tree.
    name(wide / 2, 1_350, 138);
    signs(wide / 2, 1_570, 78, 250);
  });
  for (const x of [wide, wide * 2 + deep])
    panel(x, deep, deep, high, () => {
      pen.save();
      pen.translate(deep / 2, high / 2);
      pen.rotate(-Math.PI / 2);
      name(0, 0, 128);
      pen.restore();
    });
  panel(wide + deep, deep, wide, high, () => {
    signs(wide / 2, 560, 130, 390);
    pen.textAlign = "center";
    pen.fillStyle = plain("#fff6e0");
    pen.font = `400 78px ${serif}`;
    lines(pen, deckWords.does, 960).forEach((line, k) => {
      pen.fillText(line, wide / 2, 900 + k * 112);
    });
  });
  panel(0, 0, wide, deep, () => {
    name(wide / 2, deep / 2, 128);
  });
  panel(wide + deep, 0, wide, deep, () => {
    signs(wide / 2, deep / 2, 90, 290);
  });
}

// The velvet runner: plum, with a woven border and a row of diamonds within diamonds down its middle.
export function paintRunner(
  pen: CanvasRenderingContext2D,
  wide: number,
  long: number,
): void {
  ground(pen, wide, long, "#5b1f4e", "#3a1338");
  pen.strokeStyle = "#d9a441";
  border(pen, wide, long);
  const count = 9;
  for (let k = 0; k < count; k += 1) {
    const y = (long * (k + 0.5)) / count;
    for (const [size, colour] of [
      [92, "#d9a441"],
      [66, "#46a79c"],
      [40, "#e6b76a"],
    ] as const) {
      pen.strokeStyle = colour;
      pen.lineWidth = 7;
      pen.beginPath();
      pen.moveTo(wide / 2, y - size);
      pen.lineTo(wide / 2 + size, y);
      pen.lineTo(wide / 2, y + size);
      pen.lineTo(wide / 2 - size, y);
      pen.closePath();
      pen.stroke();
    }
  }
}
