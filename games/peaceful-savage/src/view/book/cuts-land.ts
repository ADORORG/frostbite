import { strokesOf } from "../world/sigils.ts";
import { arc, type Cut, globe, line, star, stars } from "./burin.ts";

// Pictures of what lives, grows and is made down here. Each is about the middle of a square 560 across.
export const landCuts = {
  coil(pen) {
    // A snake asleep in three rounds, its scales cut one by one.
    const way = Array.from(
      { length: 260 },
      (_, k): [number, number, number] => {
        const t = k / 259;
        const a = t * Math.PI * 5.4 + 0.8;
        const r = 212 - t * 168;
        return [
          Math.cos(a) * r,
          Math.sin(a) * r * 0.72 + 14,
          30 * Math.sin(Math.min(1, t * 5) * 1.57) * (t > 0.93 ? 1.05 : 1),
        ];
      },
    );
    way.forEach(([x, y, half], k) => {
      const next = way[Math.min(259, k + 1)] ?? [x, y, half];
      const before = way[Math.max(0, k - 1)] ?? [x, y, half];
      const a = Math.atan2(next[1] - before[1], next[0] - before[0]);
      const [nx, ny] = [-Math.sin(a) * half * 0.62, Math.cos(a) * half * 0.62];
      if (k % 2 === 0)
        line(
          pen,
          [
            [x - nx, y - ny],
            [x + nx, y + ny],
          ],
          0.8,
        );
      if (k % 5 === 0) arc(pen, x, y, half * 0.28, 1.2, a + 1.2, a + 5);
    });
    for (const s of [-1, 1])
      line(
        pen,
        way.map(([x, y, half], k) => {
          const next = way[Math.min(259, k + 1)] ?? [x, y, half];
          const before = way[Math.max(0, k - 1)] ?? [x, y, half];
          const a = Math.atan2(next[1] - before[1], next[0] - before[0]);
          return [
            x - Math.sin(a) * half * 0.62 * s,
            y + Math.cos(a) * half * 0.62 * s,
          ] as const;
        }),
        2.4,
      );
    globe(pen, way[259]?.[0] ?? 0, way[259]?.[1] ?? 0, 25);
  },
  hands(pen) {
    // The six keys, each in its own ring.
    (["cup", "comb", "knot", "knock", "split", "letgo"] as const).forEach(
      (key, k) => {
        const [cx, cy] = [((k % 3) - 1) * 172, (k < 3 ? -1 : 1) * 96];
        for (const r of [78, 73]) arc(pen, cx, cy, r, r === 78 ? 2.4 : 1);
        for (let n = 0; n < 36; n += 1) {
          const a = (n / 36) * Math.PI * 2;
          line(
            pen,
            [
              [cx + Math.cos(a) * 73, cy + Math.sin(a) * 73],
              [cx + Math.cos(a) * 68, cy + Math.sin(a) * 68],
            ],
            0.9,
          );
        }
        const low = key === "comb" ? 0.5 : key === "letgo" ? 0.8 : 0;
        for (const stroke of strokesOf(key))
          for (const wide of [3.4, 1])
            line(
              pen,
              stroke.map(
                (p) =>
                  [
                    cx + p.x * 44 + (wide === 1 ? 4 : 0),
                    cy - (p.y - low) * 44,
                  ] as const,
              ),
              wide,
            );
      },
    );
  },
  signal(pen) {
    // Morgan's signal, on its post: arms out, bell above, crank below.
    for (const x of [-9, -3, 3, 9])
      line(
        pen,
        [
          [x, 210],
          [x, -130],
        ],
        x % 9 === 0 ? 2.6 : 0.9,
      );
    for (const [y, r] of [
      [212, 74],
      [200, 50],
      [190, 26],
    ] as const)
      line(
        pen,
        [
          [-r, y],
          [r, y],
          [r - 8, y - 9],
          [-r + 8, y - 9],
          [-r, y],
        ],
        2,
      );
    for (const s of [-1, 1]) {
      line(
        pen,
        [
          [s * 14, -96],
          [s * 170, -96],
          [s * 170, -34],
          [s * 14, -34],
          [s * 14, -96],
        ],
        2.8,
      );
      line(
        pen,
        [
          [s * 26, -86],
          [s * 158, -86],
          [s * 158, -44],
          [s * 26, -44],
          [s * 26, -86],
        ],
        1.2,
      );
      for (let k = 0; k < 22; k += 1)
        line(
          pen,
          [
            [s * (30 + k * 6), -48],
            [s * (36 + k * 6), -82],
          ],
          0.7,
        );
      line(
        pen,
        [
          [s * 16, 60],
          [s * 54, 60],
          [s * 54, 92],
        ],
        3,
      );
    }
    for (const r of [44, 38, 20])
      arc(pen, 0, -166, r, r === 44 ? 2.6 : 1.2, Math.PI, Math.PI * 2);
    line(
      pen,
      [
        [-50, -164],
        [50, -164],
      ],
      3,
    );
    for (let k = 0; k < 26; k += 1) {
      const a = Math.PI + (k / 25) * Math.PI;
      line(
        pen,
        [
          [Math.cos(a) * 54, -166 + Math.sin(a) * 54],
          [
            Math.cos(a) * (k % 2 === 0 ? 82 : 68),
            -166 + Math.sin(a) * (k % 2 === 0 ? 82 : 68),
          ],
        ],
        1.2,
      );
    }
  },
  tower(pen, random) {
    for (let k = 0; k < 6; k += 1) {
      const [w, y] = [104 - k * 15, 200 - k * 66];
      line(
        pen,
        [
          [-w, y],
          [w, y],
          [w * 0.86, y - 33],
          [w, y - 60],
          [-w, y - 60],
          [-w * 0.86, y - 33],
          [-w, y],
        ],
        2.6,
      );
      for (let n = -3; n <= 3; n += 1)
        line(
          pen,
          [
            [(n / 3.4) * w, y],
            [(n / 3.4) * w * 0.8, y - 33],
            [(n / 3.4) * w, y - 60],
          ],
          1,
        );
      for (let n = 0; n < 12; n += 1)
        line(
          pen,
          [
            [w * 0.45 + n * w * 0.045, y - 4],
            [w * 0.4 + n * w * 0.045, y - 30],
          ],
          0.7,
        );
    }
    star(pen, 0, -232, 34);
    for (let k = 0; k < 3; k += 1)
      line(
        pen,
        Array.from({ length: 90 }, (_, n) => {
          const t = n / 89;
          const a = t * 9 + k * 2.1;
          return [
            Math.cos(a) * (170 - t * 110),
            190 - t * 400 + Math.sin(a) * 16,
          ] as const;
        }),
        1.1,
      );
    stars(pen, random, 12);
  },
  tree(pen, random) {
    // Grown a branch at a time.
    const grow = (
      x: number,
      y: number,
      a: number,
      long: number,
      wide: number,
    ): void => {
      if (long < 9) {
        for (let k = 0; k < 3; k += 1)
          arc(
            pen,
            x + (random() - 0.5) * 15,
            y + (random() - 0.5) * 15,
            3.4,
            1.1,
          );
        return;
      }
      const [tx, ty] = [x + Math.cos(a) * long, y + Math.sin(a) * long];
      line(
        pen,
        [
          [x, y],
          [(x + tx) / 2 + (random() - 0.5) * long * 0.22, (y + ty) / 2],
          [tx, ty],
        ],
        wide,
      );
      const forks = random() > 0.55 ? 3 : 2;
      for (let k = 0; k < forks; k += 1)
        grow(
          tx,
          ty,
          a + (k / (forks - 1) - 0.5) * 1.35 + (random() - 0.5) * 0.3,
          long * (0.68 + random() * 0.12),
          Math.max(0.9, wide * 0.66),
        );
    };
    grow(0, 170, -Math.PI / 2, 92, 15);
    for (let k = 0; k < 11; k += 1) {
      const s = (k / 10 - 0.5) * 2;
      line(
        pen,
        Array.from(
          { length: 14 },
          (_, n) =>
            [
              s * n * 15,
              166 + n * (5.2 - Math.abs(s) * 2.6) + Math.sin(n * 0.8 + k) * 3,
            ] as const,
        ),
        2.2 - Math.abs(s),
      );
    }
  },
} satisfies Readonly<Record<string, Cut>>;
