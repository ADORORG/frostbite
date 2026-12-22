import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  CylinderGeometry,
  Vector3,
} from "three";

import { zoneStarts } from "../../rules/road.ts";
import type { PlayState } from "../../rules/types.ts";
import { rockShape } from "../fx/rocks.ts";
import { dressed } from "../treasures/looks.ts";
import { chance } from "../loft/vines.ts";
import { cliff, noises, paving } from "./paving.ts";
import { hill, long, middleAt, slopeAt, worldZ } from "./pose.ts";

// The canyon road: broken asphalt with what is left of its paint, a rumble strip and loose dirt either side, and walls of red rock in layers
// that crowd in and draw back. What the weather has done to it shows where that weather is: dark and shining in the rain, glazed in
// the sleet, white in the snow with the wheels' way worn through it, strewn with ice under the hail.
export interface Surface {
  readonly group: Group;
  // Tells it which weather lies where.
  lay(state: PlayState): void;
}

const starts = zoneStarts.map((start) => start / 1000);

export function buildSurface(amount: number): Surface {
  const group = new Group();
  group.name = "surface";
  const lies = { value: new Float32Array(24) };
  // Four numbers for each stretch, one after another.
  const uniforms = { zoneA: lies };
  const declared = `const float zoneStart[6] = float[6](${starts.map((s) => s.toFixed(1)).join(", ")});\n${noises}`;
  const step = 2;
  const from = -60;
  const rows = Math.ceil((long + 120 - from) / step);
  // Across the road, how far out and how it lies; and up the walls.
  const flat = [
    -13, -7.4, -6.2, -4.9, -4.3, -2.2, 0, 2.2, 4.3, 4.9, 6.2, 7.4, 13,
  ];
  const strip = (
    across: readonly number[],
    height: (s: number, k: number) => readonly [number, number, number],
  ): BufferGeometry => {
    const at: number[] = [];
    const colour: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= rows; j += 1) {
      const s = from + j * step;
      const slope = slopeAt(s);
      const [nx, nz] = [Math.cos(Math.atan(slope)), Math.sin(Math.atan(slope))];
      across.forEach((_, k) => {
        const [a, y, up] = height(s, k);
        at.push(middleAt(s) + a * nx, y, worldZ(s) + a * nz);
        colour.push(Math.max(0, s) / 2000, a / 40 + 0.5, up / 40);
        if (j < rows && k + 1 < across.length) {
          const n = j * across.length + k;
          index.push(
            n,
            n + 1,
            n + across.length,
            n + 1,
            n + across.length + 1,
            n + across.length,
          );
        }
      });
    }
    const shape = new BufferGeometry();
    shape.setAttribute("position", new Float32BufferAttribute(at, 3));
    shape.setAttribute("color", new Float32BufferAttribute(colour, 3));
    shape.setIndex(index);
    shape.computeVertexNormals();
    return shape;
  };
  const road = new Mesh(
    strip(flat, (s, k) => {
      const a = flat[k] ?? 0;
      return [
        a,
        hill(s) -
          0.05 * Math.min(2.5, Math.max(0, Math.abs(a) - 4.9)) +
          (Math.abs(a) > 5 ? 0.16 * Math.sin(s * 0.7 + a) : 0),
        0,
      ];
    }),
    dressed(
      new MeshStandardMaterial({ side: DoubleSide, vertexColors: true }),
      paving,
      uniforms,
      declared,
    ),
  );
  road.receiveShadow = true;
  group.add(road);
  const steps = 12;
  for (const side of [-1, 1]) {
    const wall = new Mesh(
      strip(
        Array.from({ length: steps }, (_, k) => k),
        (s, k) => {
          const t = k / (steps - 1);
          const tall =
            7 +
            9 *
              chance(Math.floor(s / 34) + side * 40) *
              (0.5 + 0.5 * Math.sin(s * 0.09)) +
            4 * Math.sin(s * 0.031 + side);
          const high = Math.max(3.5, tall) * t;
          // It steps back in ledges as it goes up.
          const back =
            7 +
            1.8 * Math.sin(s * 0.047 + side * 2) +
            1.2 * Math.sin(s * 0.17) +
            high * 0.42 +
            0.9 * Math.floor(t * 4) +
            0.8 * (chance(Math.floor(s / 4) * 3.1 + k * 7.7 + side) - 0.5);
          return [side * Math.max(6.9, back), hill(s) - 0.4 + high, high];
        },
      ),
      dressed(
        new MeshStandardMaterial({ side: DoubleSide, vertexColors: true }),
        cliff,
        uniforms,
        declared,
      ),
    );
    wall.receiveShadow = true;
    group.add(wall);
  }
  // Posts along the edges with something shining on them, and boulders that have come down.
  const post = new InstancedMesh(
    new CylinderGeometry(0.05, 0.07, 1, 7).translate(0, 0.5, 0),
    new MeshStandardMaterial({ color: "#6b5a4a", roughness: 0.9 }),
    Math.floor(long / 7) * 2,
  );
  const cat = new InstancedMesh(
    new CylinderGeometry(0.055, 0.055, 0.09, 8).translate(0, 0.9, 0),
    new MeshStandardMaterial({
      color: "#200a04",
      emissive: new Color("#ff7a1a"),
      emissiveIntensity: 1.6,
    }),
    post.count,
  );
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const axis = new Vector3();
  const one = new Vector3();
  for (let k = 0; k < post.count; k += 1) {
    const s = Math.floor(k / 2) * 7;
    const side = k % 2 === 0 ? -1 : 1;
    turn.setFromAxisAngle(
      axis.set(chance(k) - 0.5, 0, chance(k + 1) - 0.5).normalize(),
      0.16 * chance(k + 2),
    );
    matrix.compose(
      new Vector3(middleAt(s) + side * 5.75, hill(s) - 0.05, worldZ(s)),
      turn,
      one.setScalar(chance(k + 4) < 0.12 ? 0 : 0.8 + 0.3 * chance(k + 3)),
    );
    post.setMatrixAt(k, matrix);
    cat.setMatrixAt(k, matrix);
  }
  const boulders = new InstancedMesh(
    rockShape(1, 5, 0.42, 2),
    new MeshStandardMaterial({ color: "#6a3524", roughness: 0.95 }),
    Math.round(170 + 260 * amount),
  );
  for (let k = 0; k < boulders.count; k += 1) {
    const s = long * chance(k * 1.9 + 1);
    const side = k % 2 === 0 ? -1 : 1;
    const big = 0.25 + 1.1 * chance(k + 8) ** 2;
    turn.setFromAxisAngle(
      axis.set(chance(k + 5) - 0.5, 1, chance(k + 6) - 0.5).normalize(),
      k,
    );
    boulders.setMatrixAt(
      k,
      matrix.compose(
        new Vector3(
          middleAt(s) + side * (6.5 + big * 0.7 + chance(k + 7)),
          hill(s) + big * 0.2,
          worldZ(s),
        ),
        turn,
        one.setScalar(big),
      ),
    );
  }
  for (const many of [post, cat, boulders]) many.frustumCulled = false;
  boulders.receiveShadow = true;
  group.add(post, cat, boulders);
  let laid = "";
  return {
    group,
    lay(state) {
      const kinds = state.chase?.course.weathers ?? [];
      const key = kinds.join();
      if (key === laid) return;
      laid = key;
      kinds.forEach((kind, k) => {
        lies.value.set(
          [
            kind === "rain"
              ? 1
              : kind === "sleet"
                ? 0.8
                : kind === "hail"
                  ? 0.55
                  : 0,
            kind === "sleet" ? 1 : 0,
            kind === "snow" ? 1 : 0,
            kind === "hail" ? 1 : 0,
          ],
          k * 4,
        );
      });
    },
  };
}
