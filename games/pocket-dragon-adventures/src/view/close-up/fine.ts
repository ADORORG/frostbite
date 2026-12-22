import {
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";

import { dressed } from "../treasures/looks.ts";
import { labLook } from "../world/lab.ts";

// What needs to be finer up close than it is across a room: the healing potion (blown glass with a thick foot, the potion turning over
// inside it with bubbles going up, a cork, gold wire round its neck and a drop of red wax), and the light inside the garden's gifts and the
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
  float beat = 0.5 + 0.5 * pow(0.5 + 0.5 * sin(treasureTime * 4.2), 6.0);
  #if defined( USE_COLOR_ALPHA )
    vec3 own = vColor.rgb;
  #else
    vec3 own = vec3(1.0);
  #endif
  totalEmissiveRadiance += own * (0.16 + 0.50 * vein * beat + 0.34 * curl * curl + 0.55 * pow(lean, 2.6)) + vec3(1.0, 0.95, 0.85) * pow(vein, 4.0) * curl * 0.35;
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

// A smooth outline turned on a wheel.
function thrown(
  points: readonly (readonly [number, number])[],
  round = 72,
): LatheGeometry {
  const line = new CatmullRomCurve3(
    points.map(([r, y]) => new Vector3(r, y, 0)),
    false,
    "centripetal",
  );
  return new LatheGeometry(
    line.getPoints(60).map((at) => new Vector2(Math.max(0.0004, at.x), at.y)),
    round,
  );
}

const potion = `
{
  float lean = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
  vec3 p = vec3(vOwn.x, vOwn.y, vOwn.z) * 22.0;
  float turn = flake(p * 0.6 + vec3(0.0, -treasureTime * 0.35, treasureTime * 0.2));
  float swirl = flake(p + turn * 4.0);
  vec3 rise = vec3(vOwn.xz * 60.0, vOwn.y * 60.0 - treasureTime * 3.2);
  vec3 cell = floor(rise);
  vec3 in_ = fract(rise) - 0.5;
  float bubble = step(0.86, speck(cell)) * (1.0 - smoothstep(0.14, 0.24, length(in_))) * smoothstep(0.08, 0.16, length(in_ + vec3(0.08, 0.0, -0.08)));
  vec3 deep = mix(vec3(0.22, 0.0, 0.010), vec3(0.95, 0.03, 0.06), swirl * 0.7 + 0.3 * turn);
  totalEmissiveRadiance += deep * (0.34 + 0.5 * pow(swirl, 2.0)) + vec3(1.0, 0.55, 0.45) * (bubble * 0.7 + 0.35 * pow(lean, 3.0)) + vec3(1.0, 0.5, 0.35) * 0.5 * smoothstep(0.146, 0.155, vOwn.y);
  diffuseColor.rgb = deep * 0.35;
}`;

export function finePotion(): Group {
  const flask = new Group();
  const wine = new Mesh(
    thrown([
      [0, 0.014],
      [0.07, 0.016],
      [0.107, 0.05],
      [0.112, 0.09],
      [0.096, 0.135],
      [0.082, 0.155],
      [0, 0.156],
    ]),
    dressed(new MeshStandardMaterial({ roughness: 0.2 }), potion, {}, noise),
  );
  const glass = new Mesh(
    thrown([
      [0, 0],
      [0.075, 0],
      [0.1, 0.012],
      [0.121, 0.055],
      [0.121, 0.1],
      [0.098, 0.15],
      [0.052, 0.19],
      [0.038, 0.225],
      [0.037, 0.262],
      [0.049, 0.277],
      [0.049, 0.287],
      [0.036, 0.291],
    ]),
    new MeshPhysicalMaterial({
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      color: "#ffe9ea",
      depthWrite: false,
      envMapIntensity: 2.6,
      metalness: 0,
      opacity: 0.09,
      roughness: 0.04,
      transparent: true,
    }),
  );
  glass.renderOrder = 2;
  const cork = new Mesh(
    new CylinderGeometry(0.039, 0.033, 0.07, 32, 4),
    dressed(
      new MeshStandardMaterial({ color: "#b98a56", roughness: 0.85 }),
      "diffuseColor.rgb *= 0.45 + 0.75 * flake(vOwn * vec3(120.0, 160.0, 120.0)) * (0.6 + 0.6 * flake(vOwn * 40.0));",
      {},
      noise,
    ),
  );
  cork.position.y = 0.305;
  const gold = new MeshStandardMaterial({
    color: "#e2ad45",
    envMapIntensity: 2.4,
    metalness: 0.9,
    roughness: 0.24,
  });
  for (let k = 0; k < 5; k += 1) {
    const wire = new Mesh(new TorusGeometry(0.0405, 0.0022, 10, 64), gold);
    wire.position.y = 0.226 + k * 0.0052;
    wire.rotation.set(Math.PI / 2, 0.05 * Math.sin(k * 2.1), 0);
    flask.add(wire);
  }
  const wax = new Mesh(
    thrown([
      [0, 0.012],
      [0.03, 0.011],
      [0.043, 0.003],
      [0.045, -0.012],
      [0.041, -0.02],
    ]),
    new MeshPhysicalMaterial({
      clearcoat: 0.7,
      clearcoatRoughness: 0.3,
      color: "#8c1220",
      roughness: 0.45,
    }),
  );
  wax.position.y = 0.34;
  flask.add(wine, glass, cork, wax);
  return flask;
}
