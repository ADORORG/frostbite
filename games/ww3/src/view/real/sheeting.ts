import { BufferAttribute, BufferGeometry, Vector3 } from "three";

// The two ways hats and glasses are made: a sheet, laid out point by point over a grid, and a rope, thick or thin, along a path. Both keep
// their triangles facing out (across to the left, down the rows), and are smooth all over.

export type Laying = (down: number, across: number) => Vector3;

export function sheet(
  rows: number,
  cols: number,
  lay: Laying,
  // The last column is the first again.
  closed = false,
): BufferGeometry {
  const each = closed ? cols : cols + 1;
  const at = new Float32Array((rows + 1) * each * 3);
  for (let i = 0; i <= rows; i += 1)
    for (let j = 0; j < each; j += 1)
      lay(i / rows, j / cols).toArray(at, (i * each + j) * 3);
  const index: number[] = [];
  for (let i = 0; i < rows; i += 1)
    for (let j = 0; j < cols; j += 1) {
      const a = i * each + j;
      const d = i * each + ((j + 1) % each);
      index.push(a, a + each, d + each, a, d + each, d);
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(at, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

const reference = new Vector3(0.31, 0.94, 0.13).normalize();

export function rope(
  path: (t: number) => Vector3,
  thick: number | ((t: number, round: number) => number),
  rows = 16,
  sides = 7,
): BufferGeometry {
  const points = Array.from({ length: rows + 1 }, (_, i) => path(i / rows));
  const frames = points.map((point, i) => {
    const along = (points[Math.min(rows, i + 1)] ?? point)
      .clone()
      .sub(points[Math.max(0, i - 1)] ?? point)
      .normalize();
    const side = new Vector3().crossVectors(reference, along).normalize();
    return { side, up: new Vector3().crossVectors(along, side) };
  });
  const wide = typeof thick === "number" ? () => thick : thick;
  return sheet(
    rows,
    sides,
    (t, round) => {
      const i = Math.round(t * rows);
      const { side = reference, up = reference } = frames[i] ?? {};
      const angle = round * Math.PI * 2;
      const r = wide(t, angle);
      return (points[i] ?? new Vector3())
        .clone()
        .addScaledVector(side, Math.cos(angle) * r)
        .addScaledVector(up, Math.sin(angle) * r);
    },
    true,
  );
}

// A path through points, eased round their corners.
export function through(points: readonly Vector3[]): (t: number) => Vector3 {
  const last = points.length - 1;
  const at = (i: number): Vector3 =>
    points[Math.max(0, Math.min(last, i))] ?? new Vector3();
  return (t) => {
    const u = Math.min(last - 1e-6, Math.max(0, t * last));
    const i = Math.floor(u);
    const f = u - i;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return b
      .clone()
      .multiplyScalar(2)
      .addScaledVector(c.clone().sub(a), f)
      .addScaledVector(
        a
          .clone()
          .multiplyScalar(2)
          .addScaledVector(b, -5)
          .addScaledVector(c, 4)
          .sub(d),
        f * f,
      )
      .addScaledVector(
        b.clone().multiplyScalar(3).addScaledVector(c, -3).sub(a).add(d),
        f * f * f,
      )
      .multiplyScalar(0.5);
  };
}
