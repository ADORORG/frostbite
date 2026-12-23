import { Mesh, SphereGeometry, Vector3 } from "three";

import { taperedTube } from "../body/tube.ts";
import { painted } from "../palette.ts";
import { type Builder, gathered, stuffOf } from "./props-make.ts";
import { ball, block, cushion, drum, ring, turned } from "./shapes.ts";

// The quiet things of the house: a stack of books, a chair, the clock, the coats, the curtain, the drum and the globe.
export const restful: Readonly<Record<string, Builder>> = {
  books: ({ tone }) => {
    const made = stuffOf(tone);
    return {
      parts: ["#8a2f38", "#24557a", "#b7862c", "#3a6b48", "#5a3a86"].map(
        (colour, k) => {
          const book = block(
            made(colour, "leather"),
            [0.26 - k * 0.012, 0.048, 0.19],
            [Math.sin(k * 2) * 0.02, 0.026 + k * 0.05, 0],
          );
          book.rotation.y = Math.sin(k * 3.1) * 0.35;
          return book;
        },
      ),
    };
  },
  chair: ({ tone }) => {
    const made = stuffOf(tone);
    const wood = made("#8a5230", "wood");
    const legs = (
      [
        [0.17, 0.17],
        [-0.17, 0.17],
        [0.17, -0.17],
        [-0.17, -0.17],
      ] as const
    ).map(
      ([x, z]) =>
        new Mesh(
          taperedTube(
            [
              new Vector3(x * 0.8, 0.43, z * 0.8),
              new Vector3(x * 1.2, 0, z * 1.2),
            ],
            { radius: (t) => 0.019 - t * 0.007, sides: 8 },
          ),
          wood,
        ),
    );
    const back = Array.from({ length: 15 }, (_, k) => {
      const a = ((k / 14) * 2 - 1) * 1.75;
      return new Vector3(
        Math.sin(a) * 0.235,
        0.44 + 0.34 * Math.cos(a * 0.85) ** 0.6,
        -Math.cos(a) * 0.21,
      );
    });
    return {
      parts: [
        ...legs,
        cushion(
          made("#c98f35", "linen"),
          [0.44, 0.09, 0.42],
          [0, 0.45, 0],
          0.6,
        ),
        new Mesh(taperedTube(back, { radius: () => 0.019, sides: 8 }), wood),
        ...[-0.1, 0, 0.1].map((x) =>
          drum(wood, 0.008, 0.3, [x, 0.6, -0.195], 6),
        ),
      ],
    };
  },
  clock: ({ accent, size: [w], tone }) => {
    const made = stuffOf(tone);
    const brass = made("#d9973f", "brass");
    const face = drum(
      made("#efe3cb", "plain"),
      w * 0.46,
      0.03,
      [0, w / 2, 0.02],
      40,
    );
    face.rotation.x = Math.PI / 2;
    const hands = gathered(
      block(made("#221610", "lacquer"), [0.014, 0.15, 0.008], [0, 0.07, 0.045]),
      block(accent, [0.012, 0.1, 0.008], [0.035, -0.03, 0.05]),
    );
    hands.position.y = w / 2;
    return {
      parts: [
        ring(brass, w * 0.47, 0.024, [0, w / 2, 0.03]),
        face,
        hands,
        ...Array.from({ length: 12 }, (_, k) =>
          ball(brass, k % 3 === 0 ? 0.011 : 0.006, [
            Math.sin((k / 12) * Math.PI * 2) * w * 0.37,
            w / 2 + Math.cos((k / 12) * Math.PI * 2) * w * 0.37,
            0.04,
          ]),
        ),
      ],
    };
  },
  coats: ({ tone }) => {
    const made = stuffOf(tone);
    const wood = made("#6b4326", "wood");
    return {
      parts: [
        block(wood, [0.9, 0.09, 0.05], [0, 1.62, 0]),
        ...(
          [
            [-0.28, "#5a2f6e"],
            [0.02, "#1f5f66"],
            [0.3, "#a8562a"],
          ] as const
        ).flatMap(([x, colour], k) => [
          drum(made("#d9973f", "brass"), 0.012, 0.09, [x, 1.6, 0.05], 8),
          cushion(
            made(colour, "linen"),
            [0.3, 0.92 - k * 0.16, 0.17],
            [x, 1.14 + k * 0.08, 0.08],
            0.62,
          ),
          cushion(
            made(colour, "linen"),
            [0.1, 0.62, 0.1],
            [x - 0.15, 1.2 + k * 0.05, 0.08],
            0.6,
          ),
          cushion(
            made(colour, "linen"),
            [0.1, 0.62, 0.1],
            [x + 0.15, 1.2 + k * 0.05, 0.08],
            0.6,
          ),
        ]),
      ],
    };
  },
  curtain: ({ size: [w, h], tone }) => ({
    parts: [
      ...Array.from({ length: 9 }, (_, k) =>
        drum(
          stuffOf(tone)("#a8486a", "linen"),
          0.07,
          h - 0.06,
          [
            -w / 2 + 0.09 + (k * (w - 0.18)) / 8,
            h / 2,
            k % 2 === 0 ? 0.02 : -0.03,
          ],
          10,
        ),
      ),
      block(
        stuffOf(tone)("#d9973f", "brass"),
        [w + 0.2, 0.03, 0.03],
        [0, h, 0],
      ),
    ],
  }),
  drum: ({ accent, tone }) => {
    const made = stuffOf(tone);
    const skin = drum(accent, 0.2, 0.02, [0, 0.5, 0], 32);
    return {
      parts: [
        turned(
          made("#a8381f", "wood"),
          [
            [0.13, 0],
            [0.11, 0.09],
            [0.19, 0.32],
            [0.215, 0.49],
            [0.2, 0.5],
          ],
          [0, 0, 0],
        ),
        drum(made("#ecdcc0", "leather"), 0.206, 0.012, [0, 0.5, 0], 32),
        skin,
        ...Array.from({ length: 14 }, (_, k) => {
          const a = (k / 14) * Math.PI * 2;
          const b = a + (k % 2 === 0 ? 0.22 : -0.22);
          return new Mesh(
            taperedTube(
              [
                new Vector3(Math.cos(a) * 0.218, 0.47, Math.sin(a) * 0.218),
                new Vector3(Math.cos(b) * 0.135, 0.12, Math.sin(b) * 0.135),
              ],
              { radius: () => 0.006, sides: 5 },
            ),
            made("#ecdcc0", "linen"),
          );
        }),
      ],
    };
  },
  globe: ({ accent, size: [w], tone }) => {
    const made = stuffOf(tone);
    const ground = new Mesh(
      new SphereGeometry(w * 0.44, 36, 24),
      made("#1f6f8f", "lacquer"),
    );
    const land = new Mesh(
      new SphereGeometry(w * 0.443, 36, 24),
      painted(
        tone,
        { color: "#5f8f3f", stuff: "plain" },
        {
          colour: "if (cloud_(vRest * 9.0 + 3.0) < 0.52) discard;",
          key: "land",
        },
      ),
    );
    const turns = gathered(ground, land);
    turns.position.y = w * 0.62;
    turns.rotation.z = 0.4;
    return {
      parts: [
        turns,
        ring(made("#d9973f", "brass"), w * 0.5, 0.012, [0, w * 0.62, 0]),
        turned(
          made("#d9973f", "brass"),
          [
            [0.09, 0],
            [0.085, 0.015],
            [0.015, 0.03],
            [0.012, w * 0.13],
          ],
          [0, 0, 0],
        ),
        ball(accent, 0.016, [0, w * 1.12, 0]),
      ],
      turns,
    };
  },
};
