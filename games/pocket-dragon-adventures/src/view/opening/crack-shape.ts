import { BufferGeometry, Float32BufferAttribute } from "three";

// Where the pieces of the great boulder hit the screen, and the shape of the cracks they make.
export interface Hit {
  // When it hits and lets go (story time), where on the picture (across and up from the middle, in halves of its height), how big the
  // piece is there, and how its cracks are made.
  readonly story: number;
  readonly holds: number;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly spokes: number;
  readonly reach: number;
  readonly seed: number;
}
export const hits: readonly Hit[] = [
  {
    holds: 0.3,
    reach: 1.5,
    seed: 5,
    size: 0.36,
    spokes: 15,
    story: 11.24,
    x: 0.62,
    y: 0.34,
  },
  {
    holds: 0.12,
    reach: 0.62,
    seed: 23,
    size: 0.17,
    spokes: 9,
    story: 11.4,
    x: -0.78,
    y: -0.42,
  },
];

const chance = (seed: number, k: number): number => {
  const v = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// The cracks of one hit, flat, about the place it hit: spokes that wander outward, broken rings between them, crushed glass at the middle,
// and the slivers in between, each catching the light its own way. `along` is how far out a place is, `side` how far across a crack.
export function crackShape(hit: Hit): BufferGeometry {
  const at: number[] = [];
  const kind: number[] = [];
  const index: number[] = [];
  const line = (
    a: readonly [number, number],
    b: readonly [number, number],
    wide: number,
  ): void => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.max(1e-5, Math.hypot(dx, dy));
    const [nx, ny] = [(-dy / long) * wide, (dx / long) * wide];
    const from = at.length / 3;
    for (const [end, k] of [
      [a, 1],
      [b, 0.8],
    ] as const)
      for (const side of [-1, 1]) {
        at.push(end[0] + nx * side * k, end[1] + ny * side * k, 0);
        kind.push(Math.hypot(end[0], end[1]), side, 0);
      }
    index.push(from, from + 1, from + 2, from + 1, from + 3, from + 2);
  };
  const levels = [0.03, 0.09, 0.17, 0.28, 0.42, 0.62, 0.86, 1];
  const spokes = Array.from({ length: hit.spokes }, (_, k) => {
    const turn = ((k + 0.7 * chance(hit.seed, k)) / hit.spokes) * Math.PI * 2;
    const reach =
      hit.reach * (0.3 + 0.7 * Math.pow(chance(hit.seed, k + 40), 1.4));
    let bent = turn;
    return levels.map((level, j): readonly [number, number] => {
      bent += (chance(hit.seed, k * 9 + j + 80) - 0.5) * 0.13;
      const r = level * reach;
      return [Math.cos(bent) * r, Math.sin(bent) * r];
    });
  });
  spokes.forEach((spoke, k) => {
    const next = spokes[(k + 1) % spokes.length] ?? spoke;
    spoke.forEach((point, j) => {
      const to = spoke[j + 1];
      const across = next[j];
      if (to !== undefined) line(point, to, 0.0085 * (1.15 - j / 8));
      if (across === undefined) return;
      if (j < 4 && chance(hit.seed, k * 13 + j + 200) > 0.28 + j * 0.16) {
        const bow = 0.9 + 0.25 * chance(hit.seed, k * 23 + j + 500);
        const middle = [
          ((point[0] + across[0]) / 2) * bow,
          ((point[1] + across[1]) / 2) * bow,
        ] as const;
        line(point, middle, 0.0052);
        line(middle, across, 0.0052);
      }
      const far = next[j + 1];
      if (to === undefined || far === undefined || j > 3) return;
      // The sliver of glass between them.
      const from = at.length / 3;
      const tint = chance(hit.seed, k * 17 + j + 300);
      for (const p of [point, to, far, across]) {
        at.push(p[0], p[1], 0);
        kind.push(Math.hypot(p[0], p[1]), 0, 0.15 + tint);
      }
      index.push(from, from + 1, from + 2, from, from + 2, from + 3);
      // A side crack off some of the spokes.
      if (chance(hit.seed, k * 19 + j + 400) > 0.5)
        line(
          to,
          [
            to[0] + (far[0] - to[0]) * 0.55 + (to[0] - point[0]) * 0.5,
            to[1] + (far[1] - to[1]) * 0.55 + (to[1] - point[1]) * 0.5,
          ],
          0.0038,
        );
    });
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("kind", new Float32BufferAttribute(kind, 3));
  shape.setIndex(index);
  return shape;
}
