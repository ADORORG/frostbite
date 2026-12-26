import {
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  FloatType,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NearestFilter,
  Quaternion,
  RGBADepthPacking,
  RGBAFormat,
  Sphere,
  Vector3,
} from "three";

import baked from "../world/data/cave.json" with { type: "json" };
import { surfacing } from "../world/stone.ts";

// The ceiling of the Crossing, broken in Blender: a slab of rock cut into stones that fit one another exactly. Those in the middle were let
// go there as real weights, in lumps that hold together till they hit the floor and burst, and their fall was written down, picture by
// picture; the rest never move, and are the hole's ragged edge.
export const caveHalf = 2.2;
export const caveDeep = 0.7;
export const { frames: caveFrames } = baked;
export const cavePace = 30;

const numbers = (packed: string, bytes: 1 | 2): Int16Array | Int8Array => {
  const raw = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer;
  return bytes === 2 ? new Int16Array(raw) : new Int8Array(raw);
};
interface Packed {
  readonly at: string;
  readonly facing: string;
  readonly uv: string;
}
function unpack(parts: readonly Packed[]): BufferGeometry {
  const [at, facing, uv, piece]: number[][] = [[], [], [], []];
  parts.forEach((part, k) => {
    const places = numbers(part.at, 2);
    for (const n of places) at?.push(n / 8000);
    for (const n of numbers(part.facing, 1)) facing?.push(n / 127);
    for (const n of numbers(part.uv, 2)) uv?.push(n / 16_000);
    for (let i = 0; i < places.length; i += 3) piece?.push(k);
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at ?? [], 3));
  shape.setAttribute("normal", new Float32BufferAttribute(facing ?? [], 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv ?? [], 2));
  shape.setAttribute("piece", new Float32BufferAttribute(piece ?? [], 1));
  return shape;
}

const ceilingStone = (): MeshStandardMaterial =>
  new MeshStandardMaterial({ ...surfacing("wall"), color: "#6a716d" });

// What stays up: the hole's edge. Its face is at y = 0 and it goes up from there.
export function caveEdge(look: MeshStandardMaterial = ceilingStone()): Mesh {
  const edge = new Mesh(unpack([baked.edge]), look);
  edge.receiveShadow = true;
  return edge;
}

const held = `
attribute float piece;
uniform sampler2D places;
vec3 turned(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
const place = `
  vec4 turn_ = texelFetch(places, ivec2(1, int(piece + 0.5)), 0);
  vec3 at_ = texelFetch(places, ivec2(0, int(piece + 0.5)), 0).xyz;`;

export interface CaveFall {
  readonly mesh: Mesh;
  readonly count: number;
  // How big each piece is, from its middle, metres.
  readonly wide: readonly number[];
  // When each piece reaches the floor, seconds after the ceiling lets go (null for one that lands on another).
  readonly lands: readonly (number | null)[];
  // Where a piece is now.
  readonly at: (piece: number, to: Vector3) => Vector3;
  // Puts every piece where it was `s` seconds after the ceiling let go, moved on by `pushed` (x and z of each) since.
  pose(s: number, pushed: Float32Array): void;
}

export function caveFall(): CaveFall {
  const count = baked.pieces.length;
  const paths = baked.pieces.map(({ path }) => numbers(path, 2));
  const data = new Float32Array(count * 8);
  const places = new DataTexture(data, 2, count, RGBAFormat, FloatType);
  places.minFilter = NearestFilter;
  places.magFilter = NearestFilter;
  const look = ceilingStone();
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  for (const material of [look, depth])
    material.onBeforeCompile = (shader) => {
      shader.uniforms["places"] = { value: places };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>${held}`)
        .replace(
          "#include <beginnormal_vertex>",
          `${place}
  vec3 objectNormal = turned(turn_, normal);
#ifdef USE_TANGENT
  vec3 objectTangent = vec3(tangent.xyz);
#endif`,
        )
        .replace(
          "#include <begin_vertex>",
          material === look
            ? "vec3 transformed = turned(turn_, position) + at_;"
            : `${place}\n  vec3 transformed = turned(turn_, position) + at_;`,
        );
    };
  const mesh = new Mesh(unpack(baked.pieces), look);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.geometry.boundingSphere = new Sphere(new Vector3(0, -3, 0), 8);
  const from = new Quaternion();
  const to = new Quaternion();
  const roll = new Quaternion();
  const read = (path: ArrayLike<number>, i: number): number => path[i] ?? 0;
  return {
    at: (piece, spot) => spot.fromArray(data, piece * 8),
    count,
    lands: baked.pieces.map(({ lands }) =>
      lands < 0 ? null : lands / cavePace,
    ),
    mesh,
    wide: baked.pieces.map(({ at }) => {
      const places = numbers(at, 2);
      let far = 0;
      for (let i = 0; i + 2 < places.length; i += 3)
        far = Math.max(
          far,
          Math.hypot(places[i] ?? 0, places[i + 1] ?? 0, places[i + 2] ?? 0),
        );
      return far / 8000;
    }),
    pose(s, pushed) {
      const frame = Math.max(0, Math.min(caveFrames - 1.001, s * cavePace));
      const a = Math.floor(frame);
      const f = frame - a;
      paths.forEach((path, k) => {
        const [i, j] = [a * 7, (a + 1) * 7];
        from
          .set(
            read(path, i + 3),
            read(path, i + 4),
            read(path, i + 5),
            read(path, i + 6),
          )
          .normalize();
        to.set(
          read(path, j + 3),
          read(path, j + 4),
          read(path, j + 5),
          read(path, j + 6),
        ).normalize();
        from.slerp(to, f);
        const [px, pz] = [pushed[k * 2] ?? 0, pushed[k * 2 + 1] ?? 0];
        const far = Math.hypot(px, pz);
        // Pushed along, a stone rolls.
        if (far > 1e-4)
          from.premultiply(
            roll.set(
              (pz / far) * Math.sin(far * 1.6),
              0,
              (-px / far) * Math.sin(far * 1.6),
              Math.cos(far * 1.6),
            ),
          );
        for (let n = 0; n < 3; n += 1)
          data[k * 8 + n] =
            (read(path, i + n) * (1 - f) + read(path, j + n) * f) / 4000;
        data[k * 8] = (data[k * 8] ?? 0) + px;
        data[k * 8 + 2] = (data[k * 8 + 2] ?? 0) + pz;
        from.toArray(data, k * 8 + 4);
      });
      places.needsUpdate = true;
    },
  };
}

// Light in the cracks before it breaks, and on them as it goes: thin and bright where two stones meet, out from the middle as `far`
// (metres) grows.
export function caveCracks(): {
  readonly mesh: Mesh;
  readonly show: (far: number, bright: number) => void;
} {
  const lines = numbers(baked.cracks, 2);
  const at: number[] = [];
  for (let i = 0; i + 3 < lines.length; i += 4) {
    const [x0 = 0, z0 = 0, x1 = 0, z1 = 0] = Array.from(
      lines.subarray(i, i + 4),
      (n) => n / 8000,
    );
    const long = Math.hypot(x1 - x0, z1 - z0) || 1;
    // No two cracks as wide as each other.
    const thick = 0.0015 + 0.0075 * Math.abs(Math.sin(i * 12.9 + x0 * 7)) ** 2;
    const [nx, nz] = [(-(z1 - z0) / long) * thick, ((x1 - x0) / long) * thick];
    const corners = [
      [x0 - nx, z0 - nz],
      [x1 - nx, z1 - nz],
      [x1 + nx, z1 + nz],
      [x0 + nx, z0 + nz],
    ];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [x = 0, z = 0] = corners[k] ?? [];
      at.push(x, -0.012, z);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute(
    "position",
    new Float32BufferAttribute(at, 3).setUsage(DynamicDrawUsage),
  );
  const reach = { value: 0 };
  const light = { value: 0 };
  const look = new MeshBasicMaterial({
    color: new Color("#ffb765"),
    side: 2,
    transparent: true,
  });
  look.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { light, reach });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vFlat;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n  vFlat = position.xz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vFlat;\nuniform float reach;\nuniform float light;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  float edge_ = reach - length(vFlat) - 0.25 * sin(atan(vFlat.y, vFlat.x) * 5.0);
  if (edge_ < 0.0) discard;
  float worn_ = 0.5 + 0.5 * sin(vFlat.x * 9.0 + 3.0 * sin(vFlat.y * 7.0)) * cos(vFlat.y * 11.0);
  if (worn_ < 0.16) discard;
  diffuseColor.rgb *= light * (0.25 + worn_ + 1.6 * exp(-edge_ * 6.0));`,
      );
  };
  const mesh = new Mesh(shape, look);
  mesh.frustumCulled = false;
  return {
    mesh,
    show(far, bright) {
      mesh.visible = far > 0 && bright > 0.01;
      reach.value = far;
      light.value = bright;
    },
  };
}
