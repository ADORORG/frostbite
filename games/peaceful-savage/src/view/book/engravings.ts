import type { Engraving } from "../../script/books.ts";
import { noise } from "../palette.ts";
import { arc, type Cut, line, type Pen, star } from "./burin.ts";
import { landCuts } from "./cuts-land.ts";
import { skyCuts } from "./cuts-sky.ts";

// The pictures in the books, cut in line like old engravings: everything is drawn in fine strokes, shaded by hatching, inside a border of
// vines. They are drawn in the blue of the page's picture (see lettering.ts), and the page inks them.
const cuts: Readonly<Record<Engraving, Cut>> = { ...landCuts, ...skyCuts };

// The border: two rules, with a vine between them, and a knot at each corner.
function border(pen: Pen, wide: number, high: number): void {
  for (const [inset, thick] of [
    [34, 3.4],
    [44, 1.2],
    [76, 1.2],
  ] as const) {
    pen.lineWidth = thick;
    pen.strokeRect(inset, inset, wide - inset * 2, high - inset * 2);
  }
  const vine = (x0: number, y0: number, x1: number, y1: number): void => {
    const long = Math.hypot(x1 - x0, y1 - y0);
    const count = Math.round(long / 6);
    const [ux, uy] = [(x1 - x0) / long, (y1 - y0) / long];
    line(
      pen,
      Array.from({ length: count + 1 }, (_, k) => {
        const s = Math.sin(k * 0.42) * 7;
        return [x0 + ux * k * 6 - uy * s, y0 + uy * k * 6 + ux * s] as const;
      }),
      1.6,
    );
    for (let k = 6; k < count - 4; k += 7) {
      const s = k % 2 === 0 ? 1 : -1;
      const [x, y] = [
        x0 + ux * k * 6 - uy * s * 9,
        y0 + uy * k * 6 + ux * s * 9,
      ];
      pen.beginPath();
      pen.ellipse(x, y, 6.5, 2.8, Math.atan2(uy, ux) + s * 0.8, 0, Math.PI * 2);
      pen.fill();
    }
  };
  const [a, b, c] = [60, wide - 60, high - 60];
  vine(a + 22, a, b - 22, a);
  vine(a + 22, c, b - 22, c);
  vine(a, a + 22, a, c - 22);
  vine(b, a + 22, b, c - 22);
  for (const [x, y] of [
    [a, a],
    [b, a],
    [a, c],
    [b, c],
  ] as const) {
    for (const r of [15, 10, 4]) arc(pen, x, y, r, r === 10 ? 2.6 : 1.2);
  }
}

// A page's picture, or (with none) only its border and a small ornament at its foot.
export function engrave(
  pen: Pen,
  wide: number,
  high: number,
  picture: Engraving | null,
): void {
  pen.save();
  pen.strokeStyle = "#0000ff";
  pen.fillStyle = "#0000ff";
  pen.lineCap = "round";
  pen.lineJoin = "round";
  border(pen, wide, high);
  if (picture !== null) {
    pen.translate(wide / 2, high / 2);
    const fit = Math.min(wide, high) / 610;
    pen.scale(fit, fit);
    cuts[picture](pen, noise(picture.length * 97 + picture.charCodeAt(0)));
  } else {
    pen.translate(wide / 2, high - 130);
    for (const s of [-1, 1])
      line(
        pen,
        Array.from(
          { length: 40 },
          (_, n) =>
            [s * (12 + n * 4.4), Math.sin(n * 0.3) * (13 - n * 0.3)] as const,
        ),
        2.2,
      );
    star(pen, 0, 0, 15);
  }
  pen.restore();
}
