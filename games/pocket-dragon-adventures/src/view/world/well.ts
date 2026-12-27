import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  QuadraticBezierCurve3,
  Quaternion,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from "three";

import { ease } from "../beast/stance.ts";
import { readModels } from "../treasures/load.ts";
import { dressed, gemLook, treasureClock } from "../treasures/looks.ts";
import baked from "./data/well.json" with { type: "json" };
import { labLook } from "./lab.ts";

// The plasma well, modelled in Blender: three little stone dragons, wound up out of its foot and over its lip, breathe plasma into a bowl
// like an open flower, where it turns and turns; and over it floats a star of crystal, with splinters of light going round it. Taken, the star
// goes up in a streak of light, the bowl goes dark, and the well sinks away.
export interface Well {
  readonly group: Group;
  // `taken` is whether the dragon has had it.
  update(time: number, taken: boolean): void;
}

// How high its plasma stands and its star floats (metres), and how long it takes to go (seconds).
const brim = 0.468;
const floats = 0.9;
const leaving = 1.5;
const shardCount = 18;

const noise = `
uniform float lit;
float speck(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float flake(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(speck(i), speck(i + vec3(1, 0, 0)), f.x), mix(speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), f.x), mix(speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

// Old polished stone, veined, with the light of the pool on whatever looks at it.
const stone = `
{
  float grain_ = flake(vOwn * 26.0) * 0.5 + flake(vOwn * 70.0) * 0.3 + flake(vOwn * 190.0) * 0.2;
  float vein = 1.0 - smoothstep(0.0, 0.05, abs(flake(vOwn * 9.0 + grain_ * 0.6) - 0.5));
  diffuseColor.rgb = vColor.rgb * (0.45 + 0.6 * grain_) + vec3(0.10, 0.16, 0.22) * vein * 0.6;
  diffuseColor.a = 1.0;
  roughnessFactor = clamp(0.34 + 0.4 * grain_, 0.05, 1.0);
  vec3 toPool = vec3(0.0, 0.56, 0.0) - vOwn;
  float far_ = length(toPool);
  vec3 face_ = normalize(cross(dFdx(vOwn), dFdy(vOwn)));
  float seen = abs(dot(face_, toPool / max(far_, 0.001))) * smoothstep(0.40, 0.52, vOwn.y);
  float inside = (1.0 - smoothstep(0.36, 0.45, length(vOwn.xz))) * smoothstep(0.34, 0.38, vOwn.y);
  float lean = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
  float ripple_ = 0.7 + 0.3 * sin(treasureTime * 2.3 + vOwn.x * 19.0 + vOwn.z * 23.0);
  totalEmissiveRadiance += diffuseColor.rgb * (0.06 + 0.30 * pow(max(lean, 0.0), 2.5));
  totalEmissiveRadiance += lit * ripple_ * vec3(0.12, 0.45, 0.80) * (0.22 * inside + 0.20 * seen * exp(-far_ * 2.2));
}`;

// Plasma going round and down in the bowl: arms of light drawn in to a white heart, and rings going out from where each dragon's breath falls.
const pool = `
{
  vec2 q = vOwn.xy / 0.41;
  float far_ = length(q);
  float round_ = atan(q.y, q.x);
  float pull = round_ * 3.0 + 5.5 * log(far_ + 0.08) + treasureTime * 1.6;
  float cloud = flake(vec3(q * 4.0 + vec2(cos(treasureTime * 0.4), sin(treasureTime * 0.4)), treasureTime * 0.35));
  float arms = pow(max(0.5 + 0.5 * sin(pull + cloud * 3.2), 0.0), 1.8);
  float rings = 0.0;
  for (int k = 0; k < 3; k += 1) {
    float a = float(k) * 2.0944;
    float off = length(q - vec2(cos(a), sin(a)) * 0.42);
    rings += pow(max(0.5 + 0.5 * sin(off * 46.0 - treasureTime * 7.0), 0.0), 6.0) * exp(-off * 7.0) + 0.8 * exp(-off * off * 90.0);
  }
  vec3 deep = mix(vec3(0.10, 0.03, 0.42), vec3(0.05, 0.55, 1.0), arms * 0.75 + 0.25 * cloud);
  deep = mix(deep, vec3(0.85, 0.35, 1.0), 0.45 * pow(abs(cloud), 2.0) * (1.0 - arms));
  float heart = exp(-far_ * far_ * 16.0);
  float shore = smoothstep(0.86, 1.0, far_ + 0.05 * sin(round_ * 16.0 + treasureTime * 2.0));
  diffuseColor = vec4(deep * 0.12, 1.0);
  totalEmissiveRadiance += (0.12 + 0.88 * lit) * (deep * (0.20 + 0.75 * arms * arms) + vec3(0.55, 0.88, 1.0) * (0.42 * heart + 0.34 * rings + 0.22 * shore));
}`;

const glowing = {
  blending: AdditiveBlending,
  depthWrite: false,
  side: DoubleSide,
  transparent: true,
} as const;
const passing = `
varying vec2 vAlong;
void main() { vAlong = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export function createWell(): Well {
  const group = new Group();
  group.name = "plasma-well";
  const lit = { value: 1 };
  const rock = dressed(
    new MeshStandardMaterial({ envMapIntensity: 1.5, vertexColors: true }),
    stone,
    { lit },
    noise,
  );
  const star = new Group();
  void readModels(baked.well, (name): Material | null =>
    name === "LB_Stone" ? rock : labLook(name),
  ).then((models) => {
    const [bowl, crystal] = [models.get("Well"), models.get("WellStar")];
    if (bowl === undefined || crystal === undefined) return;
    bowl.traverse((part) => {
      part.castShadow = part instanceof Mesh;
      part.receiveShadow = part instanceof Mesh;
    });
    group.add(bowl);
    star.add(crystal);
  });
  const water = new Mesh(
    new CircleGeometry(0.41, 56),
    dressed(
      new MeshStandardMaterial({ roughness: 0.12 }),
      pool,
      { lit },
      noise,
    ),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = brim;
  // The breath of each dragon, from its jaws down into the bowl.
  const breath = new ShaderMaterial({
    ...glowing,
    fragmentShader: `
varying vec2 vAlong; uniform float time; uniform float lit;
void main() {
  float run = 0.55 + 0.45 * sin(vAlong.x * 30.0 - time * 13.0 + sin(vAlong.y * 12.566) * 1.4);
  vec3 tint = mix(vec3(0.85, 0.97, 1.0), vec3(0.20, 0.62, 1.0), vAlong.x);
  gl_FragColor = vec4(tint * run * lit * (0.50 - 0.2 * vAlong.x), 1.0);
}`,
    uniforms: { lit, time: treasureClock },
    vertexShader: passing,
  });
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * Math.PI * 2;
    // (The model's own y goes into the page once it lies down.)
    const out = (r: number, y: number) =>
      new Vector3(Math.cos(a) * r, y, -Math.sin(a) * r);
    group.add(
      new Mesh(
        new TubeGeometry(
          new QuadraticBezierCurve3(
            out(0.31, 0.69),
            out(0.2, 0.66),
            out(0.172, brim),
          ),
          14,
          0.014,
          8,
        ),
        breath,
      ),
    );
  }
  // Light standing up out of it.
  const shaft = new Mesh(
    new CylinderGeometry(0.46, 0.3, 1.15, 40, 1, true).translate(0, 0.575, 0),
    new ShaderMaterial({
      ...glowing,
      fragmentShader: `
varying vec2 vAlong; uniform float time; uniform float lit;
void main() {
  float ray = pow(max(0.5 + 0.5 * sin(vAlong.x * 100.53 + time * 0.7), 0.0), 3.0) * 0.5 + pow(abs(0.5 + 0.5 * sin(vAlong.x * 43.98 - time * 0.5)), 2.0) * 0.5;
  gl_FragColor = vec4(mix(vec3(0.25, 0.75, 1.0), vec3(0.65, 0.35, 1.0), vAlong.y) * ray * pow(max(0.0, 1.0 - vAlong.y), 1.8) * 0.17 * lit, 1.0);
}`,
      uniforms: { lit, time: treasureClock },
      vertexShader: passing,
    }),
  );
  shaft.position.y = brim;
  const shards = new InstancedMesh(
    new OctahedronGeometry(0.016).scale(0.7, 1.7, 0.7).toNonIndexed(),
    gemLook(true),
    shardCount,
  );
  shards.instanceMatrix.setUsage(DynamicDrawUsage);
  shards.frustumCulled = false;
  group.add(water, shaft, star, shards);
  const matrix = new Matrix4();
  const at = new Vector3();
  const big = new Vector3();
  const spin = new Quaternion();
  const axis = new Vector3(0.4, 1, 0.2).normalize();
  let first = true;
  let takenAt: number | null = null;
  return {
    group,
    update(time, taken) {
      if (taken && takenAt === null) takenAt = first ? time - leaving : time;
      if (!taken) takenAt = null;
      first = false;
      const t = takenAt === null ? 0 : (time - takenAt) / leaving;
      group.visible = t < 1;
      if (!group.visible) return;
      const flown = ease(t / 0.45);
      const sunk = ease((t - 0.4) / 0.6);
      lit.value = 1 - ease(t / 0.5);
      group.children.forEach((part) => {
        if (
          part !== star &&
          part !== shards &&
          part !== water &&
          part !== shaft
        )
          part.position.y = -1 * sunk;
      });
      water.position.y = brim - sunk;
      star.position.y =
        floats + 0.03 * Math.sin(time * 1.7) + 2.6 * flown * flown;
      star.rotation.y = time * 0.7 + flown * 8;
      star.scale.set(1 - 0.75 * flown, 1 + 1.2 * flown, 1 - 0.75 * flown);
      star.visible = flown < 1;
      for (let k = 0; k < shardCount; k += 1) {
        const a =
          (k / shardCount) * Math.PI * 2 + time * (k % 2 === 0 ? 0.9 : 1.2);
        const wide = 0.26 + 0.05 * (k % 3) + 0.5 * flown;
        at.set(
          Math.cos(a) * wide,
          floats +
            0.07 * Math.sin(a * 2 + k) +
            0.05 * Math.sin(time * 1.3 + k * 2.1) +
            1.4 * flown,
          Math.sin(a) * wide,
        );
        spin.setFromAxisAngle(axis, time * 2 + k);
        big.setScalar((0.7 + 0.25 * (k % 4)) * (1 - flown));
        shards.setMatrixAt(k, matrix.compose(at, spin, big));
      }
      shards.instanceMatrix.needsUpdate = true;
    },
  };
}
export const wellColour = new Color("#5ab8ff");
