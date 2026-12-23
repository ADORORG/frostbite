import { Mesh, SphereGeometry, Vector3 } from "three";

import { print } from "../book/print.ts";
import { taperedTube } from "../body/tube.ts";
import { createDial } from "../fx/dial.ts";
import { type Builder, gathered, stuffOf } from "./props-make.ts";
import { ball, block, drum, ring, turned } from "./shapes.ts";

// The things that play or show something: the monitor, the music box, the photographs, the records, the projector, the rocket; and the post box.
export const playful: Readonly<Record<string, Builder>> = {
  monitor: ({ accent, size: [w, h], tone }) => {
    const made = stuffOf(tone);
    // What he is working on: a dial of light, turning on the glass.
    const dial = createDial(h * 0.42, 5.3, ["#7fe3ff", "#ffbf4a"]);
    dial.mesh.rotation.x = 0;
    dial.mesh.position.set(0, h * 0.62, 0.022);
    dial.show(1, 0.9);
    return {
      parts: [
        dial.mesh,
        block(made("#111318", "lacquer"), [w, h, 0.028], [0, h * 0.62, 0]),
        block(accent, [w * 0.95, h * 0.9, 0.008], [0, h * 0.62, 0.014]),
        turned(
          made("#b9b9c4", "metal"),
          [
            [0.11, 0],
            [0.11, 0.008],
            [0.016, 0.02],
            [0.014, h * 0.3],
          ],
          [0, 0, -0.03],
        ),
      ],
    };
  },
  musicbox: ({ accent, size: [w, h, d], tone }) => {
    const made = stuffOf(tone);
    const wood = made("#8a2b52", "lacquer");
    const lid = gathered(block(wood, [w, 0.02, d], [0, 0.01, d / 2]));
    lid.position.set(0, h, -d / 2);
    const dancer = gathered(
      turned(
        accent,
        [
          [0.035, 0.03],
          [0.02, 0.05],
          [0.008, 0.075],
          [0.012, 0.1],
          [0, 0.112],
        ],
        [0, 0, 0],
      ),
      ball(accent, 0.011, [0, 0.124, 0]),
    );
    dancer.position.y = h * 0.9;
    return {
      lid,
      parts: [block(wood, [w, h, d], [0, h / 2, 0]), lid, dancer],
      turns: dancer,
    };
  },
  photos: ({ accent, tone }) => {
    const made = stuffOf(tone);
    // Four prints in their frames, a line of light behind each that wakes when they are looked at.
    return {
      parts: (
        [
          [-0.38, 0.5, 0.36, 0.46, "tree"],
          [0.06, 0.6, 0.4, 0.3, "atom"],
          [0.44, 0.42, 0.26, 0.34, "moon"],
          [0.05, 0.22, 0.3, 0.32, "tower"],
        ] as const
      ).flatMap(([x, y, w, h, picture]) => {
        const hung = print(w * 0.84, h * 0.84, { picture });
        hung.position.set(x, y, 0.019);
        return [
          block(accent, [w + 0.03, h + 0.03, 0.008], [x, y, -0.008]),
          block(made("#8a5230", "wood"), [w, h, 0.03], [x, y, 0.002]),
          block(
            made("#d9973f", "brass"),
            [w * 0.9, h * 0.9, 0.006],
            [x, y, 0.0145],
          ),
          hung,
        ];
      }),
    };
  },
  postbox: ({ accent, tone }) => {
    const made = stuffOf(tone);
    const red = made("#1f4f9a", "lacquer");
    const flap = gathered(block(accent, [0.24, 0.05, 0.02], [0, 0, 0]));
    flap.position.set(0, 0.98, 0.17);
    return {
      lid: flap,
      parts: [
        turned(
          made("#c98a3c", "brass"),
          [
            [0.13, 0],
            [0.12, 0.03],
            [0.035, 0.06],
            [0.03, 0.72],
          ],
          [0, 0, 0],
        ),
        turned(
          red,
          [
            [0, 0.7],
            [0.16, 0.7],
            [0.175, 0.76],
            [0.175, 1.04],
            [0.15, 1.14],
            [0.08, 1.21],
            [0, 1.23],
          ],
          [0, 0, 0],
        ),
        flap,
      ],
    };
  },
  projector: ({ accent, tone }) => {
    const made = stuffOf(tone);
    const turns = gathered(
      new Mesh(new SphereGeometry(0.1, 24, 16), made("#24285e", "lacquer")),
      ...Array.from({ length: 14 }, (_, k) => {
        const up = 1 - (2 * (k + 0.5)) / 14;
        const flat = Math.sqrt(1 - up * up);
        return ball(accent, 0.012, [
          Math.cos(k * 2.4) * flat * 0.1,
          up * 0.1,
          Math.sin(k * 2.4) * flat * 0.1,
        ]);
      }),
    );
    turns.position.y = 0.2;
    return {
      parts: [
        turned(
          made("#c98a3c", "brass"),
          [
            [0.11, 0],
            [0.1, 0.02],
            [0.02, 0.05],
            [0.06, 0.12],
          ],
          [0, 0, 0],
        ),
        turns,
      ],
      turns,
    };
  },
  records: ({ accent, tone }) => {
    const made = stuffOf(tone);
    const turns = gathered(
      drum(made("#0c0c10", "lacquer"), 0.155, 0.008, [0, 0, 0], 40),
      drum(accent, 0.05, 0.01, [0, 0.002, 0], 24),
    );
    turns.position.set(-0.03, 0.115, 0);
    return {
      parts: [
        block(made("#7a4526", "wood"), [0.42, 0.1, 0.34], [0, 0.05, 0]),
        turns,
        new Mesh(
          taperedTube(
            [
              new Vector3(0.16, 0.14, -0.11),
              new Vector3(0.15, 0.15, 0.02),
              new Vector3(0.06, 0.125, 0.07),
            ],
            { radius: () => 0.006, sides: 6 },
          ),
          made("#d9973f", "brass"),
        ),
      ],
      turns,
    };
  },
  rocket: ({ accent, tone }) => {
    const made = stuffOf(tone);
    const red = made("#c93f2a", "lacquer");
    return {
      parts: [
        turned(
          made("#efe7da", "lacquer"),
          [
            [0.05, 0.1],
            [0.1, 0.16],
            [0.115, 0.3],
            [0.085, 0.47],
            [0.045, 0.56],
          ],
          [0, 0, 0],
        ),
        turned(
          red,
          [
            [0.047, 0.555],
            [0.028, 0.61],
            [0, 0.66],
          ],
          [0, 0, 0],
        ),
        ring(red, 0.045, 0.012, [0, 0.38, 0.1]),
        ball(accent, 0.036, [0, 0.38, 0.092]),
        ...[0, 1, 2].map((k) => {
          const fin = gathered(
            new Mesh(
              taperedTube(
                [
                  new Vector3(0, 0.24, 0.1),
                  new Vector3(0, 0.12, 0.17),
                  new Vector3(0, 0, 0.19),
                ],
                { across: 0.25, radius: (t) => 0.05 - t * 0.022, sides: 8 },
              ),
              red,
            ),
          );
          fin.rotation.y = (k / 3) * Math.PI * 2;
          return fin;
        }),
      ],
    };
  },
};
