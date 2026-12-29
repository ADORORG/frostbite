import type { Vector3 } from "three";

import type { Put } from "../body/kit.ts";
import { type Dress, shade } from "../body/palette.ts";
import { smooth, v, whole } from "./hat-parts.ts";
import type { HeadForm } from "./headform.ts";
import { rope, sheet, through } from "./sheeting.ts";

// Glasses that rest on the nose and the ears of whoever wears them: spectacles, shades, goggles on a strap, and a visor of one curved glass.

// Bent back a little toward the ears.
const bent = (form: HeadForm, x: number, y: number, over: number): Vector3 =>
  v(x, y, form.brow + over - 2.6 * Math.max(0, Math.abs(x) - 0.012) ** 2);

function arms(
  put: Put,
  form: HeadForm,
  from: (side: number) => Vector3,
  thick: number,
  colour: string,
): void {
  const { ear } = form;
  for (const side of [1, -1])
    put(
      rope(
        through([
          from(side),
          v(side * (ear.x + 0.001), from(side).y + 0.001, ear.z + 0.045),
          v(side * (ear.x + 0.001), ear.y + 0.003, ear.z + 0.004),
          v(side * (ear.x - 0.006), ear.y - 0.03, ear.z - 0.022),
        ]),
        thick,
        18,
        6,
      ),
      { colour, metal: 0.4 },
    );
}

interface Lens {
  readonly glass: string | null;
  readonly high: number;
  readonly rim: string;
  readonly square: number;
  readonly thick: number;
  readonly wide: number;
}

function pair(put: Put, form: HeadForm, lens: Lens): void {
  const { eye } = form;
  const middle = Math.max(eye.x * 1.02, lens.wide + 0.0055);
  const edge = (side: number, angle: number, much = 1): Vector3 => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const power = 2 / lens.square;
    return bent(
      form,
      side * middle + Math.sign(c) * Math.abs(c) ** power * lens.wide * much,
      eye.y -
        0.001 +
        Math.sign(s) * Math.abs(s) ** power * lens.high * much +
        0.0015 * (side * c) * much,
      0.005 + 0.003 * (1 - much),
    );
  };
  for (const side of [1, -1]) {
    put(
      rope((t) => edge(side, t * whole), lens.thick, 40, 6),
      { colour: lens.rim, metal: 0.5 },
    );
    if (lens.glass !== null)
      put(
        sheet(4, 32, (t, across) => edge(side, -across * whole, t), true),
        { colour: lens.glass, metal: 0.95 },
      );
  }
  const inner = middle - lens.wide;
  put(
    rope(
      (t) =>
        bent(
          form,
          (t * 2 - 1) * (inner + 0.001),
          eye.y + 0.005 + 0.004 * Math.sin(t * Math.PI),
          0.005 + 0.004 * Math.sin(t * Math.PI),
        ),
      lens.thick,
      10,
      6,
    ),
    { colour: lens.rim, metal: 0.5 },
  );
}

function strap(put: Put, form: HeadForm, colour: string): void {
  const { eye } = form;
  put(
    sheet(4, 40, (t, across) => {
      const round = 0.86 + across * (whole - 1.72);
      const full = Math.sin(t * Math.PI);
      return form.level(
        eye.y + 0.014 - 0.028 * t + 0.01 * Math.sin(across * Math.PI),
        round,
        0.003 + 0.003 * full,
      );
    }),
    { colour },
  );
}

function visor(put: Put, form: HeadForm, accent: string): void {
  const { brow, centre, ear, eye } = form;
  const back = ear.z + 0.03;
  const wide = Math.max(Math.abs(form.level(centre.y, 1.2).x), ear.x) + 0.006;
  // One glass, wrapped from temple to temple and cut out for the nose.
  const at = (across: number, y: number, out = 0): Vector3 => {
    const a = (across * 2 - 1) * 1.42;
    return v(
      Math.sin(a) * (wide + out),
      y,
      back + Math.max(0, Math.cos(a)) ** 0.72 * (brow + 0.015 + out - back),
    );
  };
  const foot = (across: number): number =>
    eye.y -
    0.022 +
    0.013 * Math.exp(-(((across - 0.5) / 0.055) ** 2)) +
    0.012 * smooth(0.28, 0.5, Math.abs(across - 0.5));
  put(
    sheet(6, 44, (t, across) => {
      const [top, low] = [eye.y + 0.024, foot(across)];
      return at(across, top + (low - top) * t, 0.003 * Math.sin(t * Math.PI));
    }),
    { colour: shade(accent, 0.22), metal: 0.95 },
  );
  put(
    rope((t) => at(t, eye.y + 0.025), 0.0022, 44, 6),
    { colour: "#24242a", metal: 0.6 },
  );
  put(
    rope((t) => at(t, foot(t)), 0.0015, 44, 6),
    { colour: accent, shine: 0.75 },
  );
  arms(
    put,
    form,
    (side) => at(side > 0 ? 1 : 0, eye.y + 0.008),
    0.0042,
    "#24242a",
  );
}

export function eyewear(
  put: Put,
  form: HeadForm,
  gear: string,
  { accent }: Dress,
): boolean {
  switch (gear) {
    case "glasses":
    case "shades": {
      const dark = gear === "shades";
      const lens: Lens = {
        glass: dark ? "#0b0b0e" : null,
        high: dark ? 0.0195 : 0.0185,
        rim: dark ? "#141318" : "#3a2a1e",
        square: dark ? 3 : 2.3,
        thick: dark ? 0.0024 : 0.0019,
        wide: dark ? 0.0265 : 0.0235,
      };
      pair(put, form, lens);
      const middle = Math.max(form.eye.x * 1.02, lens.wide + 0.0055);
      arms(
        put,
        form,
        (side) =>
          bent(form, side * (middle + lens.wide), form.eye.y + 0.004, 0.005),
        dark ? 0.0024 : 0.0017,
        lens.rim,
      );
      return true;
    }
    case "goggles":
      pair(put, form, {
        glass: "#2b6c86",
        high: 0.0255,
        rim: accent,
        square: 2.5,
        thick: 0.0058,
        wide: 0.0275,
      });
      strap(put, form, shade(accent, 0.5));
      return true;
    case "visor":
      visor(put, form, accent);
      return true;
    default:
      return false;
  }
}
