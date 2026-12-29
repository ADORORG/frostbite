import { type BufferGeometry, type Vector3 } from "three";

import type { Put } from "../body/kit.ts";
import { type Dress, shade } from "../body/palette.ts";
import { ball } from "../shapes.ts";
import { aside, behind, type Round, smooth, v, whole } from "./hat-parts.ts";
import type { HeadForm } from "./headform.ts";
import { laurel } from "./laurel.ts";
import { rope, sheet } from "./sheeting.ts";

// Hats that stand up by themselves: a cowboy's, a tricorn, a wizard's and a gnome's; and what is worn to be bowed to: crowns, tiaras, laurels.

const gold = "#d8a93f";

// Out from the head's edge at a height, `wide` metres.
type Brim = (round: number, out: number) => Vector3;

const brimOf = (put: Put, colour: string, lay: Brim, trim: string): void => {
  put(
    sheet(8, 72, (t, across) => lay(across * whole, t), true),
    { colour },
  );
  put(
    rope((t) => lay(t * whole, 1), 0.0024, 72, 6),
    { colour: trim },
  );
};

const outward = (round: number, far: number, up: number): Vector3 =>
  v(Math.sin(round) * far, up, Math.cos(round) * far);

function cowboy(put: Put, form: HeadForm, dress: Dress): void {
  const felt = shade(dress.main, 0.6);
  const foot: Round = (round) => form.eye.y + 0.044 - 0.012 * behind(round);
  const edge = (round: number): Vector3 =>
    form.level(foot(round), round, 0.006);
  // Up the sides, a little in; over the top, creased down the middle and pinched at both sides of the front.
  const high = 0.118;
  put(
    sheet(
      22,
      60,
      (t, across) => {
        const round = across * whole;
        const base = edge(round);
        const { centre } = form;
        const over = Math.min(1, t / 0.45);
        const up = 1 - Math.max(0, (t - 0.45) / 0.55);
        const pinch =
          1 - 0.17 * Math.exp(-(((aside(round) - 0.62) / 0.3) ** 2)) * up;
        const wide = Math.sin((over * Math.PI) / 2) ** 0.75;
        const slim = (1 - 0.15 * up * up) * wide * pinch;
        const x = (base.x - centre.x) * slim;
        const z = (base.z - centre.z) * slim;
        const dent =
          0.034 * Math.exp(-((x / 0.026) ** 2)) * smooth(1, 0.55, over * 0.9);
        const round_ = 0.018 * (1 - Math.sqrt(1 - Math.min(1, wide) ** 4));
        return v(
          x,
          base.y + high * up - dent * up - round_ * up + 0.01 * (z / 0.1) * up,
          centre.z + z,
        );
      },
      true,
    ),
    { colour: felt },
  );
  put(
    sheet(
      4,
      48,
      (t, across) => {
        const round = across * whole;
        return edge(round).add(outward(round, 0.0025, 0.024 * (1 - t)));
      },
      true,
    ),
    { colour: dress.accent },
  );
  brimOf(
    put,
    felt,
    (round, out) => {
      const side = Math.abs(Math.sin(round));
      return edge(round).add(
        outward(
          round,
          (0.088 - 0.02 * side) * out,
          0.05 * side ** 2.4 * out ** 2 - 0.016 * (1 - side) * out,
        ),
      );
    },
    felt,
  );
}

function tricorn(put: Put, form: HeadForm, { dark }: Dress): void {
  const felt = shade(dark, 0.8);
  const foot: Round = (round) => form.eye.y + 0.043 - 0.014 * behind(round);
  const edge = (round: number): Vector3 =>
    form.level(foot(round), round, 0.006);
  put(
    sheet(
      12,
      44,
      (t, across) => {
        const round = across * whole;
        const down = form.downTo(foot(round), round);
        return form.at(down * t, round, 0.006 + 0.012 * Math.sin(t * Math.PI));
      },
      true,
    ),
    { colour: felt },
  );
  // Turned up on three sides, a point at the front and one behind each ear.
  brimOf(
    put,
    felt,
    (round, out) => {
      const corner = ((Math.cos(round * 3) + 1) / 2) ** 2;
      const lift = (1 - corner) * 1.42 + 0.12;
      const long = (0.066 + 0.034 * corner) * out;
      const bend = lift * smooth(0, 0.35, out);
      return edge(round).add(
        outward(
          round,
          0.006 * out + long * Math.cos(bend),
          long * Math.sin(bend),
        ),
      );
    },
    gold,
  );
}

// A tall cone, tipped back and a little crumpled.
function cone(
  form: HeadForm,
  high: number,
  foot: Round,
  slouch: number,
): (round: number, up: number, out?: number) => Vector3 {
  return (round, up, out = 0) => {
    const base = form.level(foot(round), round, 0.007);
    const { centre } = form;
    const crumple =
      1 +
      0.07 * Math.sin(up * 19) * up * (1 - up) * 2.4 +
      0.03 * Math.sin(round * 3 + up * 8) * up;
    const slim = (1 - up) ** 0.92 * crumple + out * 9;
    return v(
      (base.x - centre.x) * slim + 0.02 * Math.sin(up * 3) * up,
      base.y + high * up - slouch * 0.35 * up ** 3,
      centre.z + (base.z - centre.z) * slim - slouch * up ** 2,
    );
  };
}

function pointed(put: Put, form: HeadForm, gear: string, dress: Dress): void {
  const gnome = gear === "gnome";
  const colour = gnome ? "#a3281f" : dress.main;
  const foot: Round = (round) => form.eye.y + 0.043 - 0.02 * behind(round);
  const lay = cone(form, gnome ? 0.27 : 0.31, foot, gnome ? 0.07 : 0.11);
  put(
    sheet(26, 44, (t, across) => lay(across * whole, 1 - t), true),
    { colour },
  );
  if (gnome) return;
  put(
    sheet(
      3,
      44,
      (t, across) => lay(across * whole, 0.1 - 0.1 * t, 0.003),
      true,
    ),
    { colour: dress.accent },
  );
  brimOf(
    put,
    colour,
    (round, out) =>
      form
        .level(foot(round), round, 0.006)
        .add(
          outward(
            round,
            0.082 * out,
            -0.012 * out + 0.008 * Math.sin(round * 3 + 1) * out,
          ),
        ),
    colour,
  );
  // Stars sewn on.
  for (let star = 0; star < 9; star += 1) {
    const round = star * 2.4;
    const up = 0.16 + star * 0.075;
    put(
      ball(1),
      { colour: gold, metal: 0.8, shine: 0.25 },
      {
        at: lay(round, up, 0.001).toArray(),
        size: [0.007, 0.007, 0.0016],
        turn: [-0.3, round, 0],
      },
    );
  }
}

const jewels = ["#a8182c", "#1f6fb0", "#1c8a5a"];

function crown(put: Put, form: HeadForm, tall: boolean): void {
  // Gold round the head, up to a point over each jewel; the tiara only round the front.
  const reach = tall ? Math.PI : 1.45;
  const points = tall ? 8 : 7;
  const foot = form.eye.y + (tall ? 0.056 : 0.066);
  const topOf = (round: number): number => {
    const beat =
      Math.abs((((round / whole) * (tall ? 8 : 15) + 100.5) % 1) - 0.5) * 2;
    return tall
      ? 0.026 + 0.034 * (1 - beat) ** 1.5
      : 0.007 +
          (0.032 * Math.exp(-((round / 0.5) ** 2)) + 0.006) *
            (0.45 + 0.55 * (1 - beat));
  };
  const lay = (round: number, up: number, out: number): Vector3 =>
    form
      .level(foot - (tall ? 0 : 0.022 * behind(round) * 2), round, 0.009 + out)
      .add(outward(round, 0.16 * up, up));
  const wall = (inside: boolean): BufferGeometry =>
    sheet(
      6,
      tall ? 128 : 84,
      (t, across) => {
        const round = (across * 2 - 1) * reach;
        return lay(
          round,
          topOf(round) * (inside ? t : 1 - t),
          inside ? -0.002 : 0.0016 * Math.cos(t * Math.PI) ** 2,
        );
      },
      tall,
    );
  put(wall(false), { colour: gold, metal: 1 });
  put(wall(true), { colour: gold, metal: 1 });
  for (let point = 0; point < points; point += 1) {
    const round = tall ? (point / points) * whole : ((point - 3) / 15) * whole;
    const top = topOf(round);
    put(
      ball(1),
      { colour: gold, metal: 1 },
      {
        at: lay(round, top + 0.002, 0).toArray(),
        size: tall ? [0.0052, 0.0052, 0.0052] : [0.0026, 0.0026, 0.0026],
      },
    );
    put(
      ball(1),
      { colour: jewels[point % 3] ?? "#a8182c", metal: 0.75, shine: 0.12 },
      {
        at: lay(round, tall ? 0.014 : top * 0.45, 0.002).toArray(),
        size: tall ? [0.0065, 0.0075, 0.004] : [0.0036, 0.005, 0.0026],
        turn: [0, round, 0],
      },
    );
  }
}

export function standing(
  put: Put,
  form: HeadForm,
  gear: string,
  dress: Dress,
): boolean {
  switch (gear) {
    case "cowboy":
      cowboy(put, form, dress);
      return true;
    case "tricorn":
      tricorn(put, form, dress);
      return true;
    case "wizard":
    case "gnome":
      pointed(put, form, gear, dress);
      return true;
    case "crown":
    case "tiara":
      crown(put, form, gear === "crown");
      return true;
    case "laurel":
      laurel(put, form);
      return true;
    default:
      return false;
  }
}
