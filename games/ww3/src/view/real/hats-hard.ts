import type { Vector3 } from "three";

import type { Put } from "../body/kit.ts";
import { type Dress, shade } from "../body/palette.ts";
import { ball, ring, tube } from "../shapes.ts";
import {
  aside,
  bandOf,
  behind,
  crownOf,
  type Round,
  smooth,
  v,
  whole,
} from "./hat-parts.ts";
import type { HeadForm } from "./headform.ts";
import { rope, sheet, through } from "./sheeting.ts";

// What is hard: helmets, a Viking's and a samurai's among them, a headset, and a unicorn's horn.

const gold = "#d8a93f";
const steel = "#8c9098";

// Along the middle of the head from the brow over to the nape.
const middle =
  (form: HeadForm, front: number, back: number, out: number) =>
  (t: number, across: number): Vector3 => {
    const [a, b] = [form.downTo(front, 0), form.downTo(back, Math.PI)];
    const down = -a + (a + b) * t;
    return form
      .at(Math.abs(down), down < 0 ? 0 : Math.PI, out)
      .add(v(across, 0, 0));
  };

function helmet(put: Put, form: HeadForm, { main, second }: Dress): void {
  const { eye } = form;
  // Down over the ears and the nape, up over the brow.
  const edge: Round = (round) =>
    eye.y + 0.046 - 0.1 * smooth(0.82, 1.12, aside(round));
  const out = (down: number): number =>
    0.021 + 0.006 * Math.sin(down * Math.PI);
  put(crownOf(form, edge, out, 72, 18), { colour: main, metal: 0.45 });
  put(
    sheet(26, 4, (t, across) =>
      middle(
        form,
        eye.y + 0.05,
        eye.y + 0.01,
        0.0275,
      )(t, (0.5 - across) * -0.034),
    ),
    { colour: second, metal: 0.2 },
  );
  // Its rolled edge.
  put(
    rope((t) => form.level(edge(t * whole), t * whole, 0.02), 0.0042, 72, 6),
    { colour: shade(main, 0.35) },
  );
}

function viking(put: Put, form: HeadForm): void {
  const { eye } = form;
  const edge: Round = (round) => eye.y + 0.044 - 0.03 * behind(round);
  put(
    crownOf(form, edge, (down) => 0.011 + 0.01 * (1 - down) ** 2, 48),
    { colour: steel, metal: 0.95 },
  );
  put(
    bandOf(form, edge, (round) => edge(round) + 0.024, 0.0155),
    { colour: gold, metal: 0.95 },
  );
  put(
    sheet(22, 4, (t, across) =>
      middle(
        form,
        eye.y + 0.06,
        eye.y + 0.03,
        0.0205,
      )(t, (0.5 - across) * -0.02),
    ),
    { colour: gold, metal: 0.95 },
  );
  for (const side of [1, -1]) {
    const from = form.level(eye.y + 0.075, side * 1.5, 0.006);
    const horn = through([
      from,
      from.clone().add(v(side * 0.05, 0.004, 0.006)),
      from.clone().add(v(side * 0.088, 0.045, 0.014)),
      from.clone().add(v(side * 0.082, 0.112, 0.01)),
    ]);
    put(
      rope(
        horn,
        (t, round) =>
          0.0215 * (1 - t) ** 0.7 * (1 + 0.025 * Math.sin(t * 60 + round)) +
          0.0008,
        26,
        12,
      ),
      { colour: "#b9a888" },
    );
    put(
      rope((t) => horn(t * 0.12), 0.0245, 4, 14),
      { colour: gold, metal: 0.95 },
    );
  }
}

function kabuto(put: Put, form: HeadForm, { accent, dark, main }: Dress): void {
  const { eye } = form;
  const edge: Round = (round) => eye.y + 0.05 - 0.032 * behind(round);
  // Ribbed plates riveted to a crown.
  put(
    crownOf(
      form,
      edge,
      (down, round) =>
        0.015 +
        0.011 * Math.sin(down * Math.PI) +
        0.0026 * Math.abs(Math.cos(round * 8)) ** 6 * smooth(0.12, 0.3, down),
      128,
    ),
    { colour: dark, metal: 0.8 },
  );
  put(
    ball(1),
    { colour: gold, metal: 1 },
    { at: form.at(0, 0, 0.016).toArray(), size: [0.014, 0.008, 0.014] },
  );
  // Its peak, and the neck guard: four laced rows, each out beyond the last.
  put(
    sheet(4, 24, (t, across) => {
      const round = (across * 2 - 1) * 1.1;
      const long = 0.034 * Math.sqrt(Math.max(0, 1 - (round / 1.12) ** 2));
      return form
        .level(edge(round), round, 0.013)
        .add(v(0, -0.011 * t, long * t));
    }),
    { colour: dark, metal: 0.8 },
  );
  for (let row = 0; row < 4; row += 1)
    put(
      sheet(3, 56, (t, across) => {
        const round = 1 + across * (whole - 2);
        const y = eye.y + 0.028 - row * 0.024 - 0.027 * t;
        return form.level(
          y - 0.008 * Math.sin(across * Math.PI),
          round,
          0.019 + row * 0.011 + 0.007 * t,
        );
      }),
      { colour: row % 2 === 0 ? main : accent, metal: 0.35 },
    );
  // The crest: a disc between two blades.
  const front = form.level(eye.y + 0.072, 0, 0.03);
  for (const side of [1, -1])
    put(
      rope(
        through([
          front.clone(),
          front.clone().add(v(side * 0.036, 0.014, 0.004)),
          front.clone().add(v(side * 0.072, 0.066, -0.002)),
          front.clone().add(v(side * 0.074, 0.13, -0.012)),
        ]),
        (t) => 0.0062 * (1 - t) ** 0.6 + 0.0006,
        20,
        6,
      ),
      { colour: gold, metal: 1 },
    );
  put(
    ball(1),
    { colour: gold, metal: 1 },
    { at: front.toArray(), size: [0.0165, 0.0165, 0.005] },
  );
}

function headset(put: Put, form: HeadForm, { accent, dark }: Dress): void {
  const { centre, ear } = form;
  const flat: [number, number, number] = [0, 0, Math.PI / 2];
  const cup = v(ear.x + 0.002, ear.y - 0.022, ear.z);
  put(
    rope(
      (t) => {
        const a = (t * 2 - 1) * 1.62;
        return form.at(Math.abs(a), (Math.sign(a) || 1) * 1.5, 0.011);
      },
      0.0055,
      32,
      8,
    ),
    { colour: dark, metal: 0.3 },
  );
  for (const side of [1, -1]) {
    const at = (out: number): [number, number, number] => [
      side * (cup.x + out),
      cup.y,
      cup.z,
    ];
    put(
      tube(),
      { colour: dark, metal: 0.35 },
      { at: at(0.017), size: [0.031, 0.016, 0.031], turn: flat },
    );
    put(
      ring(),
      { colour: "#1b1a1f" },
      { at: at(0.007), size: [0.027, 0.027, 0.03], turn: [0, Math.PI / 2, 0] },
    );
    put(
      ring(),
      { colour: accent, shine: 0.5 },
      { at: at(0.0255), size: [0.02, 0.02, 0.006], turn: [0, Math.PI / 2, 0] },
    );
  }
  const lips = v(0.026, centre.y - 0.077, form.brow + 0.014);
  put(
    rope(
      through([
        v(cup.x + 0.018, cup.y - 0.02, cup.z + 0.02),
        v(cup.x + 0.008, cup.y - 0.055, cup.z + 0.06),
        lips,
      ]),
      0.0017,
      18,
      6,
    ),
    { colour: dark, metal: 0.4 },
  );
  put(
    ball(1),
    { colour: "#1b1a1f" },
    { at: lips.toArray(), size: [0.0085, 0.0065, 0.0065] },
  );
}

export function hardHat(
  put: Put,
  form: HeadForm,
  gear: string,
  dress: Dress,
): boolean {
  switch (gear) {
    case "helmet":
      helmet(put, form, dress);
      return true;
    case "viking":
      viking(put, form);
      return true;
    case "samurai":
      kabuto(put, form, dress);
      return true;
    case "headset":
      headset(put, form, dress);
      return true;
    case "horn": {
      const root = form.at(0.86, 0, -0.006);
      const tip = root.clone().add(v(0, 0.115, 0.095));
      put(
        rope(
          (t) => root.clone().lerp(tip, t),
          (t, round) =>
            (0.0135 * (1 - t) + 0.0006) * (1 + 0.13 * Math.sin(round + t * 44)),
          48,
          12,
        ),
        { colour: "#d9c69a", metal: 0.6 },
      );
      return true;
    }
    default:
      return false;
  }
}
