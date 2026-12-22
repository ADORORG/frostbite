import { Group, Mesh, Vector3 } from "three";

import type { Sign } from "../../script/riddles.ts";
import { lightOf, neonColours, tubeOf } from "./build.ts";

// The signs on the lamps and over the answer stones, each a few strokes of neon (one unit across, about its own middle).
type Stroke = readonly (readonly [number, number])[];
const arc = (
  x: number,
  y: number,
  r: number,
  from: number,
  to: number,
  many = 12,
): Stroke =>
  Array.from({ length: many + 1 }, (_, k) => {
    const a = from + ((to - from) * k) / many;
    return [x + r * Math.cos(a), y + r * Math.sin(a)] as const;
  });
const tau = Math.PI * 2;
const rays: readonly Stroke[] = Array.from({ length: 8 }, (_, k) => {
  const a = (k / 8) * tau;
  return [
    [0.32 * Math.cos(a), 0.32 * Math.sin(a)],
    [0.47 * Math.cos(a), 0.47 * Math.sin(a)],
  ];
});
const star: Stroke = Array.from({ length: 11 }, (_, k) => {
  const a = (k / 10) * tau + Math.PI / 2;
  const r = k % 2 === 0 ? 0.46 : 0.19;
  return [r * Math.cos(a), r * Math.sin(a)] as const;
});
const strokes: Readonly<Record<Sign, readonly Stroke[]>> = {
  book: [
    [
      [0, -0.28],
      [-0.2, -0.34],
      [-0.44, -0.28],
      [-0.44, 0.3],
      [-0.2, 0.24],
      [0, 0.3],
      [0, -0.28],
    ],
    [
      [0, -0.28],
      [0.2, -0.34],
      [0.44, -0.28],
      [0.44, 0.3],
      [0.2, 0.24],
      [0, 0.3],
    ],
    [
      [-0.34, 0.1],
      [-0.1, 0.1],
    ],
    [
      [0.1, 0.1],
      [0.34, 0.1],
    ],
    [
      [-0.34, -0.06],
      [-0.1, -0.06],
    ],
    [
      [0.1, -0.06],
      [0.34, -0.06],
    ],
  ],
  candle: [
    [
      [-0.13, -0.42],
      [-0.13, 0.08],
      [0.13, 0.08],
      [0.13, -0.42],
      [-0.13, -0.42],
    ],
    [
      [0, 0.08],
      [0, 0.16],
    ],
    [
      [0, 0.16],
      [-0.1, 0.27],
      [0, 0.48],
      [0.1, 0.27],
      [0, 0.16],
    ],
    [
      [-0.28, -0.42],
      [0.28, -0.42],
    ],
  ],
  cloud: [
    [
      ...arc(-0.24, -0.08, 0.17, 1.4, 4.7, 8),
      ...arc(0.26, -0.1, 0.15, -1.57, 1.4, 8),
      ...arc(0.02, 0.08, 0.24, 0.3, 2.9, 10),
      [-0.24, 0.09],
    ],
  ],
  egg: [
    Array.from({ length: 25 }, (_, k) => {
      const a = (k / 24) * tau;
      return [
        0.3 * Math.cos(a) * (1 - 0.18 * Math.sin(a)),
        0.42 * Math.sin(a),
      ] as const;
    }),
    [
      [-0.28, 0.02],
      [-0.14, 0.12],
      [-0.04, -0.02],
      [0.08, 0.12],
      [0.18, 0],
      [0.29, 0.08],
    ],
  ],
  fish: [
    [
      ...arc(-0.06, -0.2, 0.38, 0.55, 2.6, 10),
      ...arc(-0.06, 0.2, 0.38, 3.7, 5.75, 10),
      [0.28, 0],
    ],
    [
      [0.24, 0],
      [0.46, 0.2],
      [0.46, -0.2],
      [0.24, 0],
    ],
    arc(-0.24, 0.04, 0.025, 0, tau, 6),
  ],
  key: [
    arc(-0.24, 0, 0.17, 0, tau, 16),
    [
      [-0.07, 0],
      [0.44, 0],
      [0.44, -0.16],
    ],
    [
      [0.28, 0],
      [0.28, -0.13],
    ],
  ],
  mirror: [
    Array.from({ length: 21 }, (_, k) => {
      const a = (k / 20) * tau;
      return [0.24 * Math.cos(a), 0.14 + 0.32 * Math.sin(a)] as const;
    }),
    [
      [0, -0.18],
      [0, -0.46],
    ],
    [
      [-0.1, 0.14],
      [0.04, 0.32],
    ],
    [
      [-0.04, 0.04],
      [0.12, 0.24],
    ],
  ],
  moon: [
    [
      ...arc(0, 0, 0.42, 1.1, 5.2, 16),
      ...[...arc(0.17, 0.05, 0.34, 1.35, 4.75, 12)].reverse(),
    ],
  ],
  shadow: [
    // A dragon, and what follows it along the ground.
    [
      [-0.3, -0.02],
      [-0.3, 0.22],
      [-0.38, 0.42],
      [-0.18, 0.3],
      [-0.04, 0.42],
      [-0.06, 0.18],
      [0.12, 0.1],
      [0.12, -0.02],
      [-0.3, -0.02],
    ],
    [
      [-0.3, -0.08],
      [-0.08, -0.2],
      [-0.1, -0.36],
      [0.1, -0.26],
      [0.3, -0.36],
      [0.22, -0.18],
      [0.42, -0.14],
      [0.12, -0.08],
    ],
  ],
  star: [star],
  stone: [
    [
      [-0.42, -0.26],
      [-0.32, 0.12],
      [-0.06, 0.28],
      [0.26, 0.2],
      [0.44, -0.08],
      [0.36, -0.28],
      [-0.42, -0.26],
    ],
    [
      [-0.06, 0.28],
      [0.02, 0],
      [0.36, -0.28],
    ],
    [
      [0.02, 0],
      [-0.32, 0.12],
    ],
  ],
  sun: [arc(0, 0, 0.24, 0, tau, 18), ...rays],
  tree: [
    [
      [-0.05, -0.44],
      [-0.04, -0.1],
    ],
    [
      [0.07, -0.44],
      [0.05, -0.1],
    ],
    [
      ...arc(0, 0.2, 0.2, 0.4, 2.75, 8),
      ...arc(-0.22, 0.04, 0.17, 1.6, 4.6, 8),
      [0, -0.12],
      ...arc(0.22, 0.04, 0.17, -1.4, 1.55, 8),
    ],
  ],
};

export const signColours: Readonly<Partial<Record<Sign, string>>> = {
  cloud: "#c4d4ff",
  moon: "#cfe4ff",
  star: neonColours.gold,
  sun: "#ffa23a",
};

export function buildSign(
  sign: Sign,
  size: number,
  colour: string = signColours[sign] ?? neonColours.teal,
): Group {
  const group = new Group();
  const material = lightOf(colour);
  for (const stroke of strokes[sign]) {
    const points = stroke.map(([x, y]) => new Vector3(x, y, 0));
    const line = tubeOf(points, 0.026, material);
    group.add(line);
  }
  group.scale.setScalar(size);
  group.traverse((part) => {
    part.castShadow = part instanceof Mesh && false;
  });
  return group;
}
