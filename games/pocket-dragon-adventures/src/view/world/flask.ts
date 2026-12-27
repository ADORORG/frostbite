import {
  Group,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector3,
} from "three";

import { readModels } from "../treasures/load.ts";
import { dressed } from "../treasures/looks.ts";
import baked from "./data/flask.json" with { type: "json" };
import { labLook } from "./lab.ts";

// The healing potion, modelled in Blender: a heart of thick old glass in a cradle of gold, a little heart on a chain at its neck, and a cork
// under a crown of gold wax. What is in it is a shape of its own that lies level however it is held, and goes down as it is drunk.
export interface Flask {
  readonly group: Group;
  readonly cork: Group;
  // How much is left in it (0 to 1).
  fill(share: number): void;
}

// Where its lip is above its foot (metres), and how high it stands with its cork in.
export const flaskLip = 0.312;

const noise = `
varying vec3 vStands; uniform float level;
float speck(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float flake(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(speck(i), speck(i + vec3(1, 0, 0)), f.x), mix(speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), f.x), mix(speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

// It turns over on itself, bubbles go up through it, and its top is a bright skin.
const drink = `
{
  float over = vStands.y - level;
  if (over > 0.0) discard;
  float lean = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
  vec3 p = vOwn * 22.0;
  float turn = flake(p * 0.6 + vec3(0.0, -treasureTime * 0.35, treasureTime * 0.2));
  float swirl = flake(p + turn * 4.0);
  vec3 rise = vec3(vStands.xz * 62.0, vStands.y * 62.0 - treasureTime * 3.4);
  vec3 in_ = fract(rise) - 0.5;
  float bubble = step(0.84, speck(floor(rise))) * (1.0 - smoothstep(0.14, 0.24, length(in_))) * smoothstep(0.08, 0.16, length(in_ + vec3(0.08, 0.0, -0.08)));
  vec3 deep = mix(vec3(0.30, 0.0, 0.018), vec3(1.0, 0.035, 0.09), swirl * 0.7 + 0.3 * turn);
  // The far side of it, seen down through its top.
  if (!gl_FrontFacing) deep = vec3(1.0, 0.16, 0.22);
  totalEmissiveRadiance += deep * (0.42 + 0.55 * swirl * swirl) + vec3(1.0, 0.55, 0.5) * (bubble * 0.7 + 0.35 * pow(max(lean, 0.0), 3.0)) + vec3(1.0, 0.5, 0.42) * 0.8 * smoothstep(-0.007, 0.0, over);
  diffuseColor.rgb = deep * 0.3;
  diffuseColor.a = 1.0;
}`;

const glass = new MeshPhysicalMaterial({
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  color: "#ffe9f0",
  depthWrite: false,
  envMapIntensity: 2.6,
  metalness: 0,
  opacity: 0.13,
  roughness: 0.04,
  transparent: true,
});

let loading: Promise<ReadonlyMap<string, Group>> | null = null;
export const loadFlask = (): Promise<ReadonlyMap<string, Group>> =>
  (loading ??= readModels(baked.flask, (name): Material | null =>
    name === "LB_Glass" ? glass : labLook(name),
  ));

export function createFlask(): Flask {
  const group = new Group();
  const cork = new Group();
  cork.position.y = flaskLip;
  const level = { value: 9_999 };
  const look = dressed(
    new MeshStandardMaterial({ roughness: 0.2, side: 2 }),
    drink,
    { level },
    noise,
  );
  const before = look.onBeforeCompile;
  look.onBeforeCompile = (shader, renderer) => {
    before.call(look, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vStands;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvStands = (modelMatrix * vec4(position, 1.0)).xyz;",
      );
  };
  const inside: Mesh[] = [];
  void loadFlask().then((models) => {
    const [whole, stopper, held] = ["Flask", "Cork", "Drink"].map((name) =>
      models.get(name)?.clone(true),
    );
    if (whole === undefined || stopper === undefined || held === undefined)
      return;
    whole.traverse((part) => {
      if (part instanceof Mesh && part.material === glass) part.renderOrder = 2;
    });
    held.traverse((part) => {
      if (part instanceof Mesh) inside.push(part);
    });
    for (const part of inside) part.material = look;
    group.add(whole, held);
    cork.add(stopper);
  });
  group.add(cork);
  const corner = new Vector3();
  return {
    cork,
    fill(share) {
      const part = inside[0];
      if (part === undefined || share >= 1) {
        level.value = 9_999;
        return;
      }
      // Between the lowest of it and the highest, whichever way up it is just now.
      const box = part.geometry.boundingBox;
      if (box === null) {
        part.geometry.computeBoundingBox();
        return;
      }
      group.updateWorldMatrix(true, true);
      let [low, high] = [Infinity, -Infinity];
      for (let k = 0; k < 8; k += 1) {
        corner
          .set(
            (k & 1) === 0 ? box.min.x : box.max.x,
            (k & 2) === 0 ? box.min.y : box.max.y,
            (k & 4) === 0 ? box.min.z : box.max.z,
          )
          .applyMatrix4(part.matrixWorld);
        low = Math.min(low, corner.y);
        high = Math.max(high, corner.y);
      }
      level.value = low + (high - low) * share;
    },
    group,
  };
}
