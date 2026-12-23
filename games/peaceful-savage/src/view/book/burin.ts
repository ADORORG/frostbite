// The strokes an engraving is cut with.
export type Pen = CanvasRenderingContext2D;
export type Cut = (pen: Pen, random: () => number) => void;

// Every line a little heavier than it is asked for, so the finest still print.
const heavy = (wide: number): number => wide * 1.15 + 0.5;

export const line = (
  pen: Pen,
  points: readonly (readonly [number, number])[],
  wide = 1,
): void => {
  pen.lineWidth = heavy(wide);
  pen.beginPath();
  points.forEach(([x, y], k) => {
    if (k === 0) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  });
  pen.stroke();
};

export const arc = (
  pen: Pen,
  x: number,
  y: number,
  r: number,
  wide = 1,
  from = 0,
  to = Math.PI * 2,
): void => {
  pen.lineWidth = heavy(wide);
  pen.beginPath();
  pen.arc(x, y, r, from, to);
  pen.stroke();
};

export const oval = (
  pen: Pen,
  rx: number,
  ry: number,
  lean: number,
  wide: number,
): void => {
  pen.lineWidth = heavy(wide);
  pen.beginPath();
  pen.ellipse(0, 0, rx, ry, lean, 0, Math.PI * 2);
  pen.stroke();
};

export const star = (pen: Pen, x: number, y: number, r: number): void => {
  for (let k = 0; k < 4; k += 1) {
    const a = (k * Math.PI) / 4;
    const far = k % 2 === 0 ? r : r * 0.45;
    line(
      pen,
      [
        [x - Math.cos(a) * far, y - Math.sin(a) * far],
        [x + Math.cos(a) * far, y + Math.sin(a) * far],
      ],
      1.4,
    );
  }
};

export const stars = (pen: Pen, random: () => number, count: number): void => {
  for (let k = 0; k < count; k += 1) {
    const a = random() * Math.PI * 2;
    const r = 150 + random() * 110;
    star(pen, Math.cos(a) * r, Math.sin(a) * r, 4 + random() * 9);
  }
};

// A ball shaded round its lower side with curved strokes.
export const globe = (pen: Pen, x: number, y: number, r: number): void => {
  arc(pen, x, y, r, 2.4);
  for (let k = 1; k < 9; k += 1)
    arc(
      pen,
      x - k * r * 0.045,
      y - k * r * 0.055,
      r * (1 - k * 0.012),
      1,
      0.1,
      1.5,
    );
};
