import { contribution, type Form } from "./field.ts";
import { threshold } from "./shape.ts";

// Melting the clay into a mesh: the field is sampled on a grid (each element adding itself only where it reaches), each cell the skin
// passes through gets one vertex where the skin crosses its edges, and each grid edge the skin crosses joins the four cells around it
// into a quad. This is the surface-nets method: smooth, closed, and one vertex a cell.
export interface Box {
  readonly max: readonly [number, number, number];
  readonly min: readonly [number, number, number];
}

export interface Grid {
  readonly h: number;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly origin: readonly [number, number, number];
  readonly values: Float32Array;
}

export interface Net {
  readonly positions: number[];
  readonly triangles: number[];
}

export function boxOf(forms: readonly Form[], clip?: Partial<Box>): Box {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const form of forms) {
    for (const axis of [0, 1, 2] as const) {
      min[axis] = Math.min(min[axis], form.min[axis]);
      max[axis] = Math.max(max[axis], form.max[axis]);
    }
  }
  for (const axis of [0, 1, 2] as const) {
    min[axis] = Math.max(min[axis], clip?.min?.[axis] ?? -Infinity);
    max[axis] = Math.min(max[axis], clip?.max?.[axis] ?? Infinity);
  }
  return { max, min };
}

export function sample(forms: readonly Form[], box: Box, h: number): Grid {
  const origin = box.min;
  const nx = Math.max(2, Math.ceil((box.max[0] - origin[0]) / h) + 1);
  const ny = Math.max(2, Math.ceil((box.max[1] - origin[1]) / h) + 1);
  const nz = Math.max(2, Math.ceil((box.max[2] - origin[2]) / h) + 1);
  const values = new Float32Array(nx * ny * nz).fill(-threshold);
  const index = (
    value: number,
    axis: 0 | 1 | 2,
    count: number,
    up: boolean,
  ): number =>
    Math.min(
      count - 1,
      Math.max(
        0,
        up
          ? Math.ceil((value - origin[axis]) / h)
          : Math.floor((value - origin[axis]) / h),
      ),
    );
  for (const form of forms) {
    const [i0, j0, k0] = [
      index(form.min[0], 0, nx, false),
      index(form.min[1], 1, ny, false),
      index(form.min[2], 2, nz, false),
    ];
    const [i1, j1, k1] = [
      index(form.max[0], 0, nx, true),
      index(form.max[1], 1, ny, true),
      index(form.max[2], 2, nz, true),
    ];
    for (let k = k0; k <= k1; k += 1) {
      const z = origin[2] + k * h;
      for (let j = j0; j <= j1; j += 1) {
        const y = origin[1] + j * h;
        const row = (k * ny + j) * nx;
        for (let i = i0; i <= i1; i += 1) {
          const add = contribution(form, origin[0] + i * h, y, z);
          if (add !== 0) values[row + i] = (values[row + i] ?? 0) + add;
        }
      }
    }
  }
  return { h, nx, ny, nz, origin, values };
}

const corners = [
  [0, 0, 0],
  [1, 0, 0],
  [0, 1, 0],
  [1, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [0, 1, 1],
  [1, 1, 1],
] as const;
const edges = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
] as const;

export function extract(grid: Grid): Net {
  const { h, nx, ny, nz, origin, values } = grid;
  const at = (i: number, j: number, k: number): number =>
    values[(k * ny + j) * nx + i] ?? -threshold;
  const cellOf = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cell = (i: number, j: number, k: number): number =>
    (k * (ny - 1) + j) * (nx - 1) + i;
  const positions: number[] = [];
  const v = new Float64Array(8);
  const corner = (n: number): number => v[n] ?? 0;
  for (let k = 0; k < nz - 1; k += 1)
    for (let j = 0; j < ny - 1; j += 1)
      for (let i = 0; i < nx - 1; i += 1) {
        let inside = 0;
        corners.forEach(([a, b, c], n) => {
          const got = at(i + a, j + b, k + c);
          v[n] = got;
          if (got > 0) inside += 1;
        });
        if (inside === 0 || inside === 8) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let count = 0;
        for (const [a, b] of edges) {
          const va = corner(a);
          const vb = corner(b);
          if (va > 0 === vb > 0) continue;
          const t = va / (va - vb);
          const ca = corners[a];
          const cb = corners[b];
          sx += ca[0] + (cb[0] - ca[0]) * t;
          sy += ca[1] + (cb[1] - ca[1]) * t;
          sz += ca[2] + (cb[2] - ca[2]) * t;
          count += 1;
        }
        cellOf[cell(i, j, k)] = positions.length / 3;
        positions.push(
          origin[0] + (i + sx / count) * h,
          origin[1] + (j + sy / count) * h,
          origin[2] + (k + sz / count) * h,
        );
      }
  const cellAt = (i: number, j: number, k: number): number =>
    cellOf[cell(i, j, k)] ?? -1;
  const triangles: number[] = [];
  const quad = (
    a: number,
    b: number,
    c: number,
    d: number,
    outward: boolean,
  ): void => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (outward) triangles.push(a, b, c, a, c, d);
    else triangles.push(a, c, b, a, d, c);
  };
  for (let k = 0; k < nz; k += 1)
    for (let j = 0; j < ny; j += 1)
      for (let i = 0; i < nx; i += 1) {
        const here = at(i, j, k) > 0;
        // An edge along x is shared by the cells round it in y and z; along y by those in z and x; along z by those in x and y.
        if (
          i < nx - 1 &&
          j > 0 &&
          k > 0 &&
          j < ny - 1 &&
          k < nz - 1 &&
          here !== at(i + 1, j, k) > 0
        )
          quad(
            cellAt(i, j - 1, k - 1),
            cellAt(i, j, k - 1),
            cellAt(i, j, k),
            cellAt(i, j - 1, k),
            here,
          );
        if (
          j < ny - 1 &&
          i > 0 &&
          k > 0 &&
          i < nx - 1 &&
          k < nz - 1 &&
          here !== at(i, j + 1, k) > 0
        )
          quad(
            cellAt(i - 1, j, k - 1),
            cellAt(i - 1, j, k),
            cellAt(i, j, k),
            cellAt(i, j, k - 1),
            here,
          );
        if (
          k < nz - 1 &&
          i > 0 &&
          j > 0 &&
          i < nx - 1 &&
          j < ny - 1 &&
          here !== at(i, j, k + 1) > 0
        )
          quad(
            cellAt(i - 1, j - 1, k),
            cellAt(i, j - 1, k),
            cellAt(i, j, k),
            cellAt(i - 1, j, k),
            here,
          );
      }
  return { positions, triangles };
}
