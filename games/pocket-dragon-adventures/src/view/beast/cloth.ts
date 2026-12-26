import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  type InterleavedBufferAttribute,
  Matrix4,
  MeshStandardMaterial,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { addHolo, type HoloUniforms } from "./holo.ts";

// Clothes cut from the dragon's own skin: the body's triangles in a region (chosen by where their points sit at rest and which bone moves
// them most, with a ring to spare) are lifted off the skin by a little, so the cloth is the shape of the dragon and moves with exactly
// the same bones. Its true edges (a collar, a hem, sleeves, the open front of a shirt, the edges of a band) are then cut in the shader
// from where each point sat at rest, so they are smooth curves rather than the jagged edges of whole triangles. Each point carries how
// freely it moves (`flow`: nothing at the shoulders and collar, most at the hem and the open edges), which the shader turns into the
// cloth lifting and rippling in the wind.
export interface ClothPoint {
  readonly at: Vector3;
  readonly bone: string;
}

export interface ClothCut {
  // Whether a point of the skin is in the cloth (a triangle with any such point is kept whole).
  readonly keep: (point: ClothPoint) => boolean;
  // How far off the skin, and how freely it moves (0 to 1), at a point.
  readonly lift: (at: Vector3) => number;
  readonly flow: (at: Vector3) => number;
}

export interface ClothLook {
  // Where the cloth ends: a condition on `at` (the point's place at rest, in the model's frame, metres) for leaving it out.
  readonly trim?: string;
  readonly colour: string;
  readonly fleck: string;
  // How many sparkles across the texture's width (0 for plain cloth), and how many stripes a metre down it (none when not given).
  readonly sparkles: number;
  readonly stripes?: number;
}

export interface Weather {
  readonly time: { value: number };
  readonly wind: { value: number };
}

export const createWeather = (): Weather => ({
  time: { value: 0 },
  wind: { value: 0 },
});

// The transform from the skin's stored points to the model's frame at rest (the models' points are stored packed small).
export function restMatrix(body: SkinnedMesh): Matrix4 {
  const bone = body.skeleton.bones[0];
  const inverse = body.skeleton.boneInverses[0];
  if (bone === undefined || inverse === undefined) return new Matrix4();
  bone.updateWorldMatrix(true, false);
  return new Matrix4().multiplyMatrices(bone.matrixWorld, inverse);
}

// The bone that moves a point most.
export function boneOf(
  joints: BufferAttribute | InterleavedBufferAttribute,
  weights: BufferAttribute | InterleavedBufferAttribute,
  i: number,
): number {
  let bone = 0;
  let most = -1;
  for (let k = 0; k < 4; k += 1) {
    const weight = weights.getComponent(i, k);
    if (weight > most) {
      most = weight;
      bone = joints.getComponent(i, k);
    }
  }
  return bone;
}

const point = new Vector3();
const normal = new Vector3();

interface Built {
  at: number[];
  flow: number[];
  joints: number[];
  normal: number[];
  position: number[];
  uv: number[];
  weights: number[];
}

export function cutCloth(
  body: SkinnedMesh,
  cut: ClothCut,
): BufferGeometry | null {
  const geometry = body.geometry;
  const position = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  const joints = geometry.getAttribute("skinIndex");
  const weights = geometry.getAttribute("skinWeight");
  const index = geometry.getIndex();
  if (index === null) return null;
  const toModel = restMatrix(body);
  const toSkin = toModel.clone().invert();
  const scale = new Vector3().setFromMatrixScale(toModel).x;
  const turn = new Matrix4().extractRotation(toModel);
  const names = body.skeleton.bones.map((bone) => bone.name);
  const rest: Vector3[] = [];
  const wanted = new Uint8Array(position.count);
  for (let i = 0; i < position.count; i += 1) {
    const at = new Vector3()
      .fromBufferAttribute(position, i)
      .applyMatrix4(toModel);
    rest.push(at);
    const bone = names[boneOf(joints, weights, i)] ?? "";
    if (cut.keep({ at, bone })) wanted[i] = 1;
  }
  const corner = (t: number): number => index.getX(t);
  const kept = new Int32Array(position.count).fill(-1);
  for (let t = 0; t < index.count; t += 3) {
    const three = [corner(t), corner(t + 1), corner(t + 2)];
    if (three.some((v) => wanted[v] === 1)) for (const v of three) kept[v] = -2;
  }
  const out: Built = {
    at: [],
    flow: [],
    joints: [],
    normal: [],
    position: [],
    uv: [],
    weights: [],
  };
  for (let i = 0; i < position.count; i += 1) {
    const at = rest[i];
    if (kept[i] !== -2 || at === undefined) continue;
    kept[i] = out.position.length / 3;
    out.at.push(at.x, at.y, at.z);
    normal.fromBufferAttribute(normals, i).applyMatrix4(turn).normalize();
    point.copy(at).addScaledVector(normal, cut.lift(at)).applyMatrix4(toSkin);
    out.position.push(point.x, point.y, point.z);
    normal.fromBufferAttribute(normals, i);
    out.normal.push(normal.x, normal.y, normal.z);
    out.uv.push(uv.getX(i), uv.getY(i));
    for (let k = 0; k < 4; k += 1) {
      out.joints.push(joints.getComponent(i, k));
      out.weights.push(weights.getComponent(i, k));
    }
    out.flow.push(cut.flow(at) / Math.max(1e-6, scale));
  }
  const triangles: number[] = [];
  for (let t = 0; t < index.count; t += 3) {
    const three = [corner(t), corner(t + 1), corner(t + 2)].map(
      (v) => kept[v] ?? -1,
    );
    if (three.every((v) => v >= 0)) triangles.push(...three);
  }
  if (triangles.length === 0) return null;
  const cloth = new BufferGeometry();
  cloth.setAttribute("position", new Float32BufferAttribute(out.position, 3));
  cloth.setAttribute("normal", new Float32BufferAttribute(out.normal, 3));
  cloth.setAttribute("uv", new Float32BufferAttribute(out.uv, 2));
  cloth.setAttribute("skinIndex", new Uint16BufferAttribute(out.joints, 4));
  cloth.setAttribute("skinWeight", new Float32BufferAttribute(out.weights, 4));
  cloth.setAttribute("flow", new Float32BufferAttribute(out.flow, 1));
  cloth.setAttribute("clothAt", new Float32BufferAttribute(out.at, 3));
  cloth.setIndex(triangles);
  return cloth;
}

const vertexHead = `#include <common>
attribute float flow;
attribute vec3 clothAt;
uniform float clothTime;
uniform float clothWind;
varying vec2 vClothUv;
varying vec3 vClothAt;`;

const vertexBody = `#include <begin_vertex>
vClothUv = uv;
vClothAt = clothAt;
float clothWave = sin(clothTime * 6.0 + position.y * 31.0 + position.x * 17.0) * 0.6 + sin(clothTime * 9.7 + position.z * 23.0) * 0.4;
transformed += (vec3(0.0, 0.25, -1.0) * (0.35 + 0.65 * clothWind) + objectNormal * 0.35) * flow * (0.004 + 0.003 * clothWave);`;

const fragmentHead = `#include <common>
uniform vec3 clothFleck;
uniform float clothSparkles;
uniform float clothStripes;
varying vec2 vClothUv;
varying vec3 vClothAt;`;

const fragmentBody = (
  trim: string,
): string => `vec4 diffuseColor = vec4( diffuse, opacity );
vec3 at = vClothAt;
if (${trim}) discard;
if (clothSparkles > 0.0) {
  vec2 clothCell = vClothUv * clothSparkles;
  vec2 clothSpot = fract(clothCell) - 0.5;
  float clothSeed = fract(sin(dot(floor(clothCell), vec2(12.9898, 78.233))) * 43758.5453);
  float clothStar = max(0.0, 1.0 - (abs(clothSpot.x) * abs(clothSpot.y) * 900.0 + length(clothSpot) * 4.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, clothFleck, step(0.55, clothSeed) * clamp(clothStar, 0.0, 1.0));
}
if (clothStripes > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, clothFleck, step(0.5, fract(at.y * clothStripes)));
diffuseColor.rgb *= 1.0 + sin(vClothUv.x * 1400.0) * sin(vClothUv.y * 1400.0) * 0.04;`;

// The cloth's material: a soft weave, sparkles printed on it, its edges cut, and the wind lifting it where it is free.
export function clothMaterial(
  look: ClothLook,
  weather: Weather,
  holo: HoloUniforms,
): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: new Color(look.colour),
    roughness: 0.92,
    side: DoubleSide,
  });
  const trim = look.trim ?? "false";
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.clothTime = weather.time;
    shader.uniforms.clothWind = weather.wind;
    shader.uniforms.clothFleck = { value: new Color(look.fleck) };
    shader.uniforms.clothSparkles = { value: look.sparkles };
    shader.uniforms.clothStripes = { value: look.stripes ?? 0 };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", vertexHead)
      .replace("#include <begin_vertex>", vertexBody);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", fragmentHead)
      .replace(
        "vec4 diffuseColor = vec4( diffuse, opacity );",
        fragmentBody(trim),
      );
    addHolo(shader, holo);
  };
  material.customProgramCacheKey = () =>
    `cloth-${String(look.sparkles)}-${String(look.stripes ?? 0)}-${trim}`;
  return material;
}

// Cloth as a mesh on the dragon: the body's skeleton and place, its own material.
export function wear(
  body: SkinnedMesh,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
): SkinnedMesh {
  const cloth = new SkinnedMesh(geometry, material);
  cloth.name = "Cloth";
  cloth.position.copy(body.position);
  cloth.quaternion.copy(body.quaternion);
  cloth.scale.copy(body.scale);
  cloth.bind(body.skeleton, body.bindMatrix);
  cloth.frustumCulled = false;
  cloth.castShadow = body.castShadow;
  body.parent?.add(cloth);
  return cloth;
}
