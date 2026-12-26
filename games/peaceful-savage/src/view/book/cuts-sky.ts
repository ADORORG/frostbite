import { arc, type Cut, globe, line, oval, star, stars } from "./burin.ts";

// Pictures of what is up there, and what it is all tied with. Each is about the middle of a square 560 across.
export const skyCuts = {
  atom(pen, random) {
    for (let k = 0; k < 3; k += 1) {
      const lean = (k * Math.PI) / 3 + 0.3;
      for (const off of [0, 5, 9])
        oval(pen, 190 + off, 66 + off, lean, off === 5 ? 2.6 : 1);
      globe(pen, Math.cos(lean) * 192, Math.sin(lean) * 192, 13);
    }
    globe(pen, 0, 0, 44);
    for (let k = 0; k < 40; k += 1) {
      const a = (k / 40) * Math.PI * 2;
      const from = 54 + (k % 2) * 5;
      const to = k % 4 === 0 ? 92 : 70;
      line(
        pen,
        [
          [Math.cos(a) * from, Math.sin(a) * from],
          [Math.cos(a) * to, Math.sin(a) * to],
        ],
        1.2,
      );
    }
    stars(pen, random, 16);
  },
  galaxy(pen, random) {
    for (let k = 0; k < 620; k += 1) {
      const arm = k % 2;
      const t = (k / 620) ** 0.8;
      const a = t * 7.4 + arm * Math.PI + (random() - 0.5) * 0.5;
      const r = 14 + t * 226;
      const [x, y] = [Math.cos(a) * r, Math.sin(a) * r * 0.62];
      line(
        pen,
        [
          [x, y],
          [x - Math.sin(a) * (5 + 9 * t), y + Math.cos(a) * (3 + 6 * t)],
        ],
        0.8 + random() * 1.4,
      );
    }
    globe(pen, 0, 0, 20);
    globe(pen, -170, -150, 24);
    oval(pen, 0, 0, 0, 1);
    globe(pen, 176, 160, 17);
    stars(pen, random, 22);
  },
  moon(pen, random) {
    globe(pen, 0, -20, 128);
    for (let k = 0; k < 15; k += 1) {
      const a = random() * 6.28;
      const r = random() * 96;
      const size = 6 + random() * 17;
      arc(pen, Math.cos(a) * r, -20 + Math.sin(a) * r, size, 1.3);
      arc(
        pen,
        Math.cos(a) * r + 1.5,
        -18.5 + Math.sin(a) * r,
        size * 0.82,
        0.9,
        0.2,
        2.6,
      );
    }
    for (let k = 0; k < 72; k += 1) {
      const a = (k / 72) * Math.PI * 2;
      const to = k % 6 === 0 ? 206 : k % 2 === 0 ? 170 : 154;
      line(
        pen,
        [
          [Math.cos(a) * 140, -20 + Math.sin(a) * 140],
          [Math.cos(a) * to, -20 + Math.sin(a) * to],
        ],
        1.1,
      );
    }
    for (let k = 0; k < 6; k += 1)
      line(
        pen,
        Array.from(
          { length: 41 },
          (_, n) =>
            [-230 + n * 11.5, 208 + k * 9 + Math.sin(n * 0.7 + k) * 5] as const,
        ),
        1.2,
      );
    stars(pen, random, 12);
  },
  thread(pen) {
    for (let k = 0; k < 7; k += 1)
      line(
        pen,
        Array.from({ length: 241 }, (_, n) => {
          const t = (n / 240) * Math.PI * 2;
          const r = 130 + 52 * Math.cos(t * 5 + k * 0.34);
          return [Math.cos(t * 2) * r, Math.sin(t * 2) * r * 0.86] as const;
        }),
        k % 3 === 0 ? 2.4 : 1,
      );
    line(
      pen,
      Array.from(
        { length: 60 },
        (_, n) =>
          [150 + n * 1.6, 120 + Math.sin(n * 0.16) * 24 + n * 1.4] as const,
      ),
      2.2,
    );
    for (const [x, y] of [
      [0, 0],
      [-212, -160],
      [212, -170],
    ] as const)
      star(pen, x, y, 22);
  },
} satisfies Readonly<Record<string, Cut>>;
