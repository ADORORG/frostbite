import { Vector3 } from "three";

import type { Growing, Skinned } from "./scalp.ts";
import type { Comb, Skull } from "./tresses.ts";

// Which way every lock is combed, how long it is and how it falls, for each way of wearing straight, wavy, locked or braided hair.

export interface Headed {
  readonly amount: number;
  readonly centre: readonly number[];
  readonly detail: number;
  readonly head: Vector3;
  readonly second: string;
  readonly seed: number;
  readonly skin: Skinned;
  readonly skull: Skull;
  readonly unit: number;
}

export const v = (x: number, y: number, z: number): Vector3 =>
  new Vector3(x, y, z);

// The way a lock lies along the skull toward somewhere.
export function along(root: Growing, toward: Vector3, stand: number): Vector3 {
  const way = toward.clone();
  way.addScaledVector(root.out, -way.dot(root.out)).normalize();
  return way.addScaledVector(root.out, stand);
}

type Style = (root: Growing, chance: number) => Comb | null;

export function styleOf(hair: string, { skull, unit }: Headed): Style | null {
  const { centre, half } = skull;
  const tie = centre.clone().add(v(0, half.y * 0.25, -half.z * 1.18));
  const top = centre.clone().add(v(0, half.y * 1.12, -half.z * 0.42));
  const side = (root: Growing): number => (root.at.x >= 0.004 ? 1 : -1);
  // From in front of the ears and up: what would fall over the face.
  const front = (root: Growing): boolean => root.at.z > centre.z + half.z * 0.2;
  // Drawn over the skull to a place, and what hangs from there.
  const gathered =
    (at: Vector3): Style =>
    (root) => ({
      cling: 0.8,
      fall: 0,
      lift: 0.003,
      long: root.at.distanceTo(at) * 1.12 + 0.012,
      to: at,
      toward: along(root, at.clone().sub(root.at), 0.02),
      wide: 0.011,
    });
  const loose =
    (long: number, wave: number): Style =>
    (root, chance) => ({
      cling: root.at.y > centre.y ? 0.3 : 0,
      fall: 3.6,
      lift: 0.01 + 0.018 * chance,
      long: long * (root.at.y < centre.y ? 0.8 : 1) * (0.9 + 0.2 * chance),
      toward: along(
        root,
        v(
          side(root) * (front(root) ? 0.9 : 0.4),
          0.1,
          front(root) ? -0.9 : -0.4,
        ),
        0.1,
      ),
      wave,
      waves: 1.6 + chance,
      wide: 0.016,
    });
  switch (hair) {
    case "short":
      return (root, chance) => {
        const high = Math.max(0, root.at.y - centre.y) / half.y;
        return {
          cling: 0.55,
          fall: 0.1,
          lift: 0.004 + 0.012 * high,
          long: 0.018 + 0.036 * high * (0.75 + 0.5 * chance),
          toward: along(
            root,
            v(0.7, 0.1, front(root) ? 0.35 : -0.5),
            0.35 + 0.4 * high,
          ),
          wide: 0.0085,
        };
      };
    case "slick":
      return (root, chance) => ({
        cling: 0.85,
        fall: 0.04,
        lift: 0.004 + 0.005 * chance,
        long:
          0.055 + (0.055 * Math.max(0, root.at.y - centre.y + 0.04)) / half.y,
        toward: along(root, v(side(root) * 0.12, 0.15, -1), 0.16),
        wide: 0.0095,
      });
    case "spiky":
    case "leafy":
      return (root, chance) => {
        const high = Math.max(0, root.at.y - centre.y) / half.y;
        // Locks go together in points: each root to the nearest of a loose net of them.
        const net = 0.03;
        const near = v(
          Math.round(root.at.x / net) * net,
          Math.round(root.at.y / net) * net,
          Math.round(root.at.z / net) * net,
        ).sub(centre);
        const tip = near
          .clone()
          .normalize()
          .multiply(half)
          .multiplyScalar(1.12 + 0.62 * high)
          .add(centre)
          .add(v(0, 0.02 * high, front(root) ? 0.012 : -0.012));
        return {
          fall: 0,
          long: root.at.distanceTo(tip) * (0.96 + 0.1 * chance) + 0.008,
          to: tip,
          toward: root.out,
          wide: hair === "leafy" ? 0.02 : 0.0095,
        };
      };
    case "mohawk":
      return (root, chance) =>
        Math.abs(root.at.x) > unit * 0.62 || root.at.y < centre.y
          ? null
          : {
              fall: 0,
              long: 0.085 + 0.045 * chance,
              toward: root.out
                .clone()
                .add(v(-root.at.x * 9, 0.75, -0.25))
                .normalize(),
              wide: 0.011,
            };
    case "bob":
      return (root, chance) => ({
        ...(loose(0.19, 0.002)(root, chance) ?? {
          fall: 0,
          long: 0,
          toward: root.out,
          wide: 0,
        }),
      });
    case "long":
    case "split":
      return (root, chance) => {
        const comb = loose(0.36, 0.009)(root, chance);
        return comb === null
          ? null
          : { ...comb, other: hair === "split" && root.at.x < 0 };
      };
    case "locs":
    case "braids":
      return (root, chance) => {
        const comb = loose(hair === "locs" ? 0.27 : 0.38, 0.004)(root, chance);
        return comb === null
          ? null
          : { ...comb, rope: hair === "locs" ? 0.0068 : 0.0056 };
      };
    case "ponytail":
      return gathered(tie);
    case "bun":
      return gathered(top);
    default:
      return null;
  }
}
