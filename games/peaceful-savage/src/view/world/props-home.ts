import { CylinderGeometry, Mesh } from "three";

import { glowing } from "../palette.ts";
import { type Builder, gathered, stuffOf } from "./props-make.ts";
import { ball, block, cushion, turned } from "./shapes.ts";
import { vanity } from "./vanity.ts";

// The toaster, the toy chest, the traffic light in the meadow and the vanity (vanity.ts).
export const homely: Readonly<Record<string, Builder>> = {
  toaster: ({ accent, tone }) => {
    const made = stuffOf(tone);
    return {
      parts: [
        cushion(
          made("#c9c9d2", "metal"),
          [0.32, 0.2, 0.19],
          [0, 0.11, 0],
          0.34,
        ),
        ...[-0.035, 0.035].flatMap((z) => [
          block(made("#0d0b0c", "plain"), [0.2, 0.01, 0.024], [0, 0.203, z]),
          block(accent, [0.17, 0.05, 0.016], [0, 0.215, z]),
        ]),
        ball(made("#151216", "lacquer"), 0.014, [0.165, 0.13, 0]),
      ],
    };
  },
  toychest: ({ accent, size: [w, h, d], tone }) => {
    const made = stuffOf(tone);
    const wood = made("#a56a34", "wood");
    const brass = made("#d9973f", "brass");
    const lid = gathered(
      block(wood, [w + 0.04, 0.09, d + 0.04], [0, 0.045, d / 2]),
      ball(brass, 0.03, [0, 0.02, d + 0.02]),
    );
    lid.position.set(0, h - 0.1, -d / 2);
    return {
      lid,
      parts: [
        block(wood, [w, h - 0.1, d], [0, (h - 0.1) / 2, 0]),
        block(accent, [w * 0.86, 0.02, d * 0.78], [0, h - 0.094, 0]),
        block(brass, [0.04, h - 0.12, d + 0.02], [-w * 0.32, (h - 0.1) / 2, 0]),
        block(brass, [0.04, h - 0.12, d + 0.02], [w * 0.32, (h - 0.1) / 2, 0]),
        lid,
      ],
    };
  },
  trafficlight: ({ size: [, h], tone }) => {
    const made = stuffOf(tone);
    const dark = made("#23252c", "metal");
    const lights = ["#ff4a3a", "#ffc23a", "#3ad26a"].map((colour, k) =>
      ball(glowing(colour, 1.4), 0.1, [0, h - 0.1 - k * 0.3, 0.12]),
    );
    return {
      lights,
      parts: [
        turned(
          dark,
          [
            [0.17, 0],
            [0.16, 0.06],
            [0.06, 0.14],
            [0.05, h - 0.9],
          ],
          [0, 0, 0],
        ),
        block(dark, [0.36, 1.0, 0.26], [0, h - 0.4, 0]),
        ...[0, 1, 2].map((k) => {
          const hood = new Mesh(
            new CylinderGeometry(0.13, 0.13, 0.16, 24, 1, true, -1.7, 3.4),
            made("#17181d", "metal"),
          );
          hood.rotation.x = Math.PI / 2;
          hood.position.set(0, h - 0.1 - k * 0.3, 0.17);
          return hood;
        }),
        ...lights,
      ],
    };
  },
  vanity,
};
