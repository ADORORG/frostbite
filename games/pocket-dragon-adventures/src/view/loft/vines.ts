import { CatmullRomCurve3, Group, Mesh, Vector3 } from "three";

import { bakedLook } from "../world/baked.ts";
import { leafCells, leafLook, nature, swaying } from "../world/nature.ts";
import { leaf, Shape, stem } from "./stems.ts";

// The vines that fall in through the ceiling, thick enough for a dragon to climb: old woody stems wound round one another, knotted and
// furred with moss, thinner ones that stray off and come back, roots that hang in the air, tendrils, and leaves on their own stalks all
// the way down. They sway a little, more toward their ends, and `whip` (0 to 1) throws a wave down them.
export interface Vines extends Group {
  readonly whip: { value: number };
}

export const chance = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const between = (from: number, to: number, n: number): number =>
  from + (to - from) * chance(n);

// How it hangs and swings: more the further down it is.
const bend = `
  float down_ = max(0.0, -position.y);
  transformed.x += 0.010 * down_ * sin(leafTime * 0.9 + down_ * 0.35) + whip * 0.16 * sqrt(down_) * sin(down_ * 1.9 - leafTime * 8.5);
  transformed.z += 0.009 * down_ * cos(leafTime * 0.7 + down_ * 0.30) + whip * 0.10 * sqrt(down_) * cos(down_ * 1.6 - leafTime * 7.3);`;

// Hanging from y = 0 down to y = -`long`, spread over `wide` metres, `stems` of them; `rooted`, they come out of the ground that far off.
export function hangingVines(
  long: number,
  wide: number,
  stems: number,
  seed = 0,
  rooted = 0,
): Vines {
  const wood = new Shape();
  const green = new Shape();
  const bloom = new Shape();
  const at = new Vector3();
  const reach = new Vector3();
  const face = new Vector3();
  const thickest = Math.min(0.085, 0.03 + long * 0.0085);
  for (let s = 0; s < stems; s += 1) {
    const n = seed * 53 + s * 17;
    const old = s < Math.min(4, Math.ceil(stems / 2));
    const a = (s / Math.min(4, stems)) * Math.PI * 2 + chance(n);
    const length = long * (old ? 1 - 0.05 * s : between(0.5, 0.96, n + 1));
    const winds = (old ? 0.95 : 1.15) * length;
    // Old stems twine close together; young ones stray, sag away and are caught again.
    const points = Array.from({ length: 15 }, (_, k) => {
      const t = k / 14;
      const w = a + t * winds;
      const spread = wide * between(0.55, 1, n + 2) * (1 - t) ** 3;
      const close = old
        ? thickest * 1.25
        : 0.1 + wide * 0.42 * chance(n + k * 3) * Math.sin(Math.PI * t);
      const r = spread + close;
      return new Vector3(
        Math.cos(w) * r + 0.035 * (chance(n + k) - 0.5),
        -length * t,
        Math.sin(w) * r + 0.035 * (chance(n + k + 40) - 0.5),
      );
    });
    // Out of the ground some way off, and over the hole's edge.
    if (rooted > 0)
      points.unshift(
        ...[
          [1.05, -0.05],
          [0.84, 0.05],
          [0.62, 0.1],
          [0.42, 0.03],
        ].map(
          ([far = 0, y = 0], k) =>
            new Vector3(
              Math.cos(a + 0.12 * k) * rooted * far,
              y,
              Math.sin(a + 0.12 * k) * rooted * far,
            ),
        ),
      );
    const curve = new CatmullRomCurve3(points);
    const base = old ? thickest : thickest * between(0.24, 0.42, n + 3);
    stem(
      wood,
      curve,
      Math.round(length * (old ? 13 : 9)) + 4,
      old ? 9 : 5,
      (t) =>
        base *
        (1 - 0.35 * t) *
        (1 + 0.16 * Math.sin(t * length * 5.1 + n) ** 3) *
        (t > 0.985 ? 0.35 : 1),
      n % 7,
    );
    // Leaves on their stalks, facing out and hanging, smaller and paler toward the growing end.
    const count = Math.round(length * (old ? 8.5 : 7));
    for (let k = 0; k < count; k += 1) {
      const m = n * 31 + k * 7;
      const t = Math.min(0.99, (k + chance(m)) / count);
      curve.getPoint(t, at);
      const around = chance(m + 1) * Math.PI * 2;
      reach
        .set(Math.cos(around), between(-0.5, 0.5, m + 2), Math.sin(around))
        .normalize();
      const stalk = between(0.05, 0.16, m + 3);
      const size =
        between(0.13, 0.27, m + 4) * (1 - 0.35 * t) * Math.min(1, long * 0.45);
      const root = at.clone().addScaledVector(reach, base * 0.8);
      const tip = root.clone().addScaledVector(reach, stalk);
      tip.y -= stalk * 0.25;
      stem(
        wood,
        new CatmullRomCurve3([
          root,
          root
            .clone()
            .lerp(tip, 0.5)
            .setY(root.y + 0.01),
          tip,
        ]),
        2,
        3,
        () => 0.0045,
        1,
      );
      face.copy(reach).setY(between(0.5, 1.1, m + 5));
      leaf(
        green,
        leafCells.vine,
        tip.clone().addScaledVector(reach, -size * 0.08),
        reach.clone().setY(between(-1.5, -0.55, m + 6)),
        face,
        size,
        between(0.12, 0.5, m + 7),
      );
      if (chance(m + 8) > 0.955)
        leaf(
          bloom,
          leafCells.blossom,
          // Turned to be looked at.
          root
            .clone()
            .addScaledVector(reach, 0.07)
            .setY(root.y - size * 0.5),
          new Vector3(chance(m) - 0.5, 2, chance(m + 3) - 0.5),
          reach.clone().setY(0.4),
          size * 1.1,
          0.25,
        );
      // A tendril, wound tight.
      if (old && chance(m + 9) > 0.86)
        stem(
          wood,
          new CatmullRomCurve3(
            Array.from({ length: 13 }, (_, j) => {
              const c = j * 0.95;
              const r = 0.028 * (1 - j / 16);
              return root
                .clone()
                .addScaledVector(reach, 0.03 + j * 0.011)
                .add(
                  new Vector3(Math.cos(c) * r, Math.sin(c) * r - j * 0.006, 0),
                );
            }),
          ),
          26,
          3,
          (u) => 0.0042 * (1 - 0.6 * u),
          2,
        );
    }
    // Where it ends, it frays into roots.
    curve.getPoint(1, at);
    for (let k = 0; k < (old ? 5 : 2); k += 1) {
      const m = n * 7 + k * 5;
      const drop = between(0.16, 0.42, m) * Math.min(1, long * 0.3);
      const [dx, dz] = [between(-0.2, 0.2, m + 1), between(-0.2, 0.2, m + 2)];
      const root = new Vector3(at.x + dx * 0.15, at.y + 0.04, at.z + dz * 0.15);
      stem(
        wood,
        new CatmullRomCurve3([
          root,
          root.clone().add(new Vector3(dx * 0.7, -drop * 0.5, dz * 0.7)),
          root.clone().add(new Vector3(dx * 0.6, -drop, dz * 0.9)),
        ]),
        6,
        4,
        (t) => base * 0.3 * (1 - 0.85 * t) + 0.002,
        3,
      );
    }
  }
  const whip = { value: 0 };
  const group = new Group();
  for (const [shape, look] of [
    [wood, swaying(bakedLook(nature.vine, {}, true), { bend, whip })],
    [
      green,
      leafLook({
        bend,
        sway: 0.012,
        tint: `diffuseColor.rgb *= 0.75 + 0.6 * fract(sin(dot(floor(vOwn * 5.0), vec3(12.9, 78.2, 37.7))) * 4375.5);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.13, 0.05);`,
        whip,
      }),
    ],
    [
      bloom,
      leafLook({
        bend,
        sway: 0.012,
        tint: "totalEmissiveRadiance += diffuseColor.rgb * (0.12 + 0.06 * sin(leafTime * 2.0 + vOwn.y * 5.0));",
        whip,
      }),
    ],
  ] as const) {
    if (shape.index.length === 0) continue;
    const part = new Mesh(shape.made(), look);
    part.castShadow = true;
    part.receiveShadow = true;
    group.add(part);
  }
  return Object.assign(group, { whip });
}
