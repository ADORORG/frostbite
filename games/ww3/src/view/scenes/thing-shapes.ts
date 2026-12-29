import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { scatter } from "../../world/scatter.ts";
import type { ThingKind } from "../../world/street-things.ts";

// The shapes of what stands about the island, each one piece with its colours in it and how brightly each part shines after dark. Every
// one stands on the origin, its front toward +z.

type Place = readonly [number, number, number];
const put = (
  shape: BufferGeometry,
  [x, y, z]: Place,
  tint: string,
  lit = 0,
  turn: Place = [0, 0, 0],
): BufferGeometry => {
  const made = shape.index === null ? shape : shape.toNonIndexed();
  made.rotateX(turn[0]);
  made.rotateZ(turn[2]);
  made.rotateY(turn[1]);
  made.translate(x, y, z);
  const { count } = made.getAttribute("position");
  const { b, g, r } = new Color(tint);
  const tints = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) tints.set([r, g, b, lit], i * 4);
  made.setAttribute("tint", new BufferAttribute(tints, 4));
  made.deleteAttribute("uv");
  return made;
};
const box = (w: number, h: number, d: number, soft = 0.04): BufferGeometry =>
  soft === 0
    ? new BoxGeometry(w, h, d)
    : new RoundedBoxGeometry(w, h, d, 1, Math.min(soft, w / 2, h / 2, d / 2));
const tube = (
  top: number,
  low: number,
  h: number,
  sides = 10,
): BufferGeometry => new CylinderGeometry(top, low, h, sides);
const ball = (r: number): BufferGeometry =>
  r < 0.16 ? new SphereGeometry(r, 7, 5) : new SphereGeometry(r, 12, 8);

const wood = "#9a6a40";
const iron = "#2c2f38";

export type ShapeName = ThingKind | "post";
const shapes: Readonly<Record<ShapeName, () => BufferGeometry[]>> = {
  post: () => [
    put(tube(0.12, 0.2, 9.3), [0, 4.65, 0], iron),
    put(tube(0.3, 0.34, 0.5), [0, 0.25, 0], "#b08a4a"),
  ],
  bench: () => [
    ...[0, 1, 2, 3].map((k) =>
      put(box(1.8, 0.05, 0.12), [0, 0.46, 0.22 - k * 0.15], wood),
    ),
    ...[0, 1, 2].map((k) =>
      put(
        box(1.8, 0.11, 0.04),
        [0, 0.6 + k * 0.15, -0.31 - k * 0.03],
        wood,
        0,
        [-0.18, 0, 0],
      ),
    ),
    ...[-0.75, 0.75].flatMap((x) => [
      put(box(0.07, 0.46, 0.07), [x, 0.23, 0.2], iron),
      put(box(0.07, 0.95, 0.07), [x, 0.47, -0.3], iron, 0, [-0.1, 0, 0]),
      put(box(0.07, 0.06, 0.55), [x, 0.66, -0.04], iron),
    ]),
  ],
  boulder: () => {
    const rock = new DodecahedronGeometry(0.95, 1);
    const at = rock.getAttribute("position");
    for (let i = 0; i < at.count; i += 1) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      const much =
        0.84 +
        0.2 * Math.sin(x * 4.1 + 1) * Math.sin(y * 3.3) +
        0.12 * Math.sin(z * 6 + x * 2);
      at.setXYZ(i, x * much * 1.1, y * much * 0.78, z * much);
    }
    rock.computeVertexNormals();
    return [put(rock, [0, 0.35, 0], "#7a7268")];
  },
  container: () => [
    put(box(6, 2.5, 2.5, 0), [0, 1.3, 0], "#ffffff"),
    ...Array.from({ length: 15 }, (_, k) =>
      put(box(0.16, 2.2, 2.56, 0), [-2.8 + k * 0.4, 1.3, 0], "#d0d0d0"),
    ),
    ...[-0.6, 0.6].map((z) =>
      put(box(0.06, 2.1, 0.08, 0), [3.03, 1.3, z], "#8a8a8a"),
    ),
  ],
  crane: () => [
    ...[-1.4, 1.4].flatMap((x) =>
      [-1.4, 1.4].map((z) =>
        put(box(0.35, 22, 0.35, 0), [x, 11, z], "#e0a020"),
      ),
    ),
    ...Array.from({ length: 10 }, (_, k) =>
      put(
        box(4, 0.14, 0.14, 0),
        [0, 1.6 + k * 2.1, k % 2 === 0 ? 1.4 : -1.4],
        "#e0a020",
        0,
        [0, 0, k % 2 === 0 ? 0.6 : -0.6],
      ),
    ),
    put(box(2.4, 2, 2.4), [0, 23, 0], "#e8e0d0"),
    put(box(24, 0.9, 0.9, 0), [-7, 24.8, 0], "#e0a020"),
    put(box(3, 2, 2), [7, 24.4, 0], "#5a5a60"),
    put(box(0.06, 14, 0.06, 0), [-15, 17.4, 0], iron),
    put(box(1.4, 0.7, 1.4), [-15, 10.2, 0], "#c04030"),
    put(ball(0.35), [0, 26, 0], "#ff4a3a", 3),
  ],
  hay: () => [
    put(tube(0.75, 0.75, 1.2, 18), [0, 0.75, 0], "#c9a04a", 0, [
      0,
      0,
      Math.PI / 2,
    ]),
    ...[-0.3, 0.3].map((x) =>
      put(new TorusGeometry(0.76, 0.02, 4, 18), [x, 0.75, 0], "#8a6a2a", 0, [
        0,
        Math.PI / 2,
        0,
      ]),
    ),
  ],
  lamp: () => [
    put(tube(0.16, 0.2, 0.35), [0, 0.17, 0], iron),
    put(tube(0.05, 0.08, 4.2), [0, 2.2, 0], iron),
    put(
      new TorusGeometry(0.32, 0.035, 6, 12, Math.PI),
      [0, 4.25, 0.32],
      iron,
      0,
      [0, Math.PI / 2, 0],
    ),
    put(new ConeGeometry(0.3, 0.22, 14, 1, true), [0, 4.2, 0.64], iron),
    put(ball(0.17), [0, 4.06, 0.64], "#ffd9a0", 4),
  ],
  lighthouse: () => [
    ...Array.from({ length: 6 }, (_, k) =>
      put(
        tube(2.2 - (k + 1) * 0.2, 2.2 - k * 0.2, 3, 24),
        [0, 1.5 + k * 3, 0],
        k % 2 === 0 ? "#f0eae0" : "#c0342c",
      ),
    ),
    put(tube(1.7, 1.7, 0.25, 24), [0, 18.1, 0], iron),
    put(new TorusGeometry(1.62, 0.04, 6, 24), [0, 19, 0], iron, 0, [
      Math.PI / 2,
      0,
      0,
    ]),
    put(tube(0.7, 0.7, 1.8, 16), [0, 19.1, 0], "#ffe9b0", 5),
    put(new ConeGeometry(1.1, 1.3, 20), [0, 20.7, 0], "#c0342c"),
    put(box(0.9, 1.9, 0.2), [0, 0.95, 2.1], "#5a3a2a"),
    ...[5, 10, 14].map((y, k) =>
      put(box(0.5, 0.8, 0.2), [0, y, 1.93 - k * 0.27], "#ffd9a0", 1.6),
    ),
  ],
  parasol: () => [
    put(tube(0.03, 0.03, 2.3, 6), [0, 1.15, 0], "#e8e0d0"),
    ...Array.from({ length: 8 }, (_, k) => {
      const wedge = new ConeGeometry(
        1.45,
        0.5,
        3,
        1,
        true,
        (k * Math.PI) / 4,
        Math.PI / 4,
      );
      return put(wedge, [0, 2.2, 0], k % 2 === 0 ? "#ffffff" : "#e84a5a");
    }),
    put(box(0.8, 0.03, 1.8), [0.9, 0.04, 0.3], "#3fb4c8"),
    put(box(0.8, 0.035, 0.25), [0.9, 0.04, 0.9], "#f2e0b0"),
    put(box(0.45, 0.32, 0.32), [-0.7, 0.18, 0.2], "#e8a030"),
  ],
  planter: () => [
    put(tube(0.68, 0.52, 0.6, 16), [0, 0.3, 0], "#b0a498"),
    put(tube(0.6, 0.6, 0.1, 16), [0, 0.58, 0], "#3a2a1e"),
    ...Array.from({ length: 22 }, (_, k) => {
      const turn = k * 2.4;
      const far = 0.52 * Math.sqrt((k + 0.5) / 22);
      const flower = k % 3 === 0;
      return put(
        ball(flower ? 0.09 : 0.15),
        [
          Math.cos(turn) * far,
          0.7 + scatter(k, 81) * 0.2 + (flower ? 0.1 : 0),
          Math.sin(turn) * far,
        ],
        flower
          ? (["#ff7ab0", "#f2c74a", "#c9b6ff"][
              k % 9 === 0 ? 0 : k % 2 === 0 ? 1 : 2
            ] ?? "#ff7ab0")
          : "#3f7a34",
      );
    }),
  ],
  stall: () => [
    put(box(2.7, 0.9, 1.1), [0, 0.45, 0.1], wood),
    put(box(2.8, 0.07, 1.25), [0, 0.93, 0.12], "#c9a070"),
    ...[-1.3, 1.3].flatMap((x) =>
      [-0.7, 0.65].map((z) =>
        put(tube(0.04, 0.04, 2.4, 6), [x, 1.2, z], "#e8e0d0"),
      ),
    ),
    ...Array.from({ length: 7 }, (_, k) =>
      put(
        box(0.44, 0.05, 2),
        [-1.32 + k * 0.44, 2.5, 0.1],
        k % 2 === 0 ? "#ffffff" : "#e0862a",
        0,
        [0.28, 0, 0],
      ),
    ),
    ...Array.from({ length: 18 }, (_, k) =>
      put(
        ball(0.11),
        [-1.1 + (k % 6) * 0.42, 1.05, 0.45 - Math.floor(k / 6) * 0.24],
        ["#e84a3a", "#f2a030", "#7ab83a"][Math.floor(k / 2) % 3] ?? "#e84a3a",
      ),
    ),
    put(ball(0.09), [0, 2.2, 0.5], "#ffd9a0", 3.5),
  ],
  stone: () => {
    const slab = new RoundedBoxGeometry(0.9, 3.4, 0.55, 3, 0.2);
    const at = slab.getAttribute("position");
    for (let i = 0; i < at.count; i += 1) {
      const y = at.getY(i);
      const much =
        1 - (y + 1.7) * 0.07 + 0.06 * Math.sin(y * 5 + at.getZ(i) * 4);
      at.setXYZ(i, at.getX(i) * much, y, at.getZ(i) * much);
    }
    slab.computeVertexNormals();
    return [
      put(slab, [0, 1.5, 0], "#8a857c"),
      put(new TorusGeometry(0.2, 0.025, 6, 20), [0, 2.1, 0.24], "#7ff0e0", 2.4),
    ];
  },
  windmill: () => [
    put(tube(0.28, 0.6, 18, 14), [0, 9, 0], "#eef0f2"),
    put(box(0.9, 0.9, 2), [0, 18.2, 0.2], "#dfe2e6"),
    put(ball(0.18), [0, 18.8, -0.6], "#ff4a3a", 3),
  ],
};

const joined = (pieces: readonly BufferGeometry[]): BufferGeometry =>
  mergeGeometries([...pieces]);
export const thingShape = (kind: ShapeName): BufferGeometry =>
  joined(shapes[kind]());

// A windmill's three sails about their middle, to turn.
export const sails = (): BufferGeometry =>
  joined([
    put(ball(0.4), [0, 0, 0], "#dfe2e6"),
    ...[0, 1, 2].map((k) => {
      const sail = box(0.55, 7.2, 0.09);
      const at = sail.getAttribute("position");
      for (let i = 0; i < at.count; i += 1)
        at.setX(i, at.getX(i) * (1 - (at.getY(i) + 3.6) * 0.1));
      sail.translate(0, 3.8, 0);
      return put(sail, [0, 0, 0], "#f4f6f8", 0, [0, 0, (k * Math.PI * 2) / 3]);
    }),
  ]);
