import {
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";

import { colour } from "../screen/palette.ts";
import { paint, shapes } from "./parts.ts";

// Many eggs drawn all at once, like the ones `props.ts` makes one by one (a cream egg with three spots of colour): two shapes in all,
// however many eggs, so a rocket full of them costs no more to draw than a few. Each egg is placed, turned and sized by itself, and
// only the first so many are shown.
export interface Eggs {
  readonly bodies: InstancedMesh;
  readonly spots: InstancedMesh;
}

const spotFills = [colour.mint, colour.pink, colour.lavender].map(
  (fill) => new Color(fill),
);
const spotsAt = [0, 1, 2].map(
  (at) =>
    new Vector3(
      Math.cos(at * 2.1) * 0.1,
      (at - 1) * 0.05,
      Math.sin(at * 2.1) * 0.1,
    ),
);

export function makeEggs(count: number): Eggs {
  const bodies = new InstancedMesh(
    shapes.smoothBall,
    paint(colour.belly, { smooth: true }),
    count,
  );
  const spots = new InstancedMesh(shapes.ball, paint(colour.white), count * 3);
  for (let at = 0; at < count * 3; at += 1)
    spots.setColorAt(at, spotFills[at % 3] ?? new Color(colour.mint));
  for (const shape of [bodies, spots]) {
    shape.frustumCulled = false;
    shape.receiveShadow = true;
  }
  return { bodies, spots };
}

const matrix = new Matrix4();
const turning = new Quaternion();
const turn = new Euler();
const spot = new Vector3();
const sized = new Vector3();

// Puts egg `at` at a place, turned and sized (1 is an egg's own size).
export function placeEgg(
  eggs: Eggs,
  at: number,
  where: Vector3,
  turned: readonly [number, number, number],
  size: number,
): void {
  turning.setFromEuler(turn.set(...turned));
  matrix.compose(
    where,
    turning,
    sized.set(0.11 * size, 0.14 * size, 0.11 * size),
  );
  eggs.bodies.setMatrixAt(at, matrix);
  spotsAt.forEach((offset, which) => {
    spot.copy(offset).multiplyScalar(size).applyQuaternion(turning).add(where);
    matrix.compose(spot, turning, sized.setScalar(0.025 * size));
    eggs.spots.setMatrixAt(at * 3 + which, matrix);
  });
  eggs.bodies.instanceMatrix.needsUpdate = true;
  eggs.spots.instanceMatrix.needsUpdate = true;
}

export const showEggs = (eggs: Eggs, count: number): void => {
  eggs.bodies.count = count;
  eggs.spots.count = count * 3;
};
