import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  MeshStandardMaterial,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { seeded, splitShape } from "../land/shapes.ts";
import { noiseCode, grain, shaderTime, wake } from "../shaders.ts";

// The shapes of everything small in the game, made in code: what is collected, what it waits in, and what is thrown.
const joined = (parts: BufferGeometry[]): BufferGeometry => {
  const plain = parts.map((part) => {
    const whole = part.index === null ? part : part.toNonIndexed();
    whole.deleteAttribute("uv");
    return whole;
  });
  return mergeGeometries(plain) ?? new IcosahedronGeometry(0.2, 1);
};

// A crystal as it grows: a six-sided column with a point at each end.
const column = (wide: number, tall: number, point: number): BufferGeometry =>
  joined([
    new CylinderGeometry(wide, wide * 0.86, tall, 6),
    new ConeGeometry(wide, point, 6).translate(0, tall / 2 + point / 2, 0),
    new ConeGeometry(wide * 0.86, point * 0.5, 6)
      .rotateX(Math.PI)
      .translate(0, -tall / 2 - point * 0.25, 0),
  ]);

export const crystalShape = (): BufferGeometry =>
  joined([
    column(0.13, 0.34, 0.22).translate(0, 0.02, 0),
    column(0.075, 0.2, 0.14).rotateZ(-0.5).translate(0.14, -0.08, 0.03),
    column(0.065, 0.18, 0.12)
      .rotateZ(0.55)
      .rotateY(0.9)
      .translate(-0.11, -0.1, 0.06),
    column(0.05, 0.12, 0.1).rotateX(-0.6).translate(0.02, -0.12, -0.12),
  ]);

export function eggShape(): BufferGeometry {
  const profile = Array.from({ length: 19 }, (_, k) => {
    const a = (k / 18) * Math.PI;
    return new Vector2(
      Math.sin(a) * 0.24 * (1 - 0.14 * Math.cos(a) * -1),
      -Math.cos(a) * 0.32 + 0.3,
    );
  });
  const shape = new LatheGeometry(profile, 28);
  shape.deleteAttribute("uv");
  return shape;
}

export const nestShape = (): BufferGeometry =>
  joined(
    Array.from({ length: 11 }, (_, k) => {
      const a = (k / 11) * Math.PI * 2;
      return new IcosahedronGeometry(0.13 + 0.03 * (k % 3), 1)
        .scale(1, 0.62, 1)
        .translate(Math.sin(a) * 0.27, 0.05, Math.cos(a) * 0.27);
    }),
  );

export const keyShape = (): BufferGeometry =>
  joined([
    new TorusGeometry(0.15, 0.042, 10, 24).translate(0, 0.2, 0),
    ...[0, 1, 2].map((k) => {
      const a = (k / 3) * Math.PI * 2;
      return new TorusGeometry(0.055, 0.028, 8, 14).translate(
        Math.sin(a) * 0.17,
        0.2 + Math.cos(a) * 0.17,
        0,
      );
    }),
    new CylinderGeometry(0.036, 0.036, 0.44, 10).translate(0, -0.16, 0),
    new CylinderGeometry(0.058, 0.058, 0.05, 10).translate(0, 0.02, 0),
    new BoxGeometry(0.15, 0.052, 0.05).translate(0.09, -0.34, 0),
    new BoxGeometry(0.11, 0.052, 0.05).translate(0.07, -0.23, 0),
  ]);

// A block of clear ice with its corners worn off, round whatever is frozen in it.
export function blockShape(): BufferGeometry {
  const shape = new BoxGeometry(1.02, 1.02, 1.02, 6, 6, 6);
  const at = shape.getAttribute("position");
  const p = new Vector3();
  const hard = new Vector3();
  for (let k = 0; k < at.count; k += 1) {
    p.fromBufferAttribute(at, k);
    hard.copy(p).clampScalar(-0.41, 0.41);
    p.sub(hard);
    if (p.lengthSq() > 0) p.setLength(0.1);
    p.add(hard);
    at.setXYZ(k, p.x, p.y + 0.51, p.z);
  }
  shape.computeVertexNormals();
  shape.deleteAttribute("uv");
  return shape;
}

export const spikeShape = (seed: number): BufferGeometry => {
  const roll = seeded(seed);
  return joined([
    new ConeGeometry(0.4, 1.7 + roll() * 0.5, 6).translate(0, 0.8, 0),
    new ConeGeometry(0.24, 1.0, 5)
      .rotateZ(-0.32 - roll() * 0.2)
      .translate(0.3, 0.38, 0.05),
    new ConeGeometry(0.2, 0.8, 5)
      .rotateZ(0.4)
      .rotateY(roll() * 2)
      .translate(-0.26, 0.28, 0.08),
  ]);
};

export const dartShape = (): BufferGeometry =>
  joined([
    new ConeGeometry(0.1, 0.62, 6).rotateX(Math.PI / 2).translate(0, 0, 0.3),
    new ConeGeometry(0.1, 0.28, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.14),
    ...[0, 1, 2].map((k) =>
      new ConeGeometry(0.05, 0.3, 4)
        .rotateX(-1.9)
        .translate(0, 0.1, -0.2)
        .rotateZ((k / 3) * Math.PI * 2),
    ),
  ]);

// A snowball that has been rolled: lumps on lumps.
export function ballShape(): BufferGeometry {
  const shape = new IcosahedronGeometry(1, 5);
  const at = shape.getAttribute("position");
  const p = new Vector3();
  const roll = seeded(11);
  const lumps = Array.from({ length: 26 }, () => ({
    tall: 0.05 + roll() * 0.07,
    way: new Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize(),
  }));
  for (let k = 0; k < at.count; k += 1) {
    p.fromBufferAttribute(at, k).normalize();
    let out = 0.95;
    for (const { tall, way } of lumps)
      out += tall * Math.max(0, p.dot(way) * 6 - 5);
    p.multiplyScalar(out);
    at.setXYZ(k, p.x, p.y, p.z);
  }
  shape.computeVertexNormals();
  shape.deleteAttribute("uv");
  return shape;
}

export const chunkShape = (): BufferGeometry => {
  const shape = splitShape(5, 1, 9);
  shape.deleteAttribute("uv");
  return shape;
};

// What small things are made of. `glass` lets light in at its edges and glows from inside; `solid` is snow, shell and wool.
export interface Matter {
  readonly colour: string;
  readonly glow?: number;
  readonly edge?: string;
  readonly rough?: number;
  readonly clear?: number;
  // Speckled like an egg, or crusted like a snowball; or fed by the sky as it wakes.
  readonly grain?: "crust" | "speckle";
  readonly woken?: boolean;
}
export function createMatter(matter: Matter): MeshStandardMaterial {
  const {
    clear = 1,
    colour,
    edge = "#dff6ff",
    glow = 0,
    grain: pattern,
    rough = 0.3,
    woken = false,
  } = matter;
  const material = new MeshStandardMaterial({
    color: colour,
    depthWrite: clear >= 1,
    opacity: clear,
    roughness: rough,
    transparent: clear < 1,
  });
  const spots =
    pattern === "speckle"
      ? "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.32, 0.86), smoothstep(0.62, 0.7, noise(vAt.xy * 17.0 + vAt.z * 13.0)) * 0.85);"
      : pattern === "crust"
        ? "diffuseColor.rgb *= 0.86 + 0.2 * noise(vAt.xy * 5.0 + vAt.z * 4.0) + 0.06 * noise(vAt.zy * 21.0);"
        : "";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uEdge: { value: new Color(edge) },
      uGrain: grain,
      uTime: shaderTime,
      uWake: wake,
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvAt = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vAt; uniform vec3 uEdge; uniform float uTime; uniform float uWake;\n${noiseCode}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${spots}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float away = clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(2)} * (0.8 + 0.2 * sin(uTime * 2.6 + vAt.y * 9.0)) * ${woken ? "(0.15 + 0.85 * uWake)" : "1.0"};
        totalEmissiveRadiance += uEdge * away * away * ${(0.25 + glow * 0.4).toFixed(2)};
        ${clear < 1 ? "diffuseColor.a = clamp(diffuseColor.a + away * away * 0.7, 0.0, 1.0);" : ""}`,
      );
  };
  material.customProgramCacheKey = () => `matter-${JSON.stringify(matter)}`;
  return material;
}

// Gives every point of a shape one colour, for shapes joined out of several things.
export function painted(shape: BufferGeometry, colour: string): BufferGeometry {
  const tint = new Color(colour);
  const many = shape.getAttribute("position").count;
  const colours = new Float32Array(many * 3);
  for (let k = 0; k < many; k += 1) tint.toArray(colours, k * 3);
  shape.setAttribute("color", new BufferAttribute(colours, 3));
  return shape;
}
