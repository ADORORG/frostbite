import { Vector3 } from "three";

import type { DragonLook } from "./look.ts";
import { mix, noise, type Rgb, shade, smooth } from "./paint.ts";
import { patch, type Surface } from "./shapes.ts";

// The head's shape and its markings, both written by direction from the head's centre (+z the face, +y the crown, x the sides), so the
// markings follow the sculpting wherever it bulges.
const unit = (x: number, y: number, z: number): Vector3 =>
  new Vector3(x, y, z).normalize();
const snout = unit(0, -0.34, 0.94);
const noseTip = unit(0, -0.17, 0.985);
const brow = unit(0, 0.36, 0.93);
const jowl = unit(0.84, -0.42, 0.36);
const underChin = unit(0, -0.86, 0.5);
const crownBack = unit(0, 0.55, -0.83);

// Where an eye looks out from: `side` is 1 for the dragon's left (+x) and -1 for its right.
export const eyeDirection = (look: DragonLook, side: number): Vector3 =>
  unit(
    side * Math.sin(look.eyeSpread),
    Math.sin(look.eyeRise),
    Math.cos(look.eyeSpread),
  );

export function headSurface(look: DragonLook): Surface {
  const r = look.head;
  const tiger = look.kind === "tiger";
  const [rx, ry, rz] = tiger
    ? [r, r * 0.88, r * 0.92]
    : [r * 1.04, r * 0.9, r * 0.9];
  const socket = eyeDirection(look, 1);
  const snoutReach = tiger ? 0.27 : 0.15;
  return (x, y, z, out) => {
    const ax = Math.abs(x);
    let m = 1;
    m += (tiger ? 0.1 : 0.09) * patch(ax, y, z, jowl, 0.95);
    m += (tiger ? 0.07 : 0.03) * patch(x, y, z, brow, 0.62);
    m += snoutReach * patch(x, y, z, snout, tiger ? 0.4 : 0.5);
    m += (tiger ? 0.09 : 0.06) * patch(x, y, z, noseTip, 0.24);
    m -= (tiger ? 0.07 : 0) * patch(x, y, z, underChin, 0.5);
    m -= 0.05 * patch(ax, y, z, socket, 0.33);
    m += 0.04 * patch(x, y, z, crownBack, 0.9);
    m -= (tiger ? 0.02 : 0.07) * smooth(0.72, 1, y);
    out.set(x * rx * m, y * ry * m, z * rz * m);
  };
}

// A brush stroke in (around, up) angles: from `from` to `to` along `around`, its middle at `up0` rising to `up1`, `width` thick at the
// root and tapering to a point; how much ink (0 to 1) a direction at (around, up) gets from it.
function stroke(
  around: number,
  up: number,
  from: number,
  to: number,
  up0: number,
  up1: number,
  width: number,
): number {
  const t = (around - from) / (to - from);
  if (t < 0 || t > 1) return 0;
  const middle = up0 + (up1 - up0) * t;
  const half = width * Math.pow(1 - t, 0.75) * smooth(0, 0.12, t) + 0.002;
  return 1 - smooth(half * 0.7, half, Math.abs(up - middle));
}

function tigerStripes(around: number, up: number): number {
  const cheeks = Math.max(
    stroke(around, up, 0.56, 1.3, -0.12, -0.3, 0.11),
    stroke(around, up, 0.52, 1.22, -0.32, -0.46, 0.1),
    stroke(around, up, 0.78, 1.38, 0.1, 0.02, 0.06),
  );
  const crown = Math.max(
    stroke(up, around, 0.78, 1.2, 0, 0, 0.07),
    stroke(up, around, 0.8, 1.15, 0.36, 0.5, 0.055),
  );
  const back = Math.max(
    stroke(-around, up, -3.2, -2.05, 0.35, 0.42, 0.08),
    stroke(-around, up, -3.2, -2.15, 0.02, 0.05, 0.075),
    stroke(-around, up, -3.2, -2.3, -0.32, -0.3, 0.07),
  );
  return Math.max(cheeks, crown, back);
}

function hatchlingStripes(around: number, up: number): number {
  return Math.max(
    stroke(around, up, 1.05, 1.55, 0.02, -0.04, 0.03),
    stroke(around, up, 1.0, 1.5, -0.12, -0.18, 0.03),
    stroke(around, up, 1.05, 1.45, -0.26, -0.3, 0.026),
    stroke(up, around, 0.88, 1.25, 0, 0, 0.04),
    stroke(-around, up, -3.2, -2.2, 0.3, 0.36, 0.06),
    stroke(-around, up, -3.2, -2.3, -0.05, -0.02, 0.055),
  );
}

// The ring of the lips: a thin dark line where the snout meets the jaw, curving down at the corners in a frown (or up in a smile).
function mouthLine(look: DragonLook, around: number, up: number): number {
  if (around > 0.42) return 0;
  const curve = look.frown > 0.1 ? 0.08 : 0.12;
  const line = -0.47 + curve * around * around;
  return (
    (1 - smooth(0.008, 0.016, Math.abs(up - line))) * smooth(0.36, 0.24, around)
  );
}

export function headColour(
  look: DragonLook,
): (x: number, y: number, z: number) => Rgb {
  const tiger = look.kind === "tiger";
  return (x, y, z) => {
    const ax = Math.abs(x);
    const around = Math.atan2(ax, z);
    const up = Math.asin(Math.max(-1, Math.min(1, y)));
    const grain = noise(x * 26, y * 26, z * 26);
    let colour = mix(
      look.fur,
      look.furDark,
      smooth(0.3, 1.25, up) * 0.65 + smooth(1.7, 3.1, around) * 0.3,
    );
    colour = shade(colour, 0.93 + grain * 0.12);
    colour = mix(colour, look.snout, patch(x, y, z, snout, 0.42) * 0.35);
    // The pale fur: the jowls and under the snout, with a soft, ragged edge like fur.
    const ragged = (noise(x * 40, y * 40, z * 40) - 0.5) * 0.12;
    const jowls =
      smooth(-0.12 + ragged, -0.36 + ragged, up) *
      smooth(tiger ? 0.62 : 0.2, tiger ? 0.95 : 0.7, around) *
      (1 - smooth(1.85, 2.35, around));
    const chin = smooth(-0.56, -0.7, up) * (1 - smooth(0.9, 1.4, around));
    const lower = tiger
      ? 0
      : smooth(-0.08 + ragged, -0.26 + ragged, up) *
        (1 - smooth(1.7, 2.2, around));
    const pale = Math.max(jowls * (tiger ? 1 : 0.85), chin, lower);
    colour = mix(colour, mix(look.pale, look.paleShade, grain * 0.5), pale);
    if (!tiger) {
      // The hatchling's leaf-shaped marks above its eyes.
      const lx = (around - 0.4) / 0.17;
      const ly = (up - 0.6 + (around - 0.4) * 0.4) / 0.065;
      colour = mix(colour, look.pale, 1 - smooth(0.85, 1, lx * lx + ly * ly));
    }
    const ink = tiger ? tigerStripes(around, up) : hatchlingStripes(around, up);
    colour = mix(colour, look.stripe, ink * 0.95);
    const nx = (around - 0.065) / 0.032;
    const ny = (up + 0.2) / 0.024;
    colour = mix(colour, look.nose, 1 - smooth(0.7, 1, nx * nx + ny * ny));
    return mix(colour, look.stripe, mouthLine(look, around, up) * 0.85);
  };
}

// An eyeball's picture, by direction from its centre (+z where it looks): the white, the iris with its fine spokes and darker rim, the
// pupil (a little taller than wide, a dragon's), and a painted glint up and to one side.
export function eyeColour(
  look: DragonLook,
): (x: number, y: number, z: number) => Rgb {
  const tiger = look.kind === "tiger";
  const irisSize = tiger ? 0.74 : 0.74;
  const pupilSize = tiger ? 0.24 : 0.34;
  const white: Rgb = [0.97, 0.95, 0.9];
  const black: Rgb = [0.05, 0.03, 0.02];
  return (x, y, z) => {
    const angle = Math.acos(Math.max(-1, Math.min(1, z)));
    if (angle > irisSize + 0.05)
      return mix(white, [0.86, 0.78, 0.72], smooth(1.2, 1.9, angle));
    const spoke = noise(Math.atan2(y, x) * 9, angle * 4, 0.5);
    let colour = mix(
      look.iris,
      look.irisRim,
      smooth(irisSize * 0.25, irisSize, angle),
    );
    colour = shade(colour, 0.85 + spoke * 0.3);
    colour = mix(
      colour,
      [0.25, 0.12, 0.03],
      smooth(irisSize - 0.08, irisSize, angle),
    );
    colour = mix(colour, white, smooth(irisSize, irisSize + 0.05, angle));
    const px = Math.asin(Math.max(-1, Math.min(1, x))) / (pupilSize * 0.82);
    const py = Math.asin(Math.max(-1, Math.min(1, y))) / pupilSize;
    colour = mix(colour, black, 1 - smooth(0.85, 1, px * px + py * py));
    const gx = (x + 0.2) / 0.09;
    const gy = (y - 0.24) / 0.09;
    const glint = 1 - smooth(0.6, 1, gx * gx + gy * gy);
    const small =
      1 - smooth(0.5, 1, ((x - 0.16) / 0.04) ** 2 + ((y + 0.12) / 0.04) ** 2);
    return mix(colour, [1, 1, 1], Math.max(glint, small * 0.8));
  };
}
