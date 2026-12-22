import {
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  type ColorRepresentation,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  TubeGeometry,
  type Vector3,
} from "three";

import type { Box, Point } from "../../rules/geometry.ts";
import { dressed } from "../treasures/looks.ts";
import { loadLab } from "../world/lab.ts";

// What the second quest's places are built with: models set down where the rules have them, light bent into tubes, and the curved, seamless
// shells of Defu's halls, their panels, their neon and the screens in their walls all drawn in the shader.
export const metres = (mm: number): number => mm / 1000;
export const neonColours = {
  gold: "#ffd84a",
  lime: "#8dff3a",
  pink: "#ff3aa8",
  red: "#ff3a2a",
  teal: "#19e0d6",
} as const;

// Sets a model down once it is read: at a place, turned and sized. Returns the group it will stand in.
export function setDown(
  name: string,
  at: Point | null,
  turn = 0,
  size = 1,
  then?: (model: Object3D) => void,
): Group {
  const group = new Group();
  if (at !== null) group.position.set(metres(at.x), 0, metres(at.z));
  group.rotation.y = turn;
  group.scale.setScalar(size);
  void loadLab().then((models) => {
    const model = models.get(name)?.clone(true);
    if (model === undefined) return;
    model.traverse((part) => {
      part.castShadow = part instanceof Mesh;
      part.receiveShadow = part instanceof Mesh;
    });
    group.add(model);
    then?.(model);
  });
  return group;
}

const lights = new Map<string, MeshBasicMaterial>();
// A plain light of a colour (shared), or one of its own to be dimmed (`own`).
export function lightOf(
  colour: ColorRepresentation,
  own = false,
): MeshBasicMaterial {
  const key = String(colour);
  const known = lights.get(key);
  if (known !== undefined && !own) return known;
  const made = new MeshBasicMaterial({
    color: new Color(colour).multiplyScalar(1.5),
    toneMapped: true,
    transparent: own,
  });
  if (!own) lights.set(key, made);
  return made;
}

// Added light: beams, halos, shields.
export const beamOf = (colour: ColorRepresentation, opacity = 1) =>
  new MeshBasicMaterial({
    blending: AdditiveBlending,
    color: colour,
    depthWrite: false,
    fog: false,
    opacity,
    side: DoubleSide,
    transparent: true,
  });

export function tubeOf(
  points: Vector3[],
  radius: number,
  material: Mesh["material"],
  closed = false,
): Mesh {
  return new Mesh(
    new TubeGeometry(
      new CatmullRomCurve3(points, closed),
      Math.max(6, points.length * 4),
      radius,
      6,
      closed,
    ),
    material,
  );
}

const hash = `
float bit_(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float wave_(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit_(i), bit_(i + vec2(1.0, 0.0)), f.x), mix(bit_(i + vec2(0.0, 1.0)), bit_(i + vec2(1.0, 1.0)), f.x), f.y); }`;

// The walls: `vColor.r` is how far along them a place is (hundreds of metres), `vColor.g` how far up (tens).
const wallGlow = (accent: string) => `
{
  float along = vColor.r * 100.0;
  float up = vColor.g * 10.0;
  float cell = floor(along / 2.6);
  float in_ = along / 2.6 - cell;
  float seam = smoothstep(0.022, 0.0, abs(in_ - 0.5) - 0.468 + 0.0) ;
  seam = 1.0 - smoothstep(0.0, 0.02, min(in_, 1.0 - in_));
  float rows = 1.0 - smoothstep(0.0, 0.03, abs(fract(up / 1.7 + 0.12 * sin(along * 0.6)) - 0.5) - 0.46);
  diffuseColor.rgb = mix(vec3(0.050, 0.045, 0.085), vec3(0.11, 0.10, 0.19), wave_(vec2(along * 0.7, up * 1.1))) * (0.55 + 0.45 * rows) * (1.0 - 0.75 * seam);
  float swoop = up - 3.35 - 0.34 * sin(along * 0.42);
  float line = exp(-swoop * swoop * 900.0) + 0.10 * exp(-swoop * swoop * 18.0);
  float low = up - 0.16;
  float foot = exp(-low * low * 2500.0) + 0.12 * exp(-low * low * 30.0);
  totalEmissiveRadiance += ${accent} * line * (1.5 + 0.2 * sin(treasureTime * 2.0 + along)) + vec3(0.10, 0.88, 0.84) * foot * 1.2;
  // Screens and lights, as in a cockpit: some panels have them.
  float has_ = step(0.52, bit_(vec2(cell, 3.0)));
  vec2 s = vec2((in_ - 0.5) * 2.6 / 0.92, (up - 1.72) / 0.52);
  float screen = has_ * (1.0 - smoothstep(0.94, 1.0, max(abs(s.x), abs(s.y)) + 0.06 * dot(s, s)));
  float kind = bit_(vec2(cell, 9.0));
  float bars = step(s.y * 0.5 + 0.5, 0.18 + 0.7 * wave_(vec2(floor(s.x * 7.0) + cell * 9.0, floor(treasureTime * 5.0))));
  float trace = 1.0 - smoothstep(0.02, 0.10, abs(s.y - 0.55 * sin(s.x * 7.0 + treasureTime * 3.0) * sin(s.x * 2.3 - treasureTime)));
  float dots = step(0.55, bit_(floor(s * vec2(6.0, 4.0)) + floor(treasureTime * 1.5 + cell))) * step(length(fract(s * vec2(6.0, 4.0)) - 0.5), 0.34);
  vec3 tint = kind < 0.4 ? vec3(0.10, 0.62, 1.0) : kind < 0.72 ? vec3(1.0, 0.20, 0.12) : vec3(1.0, 0.62, 0.12);
  float shown = kind < 0.4 ? trace : kind < 0.72 ? bars * 0.8 : dots;
  totalEmissiveRadiance += tint * screen * (0.10 + 0.95 * shown) * (0.82 + 0.18 * sin(up * 160.0));
  roughnessFactor = mix(0.36, 0.12, screen);
  diffuseColor.a = 1.0;
}`;
export const floorGlow = (accent: string) => `
{
  vec2 p = vOwn.xz;
  vec2 q = p / 1.6;
  q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 f = fract(q) - 0.5;
  float joint = 1.0 - smoothstep(0.0, 0.035, 0.5 - max(abs(f.x), abs(f.y)));
  float worn = wave_(p * 1.7) * 0.6 + wave_(p * 6.0) * 0.4;
  diffuseColor.rgb = mix(vec3(0.045, 0.045, 0.075), vec3(0.10, 0.10, 0.15), worn) * (1.0 - 0.6 * joint);
  float lit_ = step(0.86, bit_(floor(q) + 3.0));
  totalEmissiveRadiance += ${accent} * joint * lit_ * (0.35 + 0.25 * sin(treasureTime * 1.6 + floor(q.x) * 2.0));
  roughnessFactor = 0.22 + 0.45 * worn;
}`;

// A hall's shell: up from a rounded oblong round `area` to `high`, curving in over it by `closing` of the way, with a floor or without.
export function shell(
  area: Box,
  high: number,
  accent: string,
  closing = 0.42,
  floored = true,
): Group {
  const group = new Group();
  const [x0, x1, z0, z1] = [area.x0, area.x1, area.z0, area.z1].map(metres);
  const middle = {
    x: ((x0 ?? 0) + (x1 ?? 0)) / 2,
    z: ((z0 ?? 0) + (z1 ?? 0)) / 2,
  };
  const [hx, hz] = [
    ((x1 ?? 0) - (x0 ?? 0)) / 2 + 0.25,
    ((z1 ?? 0) - (z0 ?? 0)) / 2 + 0.25,
  ];
  const round = 120;
  const rows = 14;
  const at: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  let along = 0;
  let last: [number, number] | null = null;
  const rim: [number, number][] = [];
  for (let k = 0; k <= round; k += 1) {
    // A squarish ring: it hugs the corners of the floor.
    const a = (k / round) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach =
      1 / Math.pow(Math.pow(Math.abs(c), 9) + Math.pow(Math.abs(s), 9), 1 / 9);
    const [px, pz] = [c * reach * hx * 1.02, s * reach * hz * 1.02];
    if (last !== null) along += Math.hypot(px - last[0], pz - last[1]);
    last = [px, pz];
    rim.push([px, pz]);
    for (let j = 0; j <= rows; j += 1) {
      const t = j / rows;
      const lean =
        1 + 0.05 * Math.sin(t * Math.PI) - closing * Math.pow(t, 3.4);
      at.push(middle.x + px * lean, t * high, middle.z + pz * lean);
      colour.push(along / 100, (t * high) / 10, 0);
      if (k < round && j < rows) {
        const n = k * (rows + 1) + j;
        index.push(n, n + 1, n + rows + 1, n + 1, n + rows + 2, n + rows + 1);
      }
    }
  }
  const walls = new BufferGeometry();
  walls.setAttribute("position", new Float32BufferAttribute(at, 3));
  walls.setAttribute("color", new Float32BufferAttribute(colour, 3));
  walls.setIndex(index);
  walls.computeVertexNormals();
  group.add(
    new Mesh(
      walls,
      dressed(
        new MeshStandardMaterial({
          metalness: 0.3,
          roughness: 0.36,
          side: DoubleSide,
          vertexColors: true,
        }),
        wallGlow(accent),
        {},
        hash,
      ),
    ),
  );
  if (floored) group.add(floorOf(area, accent));
  return group;
}

export function floorOf(
  area: Box,
  accent: string,
  glow = floorGlow(accent),
): Mesh {
  const [x0, x1, z0, z1] = [area.x0, area.x1, area.z0, area.z1].map(metres);
  const [a, b, c, d] = [
    (x0 ?? 0) - 0.6,
    (x1 ?? 0) + 0.6,
    (z0 ?? 0) - 0.6,
    (z1 ?? 0) + 0.6,
  ];
  const flat = new BufferGeometry();
  flat.setAttribute(
    "position",
    new Float32BufferAttribute([a, 0, c, b, 0, c, b, 0, d, a, 0, d], 3),
  );
  flat.setAttribute(
    "normal",
    new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3),
  );
  flat.setIndex([0, 2, 1, 0, 3, 2]);
  const floor = new Mesh(
    flat,
    dressed(new MeshStandardMaterial({ metalness: 0.2 }), glow, {}, hash),
  );
  floor.receiveShadow = true;
  return floor;
}
export { hash as groundNoise };
