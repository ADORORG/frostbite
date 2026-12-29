import {
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
} from "three";

import type { Frame } from "../body/frame.ts";
import { at } from "../body/joints.ts";
import { num } from "./num.ts";

// What hangs from the waist: coat tails, a robe's skirt, pleated hakama, an apron, a row of armoured plates; and belts. Each is hung round the
// wrestler's own trousers, wherever those stand out, and follows both thighs, the more so the lower it is.

export interface Hang {
  readonly bib?: number;
  readonly flare: number;
  readonly folds: number;
  readonly long: number;
  readonly open: number;
  readonly plates?: number;
}

// How far the body stands out from its middle at a height: to the side, before and behind.
interface Round {
  readonly back: number;
  readonly front: number;
  readonly side: number;
}

export interface Waist {
  readonly high: number;
  readonly low: number;
  round(y: number): Round;
}

// Measured on the trousers (or whatever is worn there) as they are on this body.
export function waistOf(
  frame: Frame,
  trousers: Float32Array,
  above = 0,
): Waist {
  const joint = (name: string) => frame.position[at(name)];
  const pelvis = joint("pelvis")?.y ?? 1;
  const high = pelvis + 0.075 * frame.proportions.torso + above;
  const low = (joint("ankleL")?.y ?? 0.08) - 0.01;
  const steps = 60;
  const rows = Array.from({ length: steps + 1 }, () => ({
    back: 0.06,
    front: 0.06,
    side: 0.1,
  }));
  const middle = joint("pelvis")?.z ?? 0;
  for (let i = 0; i < trousers.length; i += 3) {
    const [x, y, z] = [
      num(trousers, i),
      num(trousers, i + 1),
      num(trousers, i + 2),
    ];
    const row = rows[Math.round(((high - y) / (high - low)) * steps)];
    if (row === undefined) continue;
    row.side = Math.max(row.side, Math.abs(x));
    row.front = Math.max(row.front, z - middle);
    row.back = Math.max(row.back, middle - z);
  }
  return {
    high,
    low,
    round(y) {
      const t = Math.min(1, Math.max(0, (high - y) / (high - low))) * steps;
      const a = rows[Math.floor(t)];
      const b = rows[Math.min(steps, Math.floor(t) + 1)] ?? a;
      if (a === undefined || b === undefined)
        return { back: 0.1, front: 0.1, side: 0.15 };
      const mix = (from: number, to: number) => from + (to - from) * (t % 1);
      return {
        back: mix(a.back, b.back),
        front: mix(a.front, b.front),
        side: mix(a.side, b.side),
      };
    },
  };
}

const eased = (low: number, high: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

interface Weave {
  readonly index: number[];
  readonly marks: number[];
  readonly places: number[];
  readonly seam: number[];
  readonly skin: number[];
  readonly uv: number[];
  readonly weight: number[];
}

// One sheet of it, from `from` to `to` radians round (0 is straight ahead, a quarter turn their left).
function panel(
  out: Weave,
  frame: Frame,
  waist: Waist,
  hang: Hang,
  from: number,
  to: number,
): void {
  const middle = frame.position[at("pelvis")]?.z ?? 0;
  const rigid = hang.plates !== undefined;
  const around = rigid ? 5 : Math.max(8, Math.round((to - from) * 11));
  const down = rigid ? 4 : 14;
  const bottom = waist.high + (waist.low - waist.high) * hang.long;
  const start = out.places.length / 3;
  let widest: Round = { back: 0, front: 0, side: 0 };
  const rows = Array.from({ length: down + 1 }, (_, row) => {
    const t = row / down;
    const y = waist.high + (bottom - waist.high) * t;
    const now = waist.round(y);
    // It falls straight from where the body is widest.
    widest = {
      back: Math.max(widest.back, now.back),
      front: Math.max(widest.front, now.front * 0.96),
      side: Math.max(widest.side, now.side * (t > 0.5 ? 0.9 : 1)),
    };
    return { round: widest, t, y };
  });
  for (const { round, t, y } of rows)
    for (let k = 0; k <= around; k += 1) {
      const a = from + ((to - from) * k) / around;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const fall = eased(0.02, 0.9, t);
      const fold =
        hang.folds === 0
          ? 0
          : Math.cos(a * hang.folds + 1.3) * 0.02 * fall +
            Math.cos(a * hang.folds * 2.3 + 0.4 + t) * 0.008 * fall;
      const room =
        0.006 + 0.02 * eased(0, 0.12, t) + hang.flare * 0.11 * fall + fold;
      out.places.push(
        s * (round.side + room),
        y + (rigid ? 0 : Math.abs(s) * 0.006),
        middle + c * ((c > 0 ? round.front : round.back) + room),
      );
      out.uv.push((a * 0.17) / 0.09, y / 0.09);
      const left = eased(-0.4, 0.4, s);
      const much = eased(-0.02, 0.24, t * hang.long) * (rigid ? 0.75 : 0.92);
      const knee = eased(0.55, 1, t * hang.long) * 0.45;
      out.skin.push(
        at("pelvis"),
        at("hipL"),
        at("hipR"),
        at(left > 0.5 ? "kneeL" : "kneeR"),
      );
      out.weight.push(
        1 - much,
        much * left * (1 - knee),
        much * (1 - left) * (1 - knee),
        much * knee,
      );
      out.marks.push(
        0.72 + 0.28 * Math.min(1, t * 6) - Math.max(0, -fold) * 9,
        0,
        0,
        0,
      );
      out.seam.push(0.2, 1, -1);
    }
  const wide = around + 1;
  for (let row = 0; row < down; row += 1)
    for (let k = 0; k < around; k += 1) {
      const a = start + row * wide + k;
      out.index.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
    }
}

const empty = (): Weave => ({
  index: [],
  marks: [],
  places: [],
  seam: [],
  skin: [],
  uv: [],
  weight: [],
});

function shapeOf(out: Weave): BufferGeometry {
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(out.places, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(out.uv, 2));
  shape.setAttribute("marks", new Float32BufferAttribute(out.marks, 4));
  shape.setAttribute("seam", new Float32BufferAttribute(out.seam, 3));
  shape.setAttribute("skinIndex", new Uint16BufferAttribute(out.skin, 4));
  shape.setAttribute("skinWeight", new Float32BufferAttribute(out.weight, 4));
  shape.setIndex(out.index);
  shape.computeVertexNormals();
  return shape;
}

export function skirtOf(
  frame: Frame,
  waist: Waist,
  hang: Hang,
): BufferGeometry {
  const out = empty();
  const whole = Math.PI * 2;
  if (hang.bib !== undefined)
    panel(out, frame, waist, hang, -hang.bib, hang.bib);
  else if (hang.plates !== undefined)
    for (let k = 0; k < hang.plates; k += 1) {
      const each = whole / hang.plates;
      const from = each * (k - 0.5);
      panel(out, frame, waist, hang, from + 0.05, from + each - 0.05);
    }
  else panel(out, frame, waist, hang, hang.open, whole - hang.open);
  return shapeOf(out);
}

// A belt: a band round the waist, a little rounded.
export function beltOf(
  frame: Frame,
  waist: Waist,
  wide: number,
  proud: number,
): BufferGeometry {
  const out = empty();
  const middle = frame.position[at("pelvis")]?.z ?? 0;
  const steps = 48;
  const rows = [
    [1, 0.001],
    [0.94, 0.005],
    [0.4, 0.007],
    [-0.4, 0.007],
    [-0.94, 0.005],
    [-1, 0.001],
  ] as const;
  for (const [high, far] of rows)
    for (let k = 0; k <= steps; k += 1) {
      const a = (k / steps) * Math.PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const y = waist.high - 0.012 + (high * wide) / 2;
      const round = waist.round(waist.high - 0.012);
      const room = proud + far;
      out.places.push(
        s * (round.side + room),
        y,
        middle + c * ((c > 0 ? round.front : round.back) + room),
      );
      out.uv.push((a * 0.17) / 0.09, y / 0.09);
      out.skin.push(at("pelvis"), at("spine1"), 0, 0);
      out.weight.push(0.8, 0.2, 0, 0);
      out.marks.push(1, 0, 0, 0);
      out.seam.push(0.2, 1, -1);
    }
  for (let row = 0; row < rows.length - 1; row += 1)
    for (let k = 0; k < steps; k += 1) {
      const a = row * (steps + 1) + k;
      out.index.push(
        a,
        a + steps + 1,
        a + 1,
        a + 1,
        a + steps + 1,
        a + steps + 2,
      );
    }
  return shapeOf(out);
}
