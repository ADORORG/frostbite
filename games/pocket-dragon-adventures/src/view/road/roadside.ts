import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  InstancedMesh,
  Quaternion,
  Vector3,
} from "three";

import { chance } from "../loft/vines.ts";
import { acacias, tuftShape } from "../world/acacias.ts";
import { rowOf, surfaced } from "../world/works.ts";
import { hill, long, middleAt, slopeAt, worldZ } from "./pose.ts";

// The country the canyon road goes through: walls of sandstone that lean in and draw back, gullies worn down them; boulders that have come
// off them; saguaros, thorn trees and dry grass in the dirt along the road; and, standing up behind the walls, buttes.
const smooth = (t: number): number => t * t * (3 - 2 * t);
// Slow noise, 0 to 1.
export function swell(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(x - i), smooth(y - j)];
  const at = (a: number, b: number): number => chance(a * 7.31 + b * 113.7);
  return (
    (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
    (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  );
}

// A place on a wall, `t` of the way up it: how far across from the middle of the road, how high, and how high above the road there.
export function wallAt(
  s: number,
  t: number,
  side: number,
): readonly [number, number, number] {
  const own = side * 40;
  const tall =
    4.5 +
    10 * swell(s * 0.028 + own, 1) * swell(s * 0.011 + own, 5) * 1.7 +
    3 * swell(s * 0.09 + own, 9);
  const high = tall * t;
  // Buttresses stand out of it, gullies run down between them, hard beds jut and soft ones are eaten back.
  const buttress = 2.9 * swell(s * 0.075 + own, 2 + t * 0.6);
  const gully =
    2.2 * Math.max(0, swell(s * 0.21 + own, 3) - 0.62) * (1.4 - 0.6 * t) * 2.4;
  const bed = 0.9 * (swell(high * 0.62 + own, s * 0.012) - 0.5);
  const rough =
    0.9 * (swell(s * 0.45 + own, high * 0.7) - 0.5) +
    0.35 * (swell(s * 1.4 + own, high * 2.1) - 0.5);
  const steep = 0.16 + 0.5 * swell(s * 0.05 + own, 7);
  const back =
    11.8 -
    buttress +
    gully +
    bed +
    rough +
    high * steep +
    // Fallen stuff banked against its foot.
    -1.5 * Math.max(0, 1 - t * 5.5) ** 2;
  return [side * Math.max(8.7 + high * 0.12, back), hill(s) - 0.7 + high, high];
}

// A butte: a cap of hard rock on a stack of softer beds, its skirts of rubble spreading out below.
function butte(seed: number): BufferGeometry {
  const [round, rows] = [40, 26];
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j += 1) {
    const t = j / rows;
    const skirt = Math.max(0, 1 - t / 0.42);
    const wide =
      0.36 -
      0.11 * t +
      0.5 * skirt ** 1.5 +
      0.035 * (swell(t * 13 + seed, 1) - 0.5) * (t > 0.4 ? 1.6 : 0.4) +
      (t > 0.86 ? 0.02 : 0);
    for (let k = 0; k <= round; k += 1) {
      const a = (k / round) * Math.PI * 2;
      const lobe =
        0.22 * Math.sin(a * 2 + seed) +
        0.14 * Math.sin(a * 3 + seed * 2) +
        0.17 * (swell((k % round) * 0.5 + seed * 9, 4) - 0.5) +
        0.09 * (swell((k % round) * 1.3 + seed, t * 7) - 0.5);
      const r = wide * (1 + lobe) * (j === rows ? 0.02 : 1);
      at.push(
        Math.cos(a) * r * 1.35,
        t * (j === rows ? 0.985 : 1) - 0.03,
        Math.sin(a) * r,
      );
      uv.push((k / round) * 9, -t * 4.4);
      if (j === rows || k === round) continue;
      const n = j * (round + 1) + k;
      index.push(n, n + round + 1, n + 1, n + 1, n + round + 1, n + round + 2);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

const up = new Vector3(0, 1, 0);
const beside = (s: number, a: number, y = 0): Vector3 => {
  const lean = Math.atan(slopeAt(s));
  return new Vector3(
    middleAt(s) + a * Math.cos(lean),
    hill(s) + y,
    worldZ(s) + a * Math.sin(lean),
  );
};
const turned = (n: number): Quaternion =>
  new Quaternion().setFromAxisAngle(up, chance(n) * 6.28);

export function roadside(amount: number): Group {
  const group = new Group();
  group.name = "roadside";
  // How far out the foot of the wall is there.
  const foot = (s: number, side: number): number =>
    Math.abs(wallAt(s, 0.12, side)[0]);
  const rocks: Matrix4[] = [];
  const count = Math.round(130 + 150 * amount);
  for (let k = 0; k < count; k += 1) {
    const s = long * chance(k * 1.9 + 1);
    const side = k % 2 === 0 ? -1 : 1;
    const big = 0.18 + 1.25 * chance(k + 8) ** 3;
    const far = Math.max(
      6.3 + big,
      foot(s, side) - 0.2 - 2.4 * chance(k + 7) ** 2,
    );
    rocks.push(
      new Matrix4().compose(
        beside(s, side * far, big * 0.3 - 0.1),
        turned(k + 5).multiply(
          new Quaternion().setFromAxisAngle(
            new Vector3(1, 0, 0),
            chance(k + 6) * 6,
          ),
        ),
        new Vector3(big, big * (0.75 + 0.4 * chance(k + 9)), big),
      ),
    );
  }
  const cacti: Matrix4[] = [];
  const trees: Vector3[] = [];
  for (let k = 0; k < Math.round(70 + 60 * amount); k += 1) {
    const s = long * chance(k * 2.7 + 90);
    const side = chance(k + 91) < 0.5 ? -1 : 1;
    const room = foot(s, side);
    if (room < 8.2) continue;
    const place = beside(s, side * (6.9 + (room - 8) * chance(k + 92)), -0.12);
    if (k % 5 === 0 && room > 9.4) {
      trees.push(place);
      continue;
    }
    const size = 0.55 + 0.75 * chance(k + 93);
    cacti.push(
      new Matrix4().compose(
        place,
        turned(k + 94),
        new Vector3(size, size * (0.8 + 0.4 * chance(k + 95)), size),
      ),
    );
  }
  group.add(
    rowOf("boulder", rocks),
    rowOf("cactus", cacti),
    acacias(trees, amount * 0.6, (place) => place.y),
  );
  const grass = new InstancedMesh(
    tuftShape(),
    new MeshStandardMaterial({
      color: "#b98d4a",
      roughness: 0.9,
      side: DoubleSide,
    }),
    Math.round(500 + 900 * amount),
  );
  const matrix = new Matrix4();
  for (let k = 0; k < grass.count; k += 1) {
    const s = long * chance(k * 1.31 + 400);
    const side = k % 2 === 0 ? -1 : 1;
    const size = 0.25 + 0.5 * chance(k + 401);
    grass.setMatrixAt(
      k,
      matrix.compose(
        beside(s, side * (5.7 + 5 * chance(k + 402) ** 1.6), -0.12),
        turned(k + 403),
        new Vector3(size, size, size),
      ),
    );
  }
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  group.add(grass);
  // They stand in the haze, but never quite lost in it.
  const rock = surfaced("strata", { envMapIntensity: 0.9 });
  rock.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      "#ifdef USE_FOG\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mix(1.0, 0.46, smoothstep(0.05, 0.5, -vMapUv.y / 4.4)));\n#endif",
    );
  };
  const shapes = [1, 2, 3, 4].map(butte);
  for (let s = 40, k = 0; s < long + 160; s += 62, k += 1) {
    const side = k % 2 === 0 ? -1 : 1;
    const one = new Mesh(shapes[k % shapes.length], rock);
    const tall = 34 + 40 * chance(k + 600);
    const wide = tall * (0.62 + 0.5 * chance(k + 601));
    one.scale.set(wide, tall, wide);
    one.position.copy(beside(s, side * (52 + 70 * chance(k + 602)), -5));
    one.rotation.y = chance(k + 603) * 6.28;
    group.add(one);
  }
  return group;
}
