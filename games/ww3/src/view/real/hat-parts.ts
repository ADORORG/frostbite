import { type BufferGeometry, Vector3 } from "three";

import type { Put } from "../body/kit.ts";
import { ball } from "../shapes.ts";
import type { HeadForm } from "./headform.ts";
import { sheet, through } from "./sheeting.ts";

// What every hat is made with: a crown drawn over the head down to an edge, a band round it, and cloth tied behind.

export type Round = (round: number) => number;
export const v = (x: number, y: number, z: number): Vector3 =>
  new Vector3(x, y, z);
export const whole = Math.PI * 2;
export const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// 0 at the front, 1 at the back.
export const behind = (round: number): number => (1 - Math.cos(round)) / 2;
// How far round from the front, either way (0 to pi).
export const aside = (round: number): number =>
  Math.acos(Math.max(-1, Math.min(1, Math.cos(round))));

// Over the head from the crown down to an edge at the height `edge` gives, `out` over the skin (by how far down it is, and where round).
export function crownOf(
  form: HeadForm,
  edge: Round,
  out: (down: number, round: number) => number,
  cols = 44,
  rows = 14,
): BufferGeometry {
  const { centre } = form;
  // How far down the edge is, all the way round.
  const deep = Array.from({ length: cols }, (_, col) => {
    const round = (col / cols) * whole;
    return form.downTo(edge(round), round);
  });
  return sheet(
    rows + 2,
    cols,
    (t, across) => {
      const round = across * whole;
      const k = Math.min(1, (t * (rows + 2)) / rows);
      // The last two rows turn under, so that it has a thickness.
      const under = Math.max(0, t * (rows + 2) - rows) / 2;
      const thick = out(k, round) * (1 - under) + 0.001 * under;
      const y = edge(round);
      if (y >= centre.y)
        return form.at(
          (deep[Math.round(across * cols) % cols] ?? 1) * k,
          round,
          thick,
        );
      return k < 0.7
        ? form.at((Math.PI / 2) * (k / 0.7), round, thick)
        : form.level(
            centre.y + (y - centre.y) * ((k - 0.7) / 0.3),
            round,
            thick,
          );
    },
    true,
  );
}

// A band round the head between two heights, full in its middle.
export function bandOf(
  form: HeadForm,
  low: Round,
  high: Round,
  out: number,
  ribs = 0,
  cols = 44,
): BufferGeometry {
  return sheet(
    8,
    cols,
    (t, across) => {
      const round = across * whole;
      const full = Math.min(1, Math.sin(Math.min(1, t * 1.02) * Math.PI) * 2.4);
      const y = high(round) + (low(round) - high(round)) * t;
      const rib = ribs === 0 ? 0 : 0.0014 * Math.cos(round * ribs);
      return form.level(y, round, 0.001 + (out + rib) * Math.max(0, full));
    },
    true,
  );
}

// A strip of cloth hanging along a path, `wide` across, waving a little.
const strip = (path: (t: number) => Vector3, wide: number): BufferGeometry =>
  sheet(10, 4, (t, across) =>
    path(t).add(
      v(
        (across - 0.5) * wide * (0.55 + 0.75 * t),
        0,
        0.003 * Math.sin(t * 7 + across * 3),
      ),
    ),
  );

// Tied at the back of the head: a knot and two ends.
export function tied(
  put: Put,
  form: HeadForm,
  colour: string,
  y: number,
): void {
  const knot = form.level(y, Math.PI, 0.008);
  put(ball(1), { colour }, { at: knot.toArray(), size: [0.016, 0.012, 0.01] });
  for (const side of [-1, 1])
    put(
      strip(
        through([
          knot.clone(),
          knot.clone().add(v(side * 0.018, -0.02, -0.016)),
          knot.clone().add(v(side * 0.028, -0.075, -0.018)),
          knot
            .clone()
            .add(v(side * 0.034, -0.12 - (side > 0 ? 0.02 : 0), -0.01)),
        ]),
        0.026,
      ),
      { colour },
    );
}
