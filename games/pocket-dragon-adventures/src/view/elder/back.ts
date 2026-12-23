import { type Bone, type Object3D, Quaternion, Vector3, Matrix4 } from "three";

// The way up the ancient dragon: over the root of its tail, up its spine, up the back of its neck and between its horns, each place on the way
// kept by the bone under it, so whoever is climbing goes with it as it breathes and turns to look.
export interface Back {
  // Where that is `t` of the way (0 the floor behind it, 1 its brow), and how something climbing there is turned: its paws to the hide, its
  // nose the way it is going.
  at(t: number, into: Vector3, turned: Quaternion): void;
}

const ways: readonly (readonly [string, number, number, number])[] = [
  ["root", -0.5, 0.05, -4.15],
  ["tail1", -0.22, 1.12, -3.35],
  ["root", -0.05, 2.3, -2.35],
  ["root", 0, 3.2, -1.72],
  ["spine", 0, 4.32, -1.02],
  ["chest", 0, 5.08, -0.42],
  ["neck2", 0, 5.86, -0.02],
  ["neck3", 0, 6.6, 0.42],
  ["neck4", 0, 7.12, 0.9],
  ["head", 0, 7.24, 1.62],
  ["head", 0, 7.23, 2.12],
];

export function createBack(
  group: Object3D,
  bones: ReadonlyMap<string, Bone>,
  joints: ReadonlyMap<string, Vector3>,
): Back {
  const held = ways.map(([name, x, y, z]) => ({
    bone: bones.get(name),
    here: new Vector3(x, y, z).sub(joints.get(name) ?? new Vector3()),
  }));
  const points = held.map(() => new Vector3());
  const on = (t: number, into: Vector3): Vector3 => {
    const along = Math.max(0, Math.min(0.9999, t)) * (points.length - 1);
    const k = Math.floor(along);
    const f = along - k;
    const a = points[Math.max(0, k - 1)];
    const b = points[k];
    const c = points[k + 1];
    const d = points[Math.min(points.length - 1, k + 2)];
    if (
      a === undefined ||
      b === undefined ||
      c === undefined ||
      d === undefined
    )
      return into;
    const spline = (p: number, q: number, r: number, s: number): number =>
      0.5 *
      (2 * q +
        (r - p) * f +
        (2 * p - 5 * q + 4 * r - s) * f * f +
        (3 * q - p - 3 * r + s) * f ** 3);
    return into.set(
      spline(a.x, b.x, c.x, d.x),
      spline(a.y, b.y, c.y, d.y),
      spline(a.z, b.z, c.z, d.z),
    );
  };
  const next = new Vector3();
  const nose = new Vector3();
  const across = new Vector3();
  const up = new Vector3();
  const basis = new Matrix4();
  return {
    at(t, into, turned) {
      group.updateWorldMatrix(true, true);
      held.forEach(({ bone, here }, k) => {
        points[k]?.copy(here).applyMatrix4((bone ?? group).matrixWorld);
      });
      on(t - 0.03, next);
      on(t + 0.03, nose)
        .sub(next)
        .normalize();
      on(t, into);
      across.setFromMatrixColumn(group.matrixWorld, 0).normalize();
      up.crossVectors(nose, across).normalize();
      across.crossVectors(up, nose);
      turned.setFromRotationMatrix(basis.makeBasis(across, up, nose));
    },
  };
}
