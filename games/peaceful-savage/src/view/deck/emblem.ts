import { deckWords } from "../../script/deck.ts";
import { noise } from "../palette.ts";

// What the family's game is known by: its name, one word over the next, and the ancestor tree standing faintly under it.
interface Pen {
  readonly pen: CanvasRenderingContext2D;
  readonly roll: () => number;
}

// A limb and all that grows from it, each a little thinner and leaning its own way. `up` is 1 for the boughs, -1 for the roots.
function limb(
  { pen, roll }: Pen,
  from: readonly [number, number],
  way: number,
  long: number,
  thick: number,
  up: 1 | -1,
): void {
  const lean = (roll() - 0.5) * 0.5;
  const [x, y] = from;
  const to = [
    x + Math.sin(way + lean) * long,
    y - up * Math.cos(way + lean) * long,
  ] as const;
  pen.lineWidth = thick;
  pen.beginPath();
  pen.moveTo(x, y);
  pen.quadraticCurveTo(
    x + Math.sin(way) * long * 0.55,
    y - up * Math.cos(way) * long * 0.55,
    to[0],
    to[1],
  );
  pen.stroke();
  if (thick < 2.2) {
    // A leaf at the end of every twig, and nothing at the end of a root.
    if (up === 1) {
      pen.beginPath();
      pen.arc(to[0], to[1], 4.5, 0, Math.PI * 2);
      pen.fill();
    }
    return;
  }
  const many = thick > 9 ? 3 : 2;
  for (let k = 0; k < many; k += 1) {
    const side = (k / (many - 1) - 0.5) * 2;
    limb(
      { pen, roll },
      to,
      (way + lean) * 0.86 + side * (0.34 + roll() * 0.24),
      long * (0.7 + roll() * 0.16),
      thick * (0.62 + roll() * 0.08),
      up,
    );
  }
}

// The tree about where the pen is, nearly 800 high and 560 across: four strands wound into a trunk, its boughs over it and its roots under.
export function ancestorTree(pen: CanvasRenderingContext2D, ink: string): void {
  const roll = noise(1_619);
  pen.strokeStyle = ink;
  pen.fillStyle = ink;
  pen.lineCap = "round";
  for (let k = 0; k < 4; k += 1) {
    pen.lineWidth = 9;
    pen.beginPath();
    for (let y = -70; y <= 190; y += 10) {
      const wide = 15 + 22 * Math.abs((y - 50) / 130) ** 2.2;
      const x = Math.sin(y * 0.024 + (k * Math.PI) / 2) * wide;
      if (y === -70) pen.moveTo(x, y);
      else pen.lineTo(x, y);
    }
    pen.stroke();
  }
  for (const [way, long] of [
    [-0.95, 92],
    [-0.42, 112],
    [0.05, 122],
    [0.5, 108],
    [1, 90],
  ] as const)
    limb({ pen, roll }, [way * 22, -66], way, long, 13, 1);
  for (const [way, long] of [
    [-1.12, 74],
    [-0.45, 66],
    [0.4, 68],
    [1.1, 72],
  ] as const)
    limb({ pen, roll }, [way * 24, 186], way, long, 10, -1);
}

const serif = 'Georgia, "Times New Roman", serif';

// The name, stacked: its lines about where the pen is, with a dark edge that keeps it clear of the tree.
export function stackedName(
  pen: CanvasRenderingContext2D,
  ink: { readonly edge: string; readonly gold: string },
  size = 208,
): void {
  pen.save();
  pen.font = `700 ${String(size)}px ${serif}`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  pen.lineWidth = size * 0.1;
  pen.strokeStyle = ink.edge;
  pen.fillStyle = ink.gold;
  deckWords.stacked.forEach((word, k) => {
    const y = (k - 1) * size * 1.02;
    pen.strokeText(word, 0, y);
    pen.fillText(word, 0, y);
  });
  pen.restore();
}
