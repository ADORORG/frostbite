import { Vector3 } from "three";

import { under } from "./canopy.ts";
import { braid } from "./strands.ts";

// How the ancestor tree grows: the line of every limb of it and how thick it is, where the figures sit along the boughs, and where the
// leaves are. The wood itself was modelled over these same lines (`art/tree/build.py`), so what sits on it sits right.
export interface Limb {
  readonly points: readonly Vector3[];
  // How thick it is at its foot, and what share of that is gone by its end.
  readonly thick: number;
  readonly thins: number;
}

export interface Grown {
  readonly limbs: readonly Limb[];
  readonly perches: readonly Vector3[];
  readonly tips: readonly Vector3[];
}

// What its chances are drawn from: the same tree every time.
export const treeSeed = 1_701;

// How far a root may show over the floor: nobody walking round the trunk may put a foot in one.
const rootsWithin = 0.8;

export function growTree(random: () => number): Grown {
  const limbs: Limb[] = [];
  const perches: Vector3[] = [];
  const tips: Vector3[] = [];
  const bough = (
    from: Vector3,
    toward: Vector3,
    length: number,
    thick: number,
    depth: number,
  ): void => {
    const points: Vector3[] = [from.clone()];
    let at = from.clone();
    let heading = toward.clone().normalize();
    for (let step = 0; step < 6; step += 1) {
      heading = heading
        .add(
          new Vector3(
            (random() - 0.5) * 0.25,
            0.06 - step * 0.035,
            (random() - 0.5) * 0.25,
          ),
        )
        .normalize();
      at = under(at.clone().addScaledVector(heading, length / 6));
      points.push(at);
    }
    limbs.push({ points, thick, thins: 0.62 });
    const middle = points[3];
    if (middle !== undefined) perches.push(middle.clone());
    if (depth === 0) {
      tips.push(at.clone());
      return;
    }
    for (let fork = 0; fork < 3; fork += 1) {
      const start = points[2 + fork * 2] ?? at;
      const out = new Vector3(
        heading.x + (random() - 0.5) * 1.1,
        0.35 + random() * 0.4,
        heading.z + (random() - 0.5) * 1.1,
      );
      bough(start, out, length * 0.55, thick * 0.46, depth - 1);
    }
  };
  // Two of the three strands of the trunk (the third moves: strands.ts).
  for (const strand of [0, 1])
    limbs.push({ points: braid(strand), thick: 0.29, thins: 0.3 });
  // The great boughs, arching out along the hall and under the vault.
  for (let at = 0; at < 6; at += 1) {
    const angle = (at / 6) * Math.PI * 2 + random() * 0.4;
    bough(
      new Vector3(0, 2.35, 0),
      new Vector3(Math.cos(angle) * 0.75, 0.62, Math.sin(angle) * 1.15),
      2.7 + random() * 0.6,
      0.2,
      1,
    );
  }
  // The roots stand out from its foot like the fins of a great old mahogany, and go down through the floor.
  for (let root = 0; root < 9; root += 1) {
    const angle = (root / 9) * Math.PI * 2 + random() * 0.3;
    const reach =
      rootsWithin /
      Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    const high = 0.55 + random() * 0.5;
    limbs.push({
      points: Array.from({ length: 6 }, (_, step) => {
        const t = step / 5;
        const out = 0.16 + (reach + 0.12) * t;
        return new Vector3(
          Math.cos(angle + t * 0.35) * out,
          high * (1 - t) ** 2.1 - 0.12 * t,
          Math.sin(angle + t * 0.35) * out,
        );
      }),
      thick: 0.15,
      thins: 0.45,
    });
  }
  return { limbs, perches, tips };
}
