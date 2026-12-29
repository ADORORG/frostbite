import { type BufferGeometry, type Vector3 } from "three";

import type { Put } from "../body/kit.ts";
import type { Dress } from "../body/palette.ts";
import { ball } from "../shapes.ts";
import {
  bandOf,
  behind,
  crownOf,
  type Round,
  smooth,
  tied,
  v,
  whole,
} from "./hat-parts.ts";
import type { HeadForm } from "./headform.ts";
import { rope, sheet, through } from "./sheeting.ts";

// Hats that are pulled on: caps, beanies and knits, bandanas and headbands, hoods, a chef's toque. (The rest are in `hats-grand.ts` and
// `hats-hard.ts`.)

function cap(
  put: Put,
  form: HeadForm,
  { dark, main }: Dress,
  gold: string,
): void {
  const { eye } = form;
  const edge: Round = (round) => eye.y + 0.043 - 0.032 * behind(round);
  // Six panels, sewn: standing up at the front, a button on top.
  put(
    crownOf(
      form,
      edge,
      (down, round) =>
        0.007 +
        0.01 * Math.sin(Math.min(1, down * 1.1) * Math.PI) * (1 - down * 0.4) +
        0.007 *
          (1 - behind(round)) *
          Math.sin(Math.min(1, down * 1.05) * Math.PI) +
        0.004 * (1 - down) -
        0.0013 * Math.exp(-(((((round * 6) / whole) % 1) - 0.5) ** 2) * 900),
      60,
    ),
    { colour: main },
  );
  const wide = 1.04;
  // The peak: longest in the middle, bent down at both its sides.
  const peak = (under: number): BufferGeometry =>
    sheet(7, 26, (t, across) => {
      const round = (across * 2 - 1) * wide;
      const out = under > 0 ? 1 - t : t;
      const long =
        0.074 * Math.sqrt(Math.max(0, 1 - (round / (wide * 1.01)) ** 2));
      return form
        .level(edge(round), round, 0.005)
        .add(
          v(
            Math.sin(round) * 0.012 * out,
            -0.006 * out -
              0.02 * (round / wide) ** 2 * (0.35 + 0.65 * out) -
              under,
            long * out,
          ),
        );
    });
  put(peak(0), { colour: dark });
  put(peak(0.0032), { colour: dark });
  const top = form.at(0, 0, 0.012);
  put(
    ball(1),
    { colour: main },
    { at: top.toArray(), size: [0.007, 0.004, 0.007] },
  );
  const badge = form.level(eye.y + 0.072, 0, 0.0165);
  put(
    ball(1),
    { colour: gold, metal: 0.9 },
    {
      at: badge.toArray(),
      size: [0.014, 0.014, 0.0025],
      turn: [-0.42, 0, 0],
    },
  );
}

function hood(put: Put, form: HeadForm, colour: string): void {
  const { centre, eye } = form;
  const low = centre.y - 0.165;
  // Open round the face from the brow to the chin.
  const open = (t: number): number =>
    1.02 * smooth(0.3, 0.52, t) * (1 - 0.22 * smooth(0.75, 1, t));
  const lay = (t: number, across: number): Vector3 => {
    const from = open(t);
    const round = from + across * (whole - from * 2);
    const back = behind(round);
    const loose =
      0.018 + 0.022 * back + 0.004 * Math.sin(round * 5 + t * 9) * t;
    if (t < 0.42) {
      const front = form.downTo(eye.y + 0.052, round);
      const down = Math.PI / 2 + (front - Math.PI / 2) * (1 - back) ** 2;
      return form.at(down * (t / 0.42), round, loose);
    }
    const k = (t - 0.42) / 0.58;
    const start =
      centre.y + (1 - back) ** 2 * (eye.y + 0.052 - centre.y) * (1 - k) ** 2;
    return form.level(
      start + (low - start) * k,
      round,
      loose + 0.02 * back * k,
    );
  };
  put(sheet(22, 40, lay), { colour });
  const hem = through([
    ...[1, 0.9, 0.78, 0.66, 0.54, 0.44, 0.36, 0.31].map((t) => lay(t, 0)),
    ...[0.31, 0.36, 0.44, 0.54, 0.66, 0.78, 0.9, 1].map((t) => lay(t, 1)),
  ]);
  put(rope(hem, 0.006, 40, 7), { colour });
}

function toque(put: Put, form: HeadForm): void {
  const white = "#cfcac0";
  const foot = form.eye.y + 0.042;
  const at = (round: number, y: number, wide: number, out: number): Vector3 => {
    const p = form.level(foot, round, 0.005 + out);
    return v(p.x * wide, y, form.centre.z + (p.z - form.centre.z) * wide);
  };
  put(
    sheet(
      4,
      40,
      (t, across) => at(across * whole, foot + 0.05 - 0.05 * t, 1, 0),
      true,
    ),
    { colour: white },
  );
  // Gathered into the band, full above it, fallen in on top.
  put(
    sheet(
      18,
      112,
      (t, across) => {
        const round = across * whole;
        const up = 1 - t;
        const wide =
          t < 0.42
            ? Math.sin((t / 0.42) * Math.PI * 0.5) * 1.34
            : 1.34 - 0.33 * smooth(0.42, 1, t);
        const pleat =
          0.0032 * Math.cos(round * 14) * smooth(0.15, 0.6, t) * (0.4 + t);
        const lean = 0.012 * Math.sin(round * 2 + 1) * (1 - t);
        return at(
          round,
          foot + 0.047 + 0.075 * smooth(0, 0.75, up) + lean * smooth(0, 0.3, t),
          wide,
          pleat,
        );
      },
      true,
    ),
    { colour: white },
  );
}

export function pulledOn(
  put: Put,
  form: HeadForm,
  gear: string,
  dress: Dress,
): boolean {
  const { accent, main, second } = dress;
  const { eye } = form;
  const line: Round = (round) => eye.y + 0.041 - 0.03 * behind(round);
  switch (gear) {
    case "cap":
      cap(put, form, dress, "#d8a93f");
      return true;
    case "beanie":
    case "knit": {
      const wool = gear === "knit" ? second : accent;
      put(
        crownOf(
          form,
          line,
          (down, round) =>
            0.011 +
            0.016 * (1 - down) ** 1.5 +
            0.0013 * Math.cos(round * 24) * smooth(0.12, 0.4, down),
          96,
        ),
        { colour: wool },
      );
      put(
        bandOf(form, line, (round) => line(round) + 0.042, 0.017, 32, 128),
        { colour: wool },
      );
      if (gear === "beanie")
        put(
          ball(2),
          { colour: "#c9c4ba" },
          {
            at: form.at(0, 0, 0.04).toArray(),
            size: [0.024, 0.022, 0.024],
          },
        );
      return true;
    }
    case "bandana":
      put(
        crownOf(
          form,
          line,
          (down, round) =>
            0.0055 + 0.0012 * Math.sin(round * 9 + down * 6) * down,
        ),
        { colour: main },
      );
      tied(put, form, main, eye.y + 0.018);
      return true;
    case "headband":
      put(
        bandOf(
          form,
          (round) => eye.y + 0.036 - 0.02 * behind(round),
          (round) => eye.y + 0.068 - 0.02 * behind(round),
          0.0065,
        ),
        { colour: main },
      );
      tied(put, form, main, eye.y + 0.032);
      return true;
    case "chef":
      toque(put, form);
      return true;
    case "hood":
      hood(put, form, main);
      return true;
    default:
      return false;
  }
}
