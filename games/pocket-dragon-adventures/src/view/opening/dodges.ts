import type { Move } from "./moves.ts";

// The dodges: for each of the first three shots, each dragon's moves in story time, timed against the hazards aimed at it (`hazards.ts`).
// Out of the way at the last moment, and only as far as it takes.
export const dodges: Readonly<Record<1 | 2 | 3, readonly (readonly Move[])[]>> =
  {
    1: [
      [
        {
          along: 0.75,
          aside: -1.2,
          at: 1.74,
          back: 0,
          hold: 0.42,
          kind: "tumble",
          out: 0.4,
          up: 0.5,
        },
      ],
      [
        {
          along: 0.15,
          aside: -1.25,
          at: 1.82,
          back: 0,
          hold: 0.42,
          kind: "tumble",
          out: 0.36,
          up: 0.62,
        },
      ],
      [
        {
          along: 0.8,
          aside: 0.85,
          at: 1.8,
          back: 0,
          hold: 0.42,
          kind: "tumble",
          out: 0.38,
          up: 0.55,
        },
      ],
      [
        {
          along: -0.5,
          aside: 1,
          at: 1.72,
          back: 0,
          hold: 0.42,
          kind: "tumble",
          out: 0.4,
          up: 0.5,
        },
      ],
    ],
    2: [
      [
        { at: 3.54, back: 0.3, hold: 0.1, kind: "leap", out: 0.3, up: 1.5 },
        {
          along: 1.05,
          at: 4.42,
          back: 0.45,
          hold: 0.12,
          kind: "dart",
          out: 0.28,
        },
        { at: 5.74, back: 0.25, hold: 0.24, kind: "slide", out: 0.2 },
      ],
      [
        { at: 3.62, back: 0.25, hold: 0.3, kind: "slide", out: 0.25 },
        {
          along: -0.3,
          aside: 0.25,
          at: 4.5,
          back: 0.4,
          hold: 0.1,
          kind: "jink",
          out: 0.25,
        },
        { at: 5.38, back: 0.28, hold: 0.1, kind: "leap", out: 0.28, up: 1.4 },
      ],
      [
        { at: 3.69, back: 0.33, hold: 0.1, kind: "leap", out: 0.33, up: 1.85 },
        { at: 5.06, back: 0.26, hold: 0.24, kind: "slide", out: 0.22 },
      ],
      [
        { at: 3.82, back: 0.22, hold: 0.24, kind: "slide", out: 0.24 },
        { along: -1, at: 4.2, back: 0.3, hold: 0.06, kind: "brake", out: 0.24 },
        { at: 4.72, back: 0.28, hold: 0.1, kind: "leap", out: 0.28, up: 1.4 },
      ],
    ],
    3: [
      [
        {
          aside: -0.35,
          at: 6.6,
          back: 0.3,
          hold: 0.05,
          kind: "barrel",
          out: 0.35,
        },
        {
          aside: -0.2,
          at: 8.55,
          back: 0.3,
          hold: 0.1,
          kind: "climb",
          out: 0.3,
          up: 0.35,
        },
      ],
      [
        {
          aside: -0.15,
          at: 7.12,
          back: 0.42,
          hold: 0.14,
          kind: "dive",
          out: 0.3,
          up: -0.78,
        },
        {
          aside: 0.35,
          at: 8.5,
          back: 0.3,
          hold: 0.1,
          kind: "jink",
          out: 0.24,
          up: -0.3,
        },
      ],
      [
        {
          aside: 0.95,
          at: 7.74,
          back: 0.5,
          hold: 0.1,
          kind: "barrel",
          out: 0.34,
          up: 0.3,
        },
        {
          aside: 0.3,
          at: 8.48,
          back: 0.4,
          hold: 0.1,
          kind: "climb",
          out: 0.3,
          up: 0.6,
        },
      ],
      [
        {
          aside: 0.35,
          at: 6.62,
          back: 0.3,
          hold: 0.05,
          kind: "barrel",
          out: 0.35,
        },
        {
          aside: -0.4,
          at: 7.4,
          back: 0.5,
          hold: 0.24,
          kind: "climb",
          out: 0.32,
          up: 1.2,
        },
        {
          aside: 0.3,
          at: 8.52,
          back: 0.4,
          hold: 0.1,
          kind: "dive",
          out: 0.3,
          up: -0.4,
        },
      ],
    ],
  };
