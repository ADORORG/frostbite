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
  Vector2,
  Vector3,
} from "three";

import { zoneStarts } from "../../rules/road.ts";
import type { PlayState } from "../../rules/types.ts";
import { dressed } from "../treasures/looks.ts";
import { chance } from "../loft/vines.ts";
import { cliff, noises, paving } from "./paving.ts";
import { hill, long, middleAt, slopeAt, worldZ } from "./pose.ts";
import roads from "../world/data/road.json" with { type: "json" };
import { pictured } from "../world/stone.ts";
import { surfaced } from "../world/works.ts";
import { roadside, swell, wallAt } from "./roadside.ts";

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
  const uniforms = {
    dirtMap: { value: pictured(roads.tiles.dirt.map, true) },
    zoneA: lies,
  };
  const declared = `const float zoneStart[6] = float[6](${starts.map((s) => s.toFixed(1)).join(", ")});\n${noises}`;
  const step = 2;
  const from = -60;
  const rows = Math.ceil((long + 120 - from) / step);
  const strip = (
    across: readonly number[],
    height: (s: number, k: number) => readonly [number, number, number],
    // How far round and how far up its picture each place is.
    picture: (s: number, a: number, up: number) => readonly [number, number],
  ): BufferGeometry => {
    const at: number[] = [];
    const colour: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= rows; j += 1) {
      const s = from + j * step;
      const slope = slopeAt(s);
      const [nx, nz] = [Math.cos(Math.atan(slope)), Math.sin(Math.atan(slope))];
      across.forEach((_, k) => {
        const [a, y, up] = height(s, k);
        at.push(middleAt(s) + a * nx, y, worldZ(s) + a * nz);
        colour.push(Math.max(0, s) / 2000, a / 40 + 0.5, up / 40);
        uv.push(...picture(s, a, up));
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
    shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    shape.setIndex(index);
    shape.computeVertexNormals();
    return shape;
  };
  // The tarmac, and the dirt either side of it, heaped and hollowed.
  const beds = [
    ["asphalt", [-4.95, -3.3, -1.65, 0, 1.65, 3.3, 4.95]],
    ["dirt", [4.9, 5.6, 6.4, 7.3, 8.4, 9.8, 11.4, 13.4]],
    ["dirt", [-13.4, -11.4, -9.8, -8.4, -7.3, -6.4, -5.6, -4.9]],
  ] as const;
  for (const [surface, across] of beds) {
    const bed = new Mesh(
      strip(
        across,
        (s, k) => {
          const a = across[k] ?? 0;
          const out = Math.max(0, Math.abs(a) - 4.95);
          return [
            a,
            hill(s) -
              0.05 * Math.min(2.5, out) +
              Math.min(1, out) *
                (0.34 * swell(s * 0.23, a * 0.4) +
                  0.16 * swell(s * 0.9, a * 1.3) -
                  0.22),
            0,
          ];
        },
        (s, a) => [a / 3, s / 3],
      ),
      dressed(
        surfaced(surface, {
          envMapIntensity: 1.2,
          side: DoubleSide,
          vertexColors: true,
        }),
        paving,
        uniforms,
        declared,
      ),
    );
    bed.receiveShadow = true;
    group.add(bed);
  }
  const steps = 20;
  for (const side of [-1, 1]) {
    const wall = new Mesh(
      strip(
        Array.from({ length: steps }, (_, k) => k),
        (s, k) => wallAt(s, k / (steps - 1), side),
        (s, _a, up) => [s / 8 + side * 0.37, -up / 8],
      ),
      dressed(
        surfaced("strata", {
          envMapIntensity: 0.9,
          normalScale: new Vector2(1.1, -1.1),
          side: DoubleSide,
          vertexColors: true,
        }),
        cliff,
        uniforms,
        declared,
      ),
    );
    wall.receiveShadow = true;
    wall.castShadow = true;
    group.add(wall);
  }
  group.add(roadside(amount));
  // Posts along the edges with something shining on them.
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
  for (const many of [post, cat]) many.frustumCulled = false;
  post.castShadow = true;
  group.add(post, cat);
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
