import {
  type BufferGeometry,
  CylinderGeometry,
  type DataTexture,
  Group,
  LineCurve3,
  QuadraticBezierCurve3,
  Vector3,
} from "three";

import type { DragonLook } from "./look.ts";
import type { Materials } from "./materials.ts";
import {
  hex,
  linear,
  mix,
  noise,
  paintByDirection,
  paintByUv,
  type Rgb,
  shade,
  smooth,
} from "./paint.ts";
import { meshOf, pointOn } from "./parts.ts";
import { patch, sculpted, type Surface, taper, tint } from "./shapes.ts";

// The body: on the tiger, a short-sleeved shirt in pale cream with a quiet woven pattern of four-point stars, open at the neck over pale
// chest fur, with a placket of buttons and a turned-down collar; on a hatchling, a round furry body with a pale belly and tiger stripes.
const cream: Rgb = hex("#ddc8a8");
const weave: Rgb = hex("#b39570");
const stitch: Rgb = hex("#a88f6c");

const unit = (x: number, y: number, z: number): Vector3 =>
  new Vector3(x, y, z).normalize();
const belly = unit(0, -0.35, 0.94);
const chest = unit(0, 0.35, 0.94);
const shoulder = unit(0.82, 0.5, 0);

export function torsoSurface(look: DragonLook): Surface {
  const tiger = look.kind === "tiger";
  const [rx, ry, rz] = tiger ? [0.185, 0.152, 0.16] : [0.15, 0.16, 0.14];
  return (x, y, z, out) => {
    const ax = Math.abs(x);
    let m = 1;
    m += (tiger ? 0.1 : 0.16) * patch(x, y, z, belly, 0.9);
    m += 0.04 * patch(x, y, z, chest, 0.6);
    m += (tiger ? 0.07 : -0.04) * patch(ax, y, z, shoulder, 0.7);
    m += (tiger ? 0.04 : 0.1) * smooth(-0.6, -0.95, y);
    m -= 0.12 * smooth(0.8, 1, y);
    out.set(x * rx * m, y * ry * m, z * rz * m);
  };
}

// The woven pattern: a lattice of small four-point stars, a shade darker than the cloth.
function starAt(a: number, b: number): number {
  const fa = (a % 1) - 0.5;
  const fb = (b % 1) - 0.5;
  const star = Math.abs(fa) * Math.abs(fb) * 40 + (fa * fa + fb * fb) * 6;
  return 1 - smooth(0.25, 0.45, star);
}

export function shirtColour(x: number, y: number, z: number): Rgb {
  const around = Math.atan2(x, z);
  const up = Math.asin(Math.max(-1, Math.min(1, y)));
  const opening = (up - 0.2) * 0.95;
  if (up > 0.2 && Math.abs(around) < opening) {
    const edge = smooth(opening - 0.12, opening, Math.abs(around));
    return mix(hex("#f6efe4"), hex("#e48a3e"), edge * 0.55);
  }
  let colour = mix(cream, weave, starAt(around * 4.2 + 0.5, up * 4.2) * 0.35);
  colour = shade(colour, 0.95 + noise(x * 9, y * 14, z * 9) * 0.09);
  const placket = Math.abs(Math.abs(around) - 0.075);
  colour = mix(colour, stitch, (1 - smooth(0.004, 0.012, placket)) * 0.7);
  colour = mix(colour, stitch, smooth(-1.05, -1.15, up) * 0.6);
  const fold = Math.sin(around * 9 + noise(x * 4, y * 4, z * 4) * 3);
  const side = smooth(0.9, 1.9, Math.abs(around));
  return shade(colour, (1 - smooth(0.5, 1, fold) * 0.12) * (1 - side * 0.12));
}

// The pattern of the sleeves, the same weave laid on a sleeve's flat map.
export function sleevePicture(size: number): DataTexture {
  return paintByUv(size, size / 2, (u, v) => {
    const colour = mix(cream, weave, starAt(u * 6 + 0.5, v * 3) * 0.35);
    return mix(
      shade(colour, 0.96 + noise(u * 20, v * 20, 3) * 0.08),
      stitch,
      smooth(0.9, 0.97, v) * 0.6,
    );
  });
}

function hatchlingColour(
  look: DragonLook,
): (x: number, y: number, z: number) => Rgb {
  return (x, y, z) => {
    const around = Math.abs(Math.atan2(x, z));
    const up = Math.asin(Math.max(-1, Math.min(1, y)));
    const grain = noise(x * 20, y * 20, z * 20);
    let colour = shade(
      mix(look.fur, look.furDark, smooth(1.4, 3, around) * 0.4),
      0.94 + grain * 0.1,
    );
    const pale = smooth(0.95, 0.65, around) * smooth(0.75, 0.45, up);
    colour = mix(colour, look.pale, pale);
    const band = Math.sin(up * 11 + around * 1.5);
    const stripe =
      smooth(0.82, 0.92, band) * smooth(0.9, 1.3, around) * (1 - pale);
    return mix(colour, look.stripe, stripe);
  };
}

export interface Torso {
  readonly body: Group;
  // A sleeve for each shoulder (tiger only), to hang from the shoulder joints.
  readonly sleeves: readonly BufferGeometry[];
  readonly sleeveMaterial: ReturnType<Materials["cloth"]> | null;
}

export function buildTorso(
  look: DragonLook,
  kit: Materials,
  detail: number,
): Torso {
  const body = new Group();
  body.name = "torso";
  const surface = torsoSurface(look);
  const [columns, rows, width] =
    detail >= 2 ? [56, 44, 512] : detail === 1 ? [44, 34, 512] : [28, 20, 256];
  const shape = sculpted(surface, columns, rows);
  if (look.kind !== "tiger") {
    body.add(
      meshOf(
        [shape],
        kit.painted(paintByDirection(width, width / 2, hatchlingColour(look))),
      ),
    );
    return { body, sleeveMaterial: null, sleeves: [] };
  }
  const shirt = kit.cloth(paintByDirection(width, width / 2, shirtColour));
  const collar: BufferGeometry[] = [];
  for (const side of [1, -1]) {
    const from = pointOn(surface, side * 0.42, 0.88, 0.2, 0.006);
    const to = pointOn(surface, side * 0.04, 0.24, 0.97, 0.008);
    const mid = pointOn(surface, side * 0.36, 0.62, 0.7, 0.016);
    const flap = taper(
      new QuadraticBezierCurve3(from, mid, to),
      (t) => 0.022 + 0.012 * Math.sin(t * Math.PI),
      10,
      8,
      0.25,
    );
    collar.push(flap);
  }
  const buttons: BufferGeometry[] = [];
  for (const up of [-0.02, -0.34, -0.66]) {
    const at = pointOn(surface, 0, Math.sin(up), Math.cos(up), 0.002);
    const button = tint(
      new CylinderGeometry(0.0095, 0.0095, 0.005, 14),
      linear(hex("#d8c8ae")),
    );
    button.rotateX(Math.PI / 2 - up);
    button.translate(at.x, at.y, at.z);
    buttons.push(button);
  }
  body.add(
    meshOf([shape], shirt),
    meshOf([...collar], kit.cloth(sleevePicture(128))),
    meshOf(buttons, kit.tinted),
  );
  const sleeve = (): BufferGeometry =>
    taper(
      new LineCurve3(new Vector3(0, 0.035, 0), new Vector3(0, -0.075, 0.004)),
      (t) => 0.06 + 0.006 * smooth(0.75, 1, t) - 0.004 * t,
      6,
      detail >= 1 ? 18 : 10,
      1,
    );
  return {
    body,
    sleeveMaterial: kit.cloth(sleevePicture(detail >= 1 ? 256 : 128)),
    sleeves: [sleeve(), sleeve()],
  };
}
