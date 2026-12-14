import {
  BufferGeometry,
  type DataTexture,
  Float32BufferAttribute,
  Group,
  QuadraticBezierCurve3,
  Vector3,
} from "three";

import type { DragonLook } from "./look.ts";
import type { Materials } from "./materials.ts";
import {
  hex,
  mix,
  noise,
  paintByUv,
  type Rgb,
  shade,
  smooth,
} from "./paint.ts";
import { joint, meshOf, pointOn } from "./parts.ts";
import { ellipsoid, sculpted, taper, tint } from "./shapes.ts";
import { headSurface } from "./skin.ts";

// The tiger's bandana: a rolled band of sand-coloured cloth round the forehead, sitting low over the brow at the front and dipping at the
// back, twisted where it crosses the forehead and tied in a knot at the back with two short tails that swing as it moves.
export interface Bandana {
  readonly band: Group;
  // The tails' pivot, at the knot: swung by the motion's springs.
  readonly tails: Group;
}

const sand: Rgb = hex("#d6bb8a");
const fold: Rgb = hex("#9c7c4a");
const dots: Rgb = hex("#f2e2c4");

// The cloth: folds running round the roll on a slant, a little lighter on top of each fold, and a scatter of small pale dots.
function clothPicture(size: number): DataTexture {
  return paintByUv(size, size / 2, (u, v) => {
    // A few deep, soft creases where the roll twists, wandering a little, and the cloth's faint grain.
    const crease = Math.sin(
      v * Math.PI * 2 * 9 + u * 2.4 + noise(v * 12, u * 2, 5) * 3,
    );
    let colour = mix(sand, fold, smooth(0.55, 1, crease) * 0.7);
    colour = mix(colour, mix(sand, dots, 0.35), smooth(0.55, 1, -crease) * 0.6);
    colour = shade(colour, 0.96 + noise(u * 40, v * 160, 1) * 0.06);
    // A sparse scatter of tiny bright flecks, like the bandana's sparkle print.
    const fleck = noise(u * 90, v * 420, 9);
    colour = mix(colour, [1, 0.98, 0.92], smooth(0.9, 0.97, fleck) * 0.7);
    const edge = smooth(0.32, 0.5, Math.abs(Math.cos(u * Math.PI * 2)));
    return shade(colour, 1 - edge * 0.15);
  });
}

// A rolled band round a closed loop of points about the head's centre: at each point an oval section, `thick` out from the head and
// `half` tall along it (its up taken square to the way round and the way out), so it lies flat on the head however the loop tilts.
function rolledBand(
  points: readonly Vector3[],
  half: number,
  thick: number,
  around: number,
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const count = points.length;
  const tangent = new Vector3();
  const out = new Vector3();
  const up = new Vector3();
  const at = new Vector3();
  for (let i = 0; i <= count; i += 1) {
    const point = points[i % count] ?? new Vector3();
    const next = points[(i + 1) % count] ?? point;
    const last = points[(i - 1 + count) % count] ?? point;
    tangent.subVectors(next, last).normalize();
    out.copy(point).normalize();
    out.addScaledVector(tangent, -out.dot(tangent)).normalize();
    up.crossVectors(out, tangent).normalize();
    for (let j = 0; j <= around; j += 1) {
      const b = (j / around) * Math.PI * 2;
      at.copy(point)
        .addScaledVector(out, Math.cos(b) * thick)
        .addScaledVector(up, Math.sin(b) * half);
      positions.push(at.x, at.y, at.z);
      uvs.push(j / around, i / count);
    }
  }
  const ring = around + 1;
  for (let i = 0; i < count; i += 1)
    for (let j = 0; j < around; j += 1) {
      const a = i * ring + j;
      const b = a + ring;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return tint(geometry);
}

export function buildBandana(
  look: DragonLook,
  kit: Materials,
  head: Group,
  detail: number,
): Bandana {
  const surface = headSurface(look);
  const points: Vector3[] = [];
  const steps = 64;
  const latitude = (a: number): number => 0.34 + 0.1 * Math.cos(a);
  for (let i = 0; i < steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const up = latitude(a);
    points.push(
      pointOn(
        surface,
        Math.sin(a) * Math.cos(up),
        Math.sin(up),
        Math.cos(a) * Math.cos(up),
        0.008,
      ),
    );
  }
  const material = kit.cloth(clothPicture(detail >= 1 ? 512 : 256));
  const band = new Group();
  band.name = "bandana";
  const roll = rolledBand(points, 0.037, 0.015, detail >= 1 ? 14 : 8);
  // The knot at the front: a twisted lump with two short flaps of cloth standing up out of it.
  const front = pointOn(
    surface,
    0,
    Math.sin(latitude(0)),
    Math.cos(latitude(0)),
    0.024,
  );
  const knot = sculpted(ellipsoid(0.027, 0.024, 0.017), 18, 12)
    .rotateZ(0.35)
    .translate(front.x, front.y, front.z);
  // Each flap a soft lobe of cloth, standing up and out of the knot.
  const flap = (side: number): BufferGeometry =>
    sculpted(ellipsoid(0.032, 0.016, 0.009), 16, 10)
      .rotateZ(side * 0.75)
      .rotateX(-0.35)
      .translate(front.x + side * 0.026, front.y + 0.028, front.z - 0.006);
  const backUp = latitude(Math.PI);
  const back = pointOn(surface, 0, Math.sin(backUp), -Math.cos(backUp), 0.012);
  band.add(meshOf([roll, knot, flap(1), flap(-1)], material));
  head.add(band);
  const tails = joint("bandana-tails", back.x, back.y, back.z, head);
  const tail = (side: number, length: number): ReturnType<typeof taper> =>
    taper(
      new QuadraticBezierCurve3(
        new Vector3(side * 0.01, 0, 0),
        new Vector3(side * 0.03, -length * 0.25, -length * 0.55),
        new Vector3(side * 0.05, -length * 0.85, -length * 0.6),
      ),
      (t) => 0.019 * (1 - t * 0.35),
      8,
      8,
      0.28,
    );
  tails.add(meshOf([tail(1, 0.13), tail(-1, 0.11)], material));
  return { band, tails };
}
