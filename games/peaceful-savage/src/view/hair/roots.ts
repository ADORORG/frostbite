import { Matrix4, Quaternion, Vector3 } from "three";

import { bytesOf, type PackedPerson, placeOf } from "../body/people.ts";

// Where hair grows on a head: roots measured on the person as they were modelled, each with the way its skin faces and how far inside the
// hairline it is; all about the joint of the head.
export interface Root {
  readonly at: Vector3;
  readonly deep: number;
  readonly out: Vector3;
}
export interface Scalp {
  // The middle of the skull.
  readonly centre: Vector3;
  readonly roots: readonly Root[];
  // Half the space between the eyes: heads are measured in it.
  readonly unit: number;
}

export function scalpOf(person: PackedPerson): Scalp {
  const { hair } = person;
  const at = new Uint16Array(bytesOf(hair.at));
  const to = new Int8Array(bytesOf(hair.to));
  const deep = new Uint8Array(bytesOf(hair.deep));
  const low = placeOf(hair.low);
  const three = (values: ArrayLike<number>, i: number): Vector3 =>
    new Vector3(values[i * 3], values[i * 3 + 1], values[i * 3 + 2]);
  return {
    centre: placeOf(hair.centre),
    roots: Array.from(deep, (n, i) => ({
      at: three(at, i)
        .multiplyScalar(hair.span / 65535)
        .add(low),
      deep: (n / 255) * 4,
      out: three(to, i).normalize(),
    })),
    unit: hair.unit,
  };
}

const up = new Vector3(0, 1, 0);

// Puts a lock at a place, growing `along`, drooping the way of `fall`, `size` times its own size.
export function growing(
  at: Vector3,
  along: Vector3,
  fall: Vector3,
  spin: number,
  size: number | Vector3,
): Matrix4 {
  const turn = new Quaternion().setFromUnitVectors(up, along);
  const ahead = new Vector3(0, 0, 1).applyQuaternion(turn);
  const want = fall.clone().addScaledVector(along, -fall.dot(along));
  const angle =
    want.lengthSq() < 1e-6
      ? 0
      : Math.atan2(ahead.clone().cross(want).dot(along), ahead.dot(want));
  turn.multiply(new Quaternion().setFromAxisAngle(up, angle + spin));
  return new Matrix4().compose(
    at,
    turn,
    typeof size === "number" ? new Vector3(size, size, size) : size,
  );
}
