import { Group, Mesh, MeshStandardMaterial, type Object3D } from "three";

import { dressed } from "../treasures/looks.ts";
import { createFlask } from "../world/flask.ts";
import { labLook } from "../world/lab.ts";

// What needs to be finer up close than it is across a room: the healing potion (`world/flask.ts`), and the light inside the garden's gifts and the
// Lair's keys, which from afar is a glow and in the hand is alive.
const noise = `
float speck(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float flake(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(speck(i), speck(i + vec3(1, 0, 0)), f.x), mix(speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), f.x), mix(speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

const living = `
{
  float lean = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
  vec3 p = vOwn * 7.0;
  float curl = flake(p + vec3(0.0, -treasureTime * 0.9, 0.0));
  float flow = flake(p * 1.7 + curl * 2.2 + vec3(treasureTime * 0.2, -treasureTime * 1.3, 0.0));
  float vein = 1.0 - smoothstep(0.0, 0.16, abs(flow - 0.5));
  float beat = 0.5 + 0.5 * pow(max(0.5 + 0.5 * sin(treasureTime * 4.2), 0.0), 6.0);
  #if defined( USE_COLOR_ALPHA )
    vec3 own = vColor.rgb;
  #else
    vec3 own = vec3(1.0);
  #endif
  totalEmissiveRadiance += own * (0.16 + 0.50 * vein * beat + 0.34 * curl * curl + 0.55 * pow(max(lean, 0.0), 2.6)) + vec3(1.0, 0.95, 0.85) * pow(max(vein, 0.0), 4.0) * curl * 0.35;
  diffuseColor.rgb *= 0.4;
  diffuseColor.a = 1.0;
}`;
let inner: MeshStandardMaterial | null = null;
// Trades a model's plain glowing parts for ones with something moving in them.
export function enliven(model: Object3D): Object3D {
  const flat = labLook("LB_Glow");
  inner ??= dressed(
    new MeshStandardMaterial({
      envMapIntensity: 1.6,
      roughness: 0.16,
      vertexColors: true,
    }),
    living,
    {},
    noise,
  );
  const glowing = inner;
  model.traverse((part) => {
    if (part instanceof Mesh && part.material === flat) part.material = glowing;
  });
  return model;
}

// The healing potion, as big as life.
export function finePotion(): Group {
  const flask = createFlask().group;
  flask.scale.setScalar(1.08);
  return flask;
}
