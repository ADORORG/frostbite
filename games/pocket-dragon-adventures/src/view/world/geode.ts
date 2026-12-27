import {
  Color,
  Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from "three";

import { readModels } from "../treasures/load.ts";
import { dressed } from "../treasures/looks.ts";
import baked from "./data/stones.json" with { type: "json" };
import { stoneColours } from "../lair/stone-colours.ts";
import { labLook } from "./lab.ts";

// The coloured stones of the loading floor, modelled in Blender: rough geodes as tall as the dragon, all crystal within, that open round a
// jagged line as an egg does; the shape each carries, cut as a gem and set in gold, so they can be told apart by more than their colour;
// and the sockets they are pushed into.
const shapes = ["Heart", "Moon", "Star"] as const;
// How far out from the middle of a stone its shapes sit, and how high.
const seated = { high: 0.6, out: 0.537 } as const;

const noise = `
uniform vec3 hue; uniform float warm;
float speck(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float flake(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(speck(i), speck(i + vec3(1, 0, 0)), f.x), mix(speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), f.x), mix(speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// Light bent through a facet and back out of it, split a little into its colours.
vec3 within_(vec3 face, vec3 toEye) {
  vec3 deep = vec3(0.0);
  for (int k = 0; k < 3; k += 1) {
    vec3 way = refract(-toEye, face, 0.42 + 0.02 * float(k));
    vec3 back = normalize(floor(way * 3.1) + 0.5 + 0.25 * way);
    deep[k] = pow(max(0.5 + 0.5 * sin(dot(reflect(way, back), vec3(5.1, 7.3, 4.2)) + treasureTime * 0.4 + float(k) * 0.4), 0.0), 2.6);
  }
  return deep;
}`;

// Rough grey rind, stained with the stone's colour, and worn through to the crystal; the crystal lets light through from inside, more of
// it the warmer the stone is.
const geode = `
{
  float rough_ = flake(vOwn * 12.0) * 0.55 + flake(vOwn * 31.0) * 0.30 + flake(vOwn * 80.0) * 0.15;
  float open_ = smoothstep(0.42, 0.56, vColor.a + (rough_ - 0.5) * 0.6);
  vec3 toEye = normalize(vViewPosition);
  vec3 face_ = normalize(normal);
  float lean = 1.0 - clamp(dot(face_, toEye), 0.0, 1.0);
  float shade = clamp(vColor.r * 1.5, 0.0, 1.0);
  vec3 rind = mix(vec3(0.16, 0.14, 0.18), hue * 0.55, 0.42 + 0.3 * flake(vOwn * 3.0)) * (0.35 + 1.1 * rough_) * shade;
  vec3 deep = within_(face_, toEye);
  float glint = max(deep.r, max(deep.g, deep.b));
  diffuseColor.rgb = mix(rind, hue * 0.4, open_);
  diffuseColor.a = 1.0;
  roughnessFactor = mix(0.86, 0.12, open_);
  metalnessFactor = 0.0;
  float breath = 0.75 + 0.25 * sin(treasureTime * 2.1);
  totalEmissiveRadiance += open_ * (hue * (0.10 + 0.55 * glint * shade) + hue * deep * 0.25 + vec3(1.0, 0.95, 0.9) * 0.35 * pow(max(glint, 0.0), 6.0));
  totalEmissiveRadiance += hue * (0.05 + 0.16 * pow(max(lean, 0.0), 2.5)) * shade;
  totalEmissiveRadiance += hue * warm * breath * (open_ * 0.62 + 0.10);
}`;
const jewel = `
{
  vec3 toEye = normalize(vViewPosition);
  vec3 face_ = normalize(normal);
  vec3 deep = within_(face_, toEye);
  float glint = max(deep.r, max(deep.g, deep.b));
  float rim = pow(abs(1.0 - clamp(dot(face_, toEye), 0.0, 1.0)), 2.0);
  diffuseColor = vec4(hue * 0.3, 1.0);
  totalEmissiveRadiance += hue * (0.42 + 0.75 * glint + 0.5 * rim) * (0.65 + 0.55 * warm) + vec3(1.0, 0.95, 0.9) * 0.4 * pow(max(glint, 0.0), 5.0);
}`;
const light = `
{
  float breath = 0.8 + 0.2 * sin(treasureTime * 2.4 + vOwn.x * 3.0);
  diffuseColor = vec4(hue * 0.2, 1.0);
  totalEmissiveRadiance += hue * (0.14 + 1.1 * warm * breath);
}`;

let loading: Promise<ReadonlyMap<string, Group>> | null = null;
export const loadStones = (): Promise<ReadonlyMap<string, Group>> =>
  (loading ??= readModels(baked.stones, (name): Material | null =>
    // (What takes a stone's own colour is dressed for each stone, below.)
    ["LB_Cut", "LB_Geode", "LB_Glow"].includes(name) ? null : labLook(name),
  ));

// One stone's colour, and how warm it is just now (shared by all its materials).
interface Tint {
  readonly hue: { readonly value: Color };
  readonly warm: { value: number };
}
const looks = (tint: Tint): ReadonlyMap<string, Material> => {
  const uniforms = { hue: tint.hue, warm: tint.warm };
  const facets = { envMapIntensity: 2.2, flatShading: true, roughness: 0.2 };
  return new Map<string, Material>([
    [
      "LB_Geode",
      dressed(
        new MeshStandardMaterial({ ...facets, vertexColors: true }),
        geode,
        uniforms,
        noise,
      ),
    ],
    [
      "LB_Cut",
      dressed(new MeshStandardMaterial(facets), jewel, uniforms, noise),
    ],
    [
      "LB_Glow",
      dressed(
        new MeshStandardMaterial({ roughness: 0.4 }),
        light,
        uniforms,
        noise,
      ),
    ],
  ]);
};

const tintOf = (k: number): Tint => ({
  hue: { value: new Color(stoneColours[k] ?? stoneColours[0]) },
  warm: { value: 0 },
});

export interface Geode {
  readonly group: Group;
  readonly top: Group;
  readonly low: Group;
  // How warm it is, from asleep (0) to just about to open (1 and more).
  warm(much: number): void;
}
export interface Socket {
  readonly group: Group;
  // The shape it wants, hung in the air over it.
  readonly sign: Group;
  warm(much: number): void;
}

function put(
  into: Object3D,
  models: ReadonlyMap<string, Group>,
  name: string,
  dress: ReadonlyMap<string, Material>,
): Object3D | null {
  const made = models.get(name)?.clone(true);
  if (made === undefined) return null;
  made.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.castShadow = true;
    const worn: unknown = part.material;
    if (worn instanceof MeshStandardMaterial)
      part.material = dress.get(worn.name) ?? worn;
  });
  into.add(made);
  return made;
}

export function createGeode(k: number): Geode {
  const group = new Group();
  const [low, top] = [new Group(), new Group()];
  group.add(low, top);
  const tint = tintOf(k);
  void loadStones().then((models) => {
    const dress = looks(tint);
    put(low, models, "Low", dress);
    put(top, models, "Top", dress);
    // Its shape on every side of it.
    for (let side = 0; side < 4; side += 1) {
      const turn = new Group();
      turn.rotation.y = (side * Math.PI) / 2;
      const shape = put(turn, models, shapes[k] ?? "Heart", dress);
      if (shape === null) continue;
      shape.rotation.x = Math.PI / 2;
      shape.position.set(0, seated.high, seated.out);
      low.add(turn);
    }
  });
  return {
    group,
    low,
    top,
    warm: (much) => {
      tint.warm.value = much;
    },
  };
}

export function createSocket(k: number): Socket {
  const [group, sign] = [new Group(), new Group()];
  const tint = tintOf(k);
  void loadStones().then((models) => {
    const dress = looks(tint);
    put(group, models, "Socket", dress);
    // Set in its floor, the right way up for whoever comes in from the lift below; and hung over it, facing whoever looks.
    const laid = put(group, models, shapes[k] ?? "Heart", dress);
    laid?.rotation.set(0, Math.PI, 0);
    laid?.scale.setScalar(1.7);
    laid?.position.set(0, 0.024, 0);
    const hung = put(sign, models, shapes[k] ?? "Heart", dress);
    hung?.rotation.set(Math.PI / 2, 0, 0);
  });
  return {
    group,
    sign,
    warm: (much) => {
      tint.warm.value = much;
    },
  };
}
