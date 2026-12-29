import { Vector3 } from "three";

import { eyesFrom } from "./athlete.ts";
import type { Hung } from "./hung.ts";
import { num } from "./num.ts";

// A hatter's block of somebody's own head: how far their skull reaches every way from its middle (their ears left out), so that whatever goes
// on it sits on it. All of it is in the head joint's space, in metres: +y up, +z the way they face.

const rows = 14;
const cols = 24;
const deepest = Math.PI * 0.56;

export interface HeadForm {
  readonly centre: Vector3;
  // The top of the left ear, the middle of the left eye, and how far forward the brow over it comes.
  readonly brow: number;
  readonly ear: Vector3;
  readonly eye: Vector3;
  // The surface so far down from the crown (radians) and round from the front (toward their left), and `out` over it.
  at(down: number, round: number, out?: number): Vector3;
  // The same at a height; below the widest of the head it hangs nearly straight.
  level(y: number, round: number, out?: number): Vector3;
  // How far down from the crown a height is there (radians).
  downTo(y: number, round: number): number;
}

export function headFormOf({ head, one, shares, skin }: Hung): HeadForm {
  const { at, sheet } = skin.laid;
  const each = sheet.marks.length / sheet.count;
  const centre = new Vector3(...one.skull.centre);
  const [ex = 0.033, ey = 0.045, ez = 0.08] = eyesFrom(one, shares)[0] ?? [];
  const ear = new Vector3(0.076, -9, 0);
  let brow = ez;
  const reach = new Float32Array(rows * cols);
  const p = new Vector3();
  for (let i = 0; i < sheet.count; i += 1) {
    p.fromArray(at, i * 3).sub(head);
    if (p.y < centre.y - 0.03) continue;
    if (num(sheet.marks, i * each + 7) > 150) {
      if (p.x > 0 && p.y > ear.y) ear.copy(p);
      continue;
    }
    if (Math.abs(p.x - ex) < 0.013 && Math.abs(p.y - ey - 0.008) < 0.018)
      brow = Math.max(brow, p.z);
    p.sub(centre);
    const far = p.length();
    const down = Math.acos(p.y / far);
    if (down > deepest) continue;
    const row = Math.min(rows - 1, Math.floor((down / deepest) * rows));
    const turn = (Math.atan2(p.x, p.z) / (Math.PI * 2) + 1) % 1;
    const cell = row * cols + (Math.floor(turn * cols) % cols);
    reach[cell] = Math.max(num(reach, cell), far);
  }
  // Where nobody measured, as an even skull would be; then smoothed, for a hat bridges what is hollow.
  const [rx = 0.075, ry = 0.105, rz = 0.09] = one.skull.radii;
  const round = (row: number, col: number): number => {
    const down = ((row + 0.5) / rows) * deepest;
    const turn = ((col + 0.5) / cols) * Math.PI * 2;
    const side = Math.sin(down);
    return (
      1 /
      Math.hypot(
        (side * Math.sin(turn)) / rx,
        Math.cos(down) / ry,
        (side * Math.cos(turn)) / rz,
      )
    );
  };
  const cell = (row: number, col: number): number =>
    Math.max(0, Math.min(rows - 1, row)) * cols + ((col + cols) % cols);
  for (let i = 0; i < reach.length; i += 1)
    if (num(reach, i) === 0) reach[i] = round(Math.floor(i / cols), i % cols);
  for (let pass = 0; pass < 2; pass += 1) {
    const was = reach.slice();
    for (let row = 0; row < rows; row += 1)
      for (let col = 0; col < cols; col += 1) {
        const get = (r: number, c: number): number =>
          was[cell(row + r, col + c)] ?? ry;
        const near =
          get(0, 0) * 2 + get(1, 0) + get(-1, 0) + get(0, 1) + get(0, -1);
        reach[cell(row, col)] = near / 6;
      }
  }
  let crown = 0;
  for (let col = 0; col < cols; col += 1) crown += (reach[col] ?? ry) / cols;
  const far = (down: number, turned: number): number => {
    const y = (Math.min(down, deepest) / deepest) * rows - 0.5;
    const x = ((turned / (Math.PI * 2) + 2) % 1) * cols - 0.5;
    const [row, col] = [Math.floor(y), Math.floor(x)];
    const [v, u] = [y - row, x - col];
    const get = (r: number, c: number): number =>
      r < 0 ? crown : (reach[cell(r, c)] ?? ry);
    return (
      (get(row, col) * (1 - u) + get(row, col + 1) * u) * (1 - v) +
      (get(row + 1, col) * (1 - u) + get(row + 1, col + 1) * u) * v
    );
  };
  const point = (down: number, turned: number, out = 0): Vector3 =>
    new Vector3(
      Math.sin(down) * Math.sin(turned),
      Math.cos(down),
      Math.sin(down) * Math.cos(turned),
    )
      .multiplyScalar(far(down, turned) + out)
      .add(centre);
  const downTo = (y: number, turned: number): number => {
    let down = Math.PI / 2;
    for (let k = 0; k < 4; k += 1)
      down = Math.acos(
        Math.max(-1, Math.min(1, (y - centre.y) / far(down, turned))),
      );
    return down;
  };
  if (ear.y < -1) ear.y = ey;
  return {
    at: point,
    brow,
    centre,
    downTo,
    ear,
    eye: new Vector3(ex, ey, ez),
    level(y, turned, out = 0) {
      if (y >= centre.y) return point(downTo(y, turned), turned, out);
      const under = (centre.y - y) / 0.1;
      const side = far(Math.PI / 2, turned) * (1 - 0.1 * under * under) + out;
      return new Vector3(
        centre.x + Math.sin(turned) * side,
        y,
        centre.z + Math.cos(turned) * side,
      );
    },
  };
}
