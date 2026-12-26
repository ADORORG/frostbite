import { type Group, Matrix4, Quaternion, Vector3 } from "three";

import { ease, farewell } from "../farewell.ts";
import { noise } from "../palette.ts";
import { band, stage } from "../show.ts";
import { groundAt } from "./meadow.ts";
import { inNumber, type Numbers } from "./choreography.ts";
import { gather } from "./gathering.ts";
import type { Dance } from "./spirit-steps.ts";

// The ancestors at the show: the band (one at the drums, one at the keys, one with the strings) and the rest dancing all round the
// stage, on the lawn either side, at its front corners, and in the air behind the band like a choir; all facing the screen, bobbing on
// the beat. The two blocks beside the stage dance one number after another in step, the one side the mirror of the other; the ones at its
// corners stamp; the choir sweeps an arm to the sky, one after another along the row. Drawn in the same gold light as at the tree, they fade
// in as the stage does and out with it.
export interface Crowd {
  readonly group: Group;
  // The seconds since the tree was lit (null before), and the beat (0 to 1 over each).
  update(since: number | null, beat: number): void;
}

// Who dances what: a dance of their own over and over, or the numbers of a whole company; and how long after the first of them they come in.
interface Part {
  readonly behind: number;
  readonly numbers: Numbers;
}
const alone = (dance: Dance, behind = 0): Part => ({
  behind,
  numbers: [[dance, dance]],
});
const company: Numbers = [
  ["praise", "answer"],
  ["stamp", "stamp"],
  ["whirl", "whirl"],
  ["groove", "groove"],
  ["swing", "swing"],
];
const corners: Numbers = [
  ["stamp", "stamp"],
  ["danceAli", "danceAli"],
  ["whirl", "whirl"],
];
const choir: Numbers = [
  ["praise", "praise"],
  ["answer", "answer"],
  ["whirl", "whirl"],
];

interface Dancer {
  readonly at: Vector3;
  readonly delay: number;
  readonly part: Part;
  readonly scale: number;
  readonly yaw: number;
}

export function buildCrowd(fine = true): Crowd {
  const random = noise(2_026);
  const dancers: Dancer[] = [];
  const add = (x: number, y: number, z: number, scale: number, part: Part) => {
    const floor = y === 0 ? groundAt(x, z) : y;
    dancers.push({
      at: new Vector3(x, floor, z),
      delay: random() * 1.2,
      part,
      scale: scale * (0.9 + random() * 0.18),
      // Facing the screen, turned a little in toward the stage.
      yaw: Math.PI - Math.sign(x) * Math.min(0.5, Math.abs(x) * 0.06),
    });
  };
  // The band, behind their instruments on the stage.
  add(band.drums.x, stage.top, band.drums.z + 0.35, 0.9, alone("drums"));
  add(band.keys.x, stage.top, band.keys.z + 0.3, 0.92, alone("groove"));
  add(band.strings.x, stage.top, band.strings.z + 0.05, 0.92, alone("swing"));
  for (const side of [1, -1]) {
    // Either side of the stage, on the lawn.
    for (let at = 0; at < 9; at += 1)
      add(
        side * (stage.left + 1.35 + (at % 3) * 1.05),
        0,
        stage.front - 0.6 + Math.floor(at / 3) * 1.5 + (at % 3) * 0.2,
        1,
        { behind: Math.floor(at / 3) * 0.16, numbers: company },
      );
    // At its front corners.
    for (let at = 0; at < 3; at += 1)
      add(
        side * (stage.left - 0.2 + at * 0.7),
        0,
        stage.front - 1.1 - at * 0.35,
        1,
        { behind: at * 0.3, numbers: corners },
      );
  }
  // Up behind the band, like a choir.
  for (let at = 0; at < 12; at += 1)
    add(
      stage.right + 0.4 + (at % 6) * ((stage.left - stage.right - 0.8) / 5),
      stage.top + 1.9 + Math.floor(at / 6) * 1.1 + random() * 0.3,
      stage.back + 0.9 + Math.floor(at / 6) * 0.5,
      0.8,
      { behind: (at % 6) * 0.22 + Math.floor(at / 6) * 0.4, numbers: choir },
    );
  const figures = gather(dancers.length, fine);
  const { group } = figures;
  group.name = "crowd";
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const size = new Vector3();
  return {
    group,
    update(since, beat) {
      group.visible =
        since !== null &&
        since >= farewell.show[0] - 1.5 &&
        since < farewell.show[1] + 1.2;
      if (since === null || !group.visible) return;
      const leaving = ease(farewell.show[1], farewell.show[1] + 1, since);
      dancers.forEach((dancer, index) => {
        const start = farewell.show[0] - 1.5 + dancer.delay;
        turn.setFromAxisAngle(up, dancer.yaw);
        size.setScalar(dancer.scale);
        matrix.compose(dancer.at, turn, size);
        figures.put(
          index,
          matrix,
          // Their light beats with the drum.
          ease(start, start + 1, since) *
            (1 - leaving) *
            (0.86 + 0.14 * (1 - beat) ** 2),
          inNumber(
            dancer.part.numbers,
            since - farewell.show[0] + 1.5,
            dancer.part.behind,
            dancer.at.x < 0,
          ),
        );
      });
      figures.settle();
    },
  };
}
