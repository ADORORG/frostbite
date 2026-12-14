import {
  type BufferGeometry,
  type DataTexture,
  LineCurve3,
  QuadraticBezierCurve3,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { DragonLook } from "./look.ts";
import {
  linear,
  mix,
  noise,
  paintByDirection,
  paintByUv,
  type Rgb,
  shade,
  smooth,
} from "./paint.ts";
import { clump, ellipsoid, placed, sculpted, taper, tint } from "./shapes.ts";

// Arms and legs, each made of the pieces that ride one joint (all hanging down -y from it in the standing pose): the upper arm, the forearm
// and the paw with four fingers and pale claws; the haunch, the shin and the foot with three toes. Stripes ring every limb.
export interface ArmPieces {
  readonly upper: BufferGeometry;
  readonly fore: BufferGeometry;
  // The paw's fur and its claws, which take different materials.
  readonly paw: BufferGeometry;
  readonly claws: BufferGeometry;
}

export interface LegPieces {
  readonly thigh: BufferGeometry;
  readonly shin: BufferGeometry;
  readonly foot: BufferGeometry;
  readonly claws: BufferGeometry;
}

// Where each joint sits below the one above it, in metres, standing.
export interface LimbSizes {
  readonly upperArm: number;
  readonly foreArm: number;
  readonly thigh: number;
  readonly shin: number;
  readonly thick: number;
}

export const limbSizes = (look: DragonLook): LimbSizes =>
  look.kind === "tiger"
    ? { foreArm: 0.09, shin: 0.07, thick: 1.05, thigh: 0.08, upperArm: 0.095 }
    : { foreArm: 0.06, shin: 0.055, thick: 1.12, thigh: 0.07, upperArm: 0.065 };

// The stripes round a limb: three wavy rings, thick in the middle and frayed at their ends.
export function limbPicture(look: DragonLook, size: number): DataTexture {
  return paintByUv(size, size, (u, v) => {
    const grain = noise(u * 24, v * 24, 7);
    let colour = shade(look.fur, 0.93 + grain * 0.12);
    let ink = 0;
    for (const at of [0.22, 0.5, 0.76]) {
      const wave = at + 0.035 * Math.sin(u * Math.PI * 4 + at * 9);
      const reach = 0.045 * (0.55 + 0.45 * Math.sin(u * Math.PI * 2 + at * 5));
      ink = Math.max(ink, 1 - smooth(reach * 0.7, reach, Math.abs(v - wave)));
    }
    colour = mix(colour, look.stripe, ink * 0.95);
    return colour;
  });
}

// The haunch's picture, by direction: curved stripes over its outer side.
export function haunchPicture(look: DragonLook, size: number): DataTexture {
  return paintByDirection(size, size / 2, (x, y, z) => {
    const grain = noise(x * 18, y * 18, z * 18);
    const colour: Rgb = shade(look.fur, 0.93 + grain * 0.12);
    const band = Math.sin(y * 9 + z * 3 + Math.abs(x) * 2);
    const outer = smooth(0.1, 0.6, Math.abs(x));
    return mix(colour, look.stripe, smooth(0.8, 0.9, band) * outer * 0.95);
  });
}

function digits(
  look: DragonLook,
  count: number,
  spread: number,
  from: (x: number) => Vector3,
  to: (x: number) => Vector3,
  thick: number,
): { readonly fur: BufferGeometry[]; readonly claws: BufferGeometry[] } {
  const fur: BufferGeometry[] = [];
  const claws: BufferGeometry[] = [];
  const furColour = linear(look.fur);
  const clawColour = linear(look.claw);
  for (let i = 0; i < count; i += 1) {
    const x = (i - (count - 1) / 2) * spread;
    const a = from(x);
    const b = to(x);
    fur.push(
      tint(
        taper(new LineCurve3(a, b), (t) => thick * (1 - 0.25 * t), 4, 8),
        furColour,
      ),
    );
    const out = b.clone().sub(a).normalize();
    const tip = b
      .clone()
      .addScaledVector(out, thick * 1.3)
      .add(new Vector3(0, -thick * 0.6, 0));
    claws.push(
      clump(
        b.clone().addScaledVector(out, -thick * 0.3),
        tip,
        new Vector3(0, -thick * 0.3, 0),
        thick * 0.62,
        clawColour,
        clawColour,
        4,
      ),
    );
  }
  return { claws, fur };
}

export function armPieces(look: DragonLook, detail: number): ArmPieces {
  const size = limbSizes(look);
  const k = size.thick;
  const radial = detail >= 1 ? 14 : 8;
  const upper = taper(
    new LineCurve3(
      new Vector3(0, 0.01, 0),
      new Vector3(0, -size.upperArm, 0.005),
    ),
    (t) => (0.047 - 0.004 * t) * k,
    6,
    radial,
  );
  const fore = taper(
    new LineCurve3(
      new Vector3(0, 0.012, 0),
      new Vector3(0, -size.foreArm, 0.008),
    ),
    (t) => (0.043 - 0.004 * t) * k,
    6,
    radial,
  );
  const palm = placed(
    sculpted(ellipsoid(0.045 * k, 0.036 * k, 0.047 * k), 20, 14),
    [0, -0.03, 0.006],
  );
  tint(palm, linear(look.fur));
  const hand = digits(
    look,
    4,
    0.018 * k,
    (x) => new Vector3(x, -0.04 * k, 0.018),
    (x) => new Vector3(x * 1.15, -0.066 * k, 0.038),
    0.0125 * k,
  );
  return {
    claws: mergeAll(hand.claws),
    fore,
    paw: mergeAll([palm, ...hand.fur]),
    upper,
  };
}

export function legPieces(look: DragonLook, detail: number): LegPieces {
  const size = limbSizes(look);
  const k = size.thick;
  const radial = detail >= 1 ? 14 : 8;
  const thigh = placed(
    sculpted(ellipsoid(0.074 * k, 0.088 * k, 0.086 * k), 24, 18),
    [0, -0.035, 0.012],
  );
  const shin = taper(
    new QuadraticBezierCurve3(
      new Vector3(0, 0.012, 0),
      new Vector3(0, -size.shin * 0.5, 0.006),
      new Vector3(0, -size.shin, -0.012),
    ),
    (t) => (0.046 - 0.006 * t) * k,
    6,
    radial,
  );
  const sole = placed(
    sculpted(ellipsoid(0.05 * k, 0.032 * k, 0.074 * k), 20, 14),
    [0, -0.034, 0.034],
  );
  tint(sole, linear(mix(look.fur, look.furDark, 0.15)));
  const toes = digits(
    look,
    3,
    0.027 * k,
    (x) => new Vector3(x, -0.04, 0.082 * k),
    (x) => new Vector3(x * 1.12, -0.05, 0.106 * k),
    0.016 * k,
  );
  return {
    claws: mergeAll(toes.claws),
    foot: mergeAll([sole, ...toes.fur]),
    shin,
    thigh,
  };
}

function mergeAll(pieces: readonly BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries([...pieces], false);
  if (merged === null) throw new Error("A limb could not be put together.");
  return merged;
}
