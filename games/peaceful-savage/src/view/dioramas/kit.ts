import {
  Box3,
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  type ColorRepresentation,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Path,
  Shape,
  SphereGeometry,
  Vector3,
} from "three";

import type { RelicFind } from "../../script/finds.ts";
import { relicAlone } from "../world/relics.ts";

// The small scenes that show what each relic did, played out on the disc a thing is held over: toys of mahogany, brass and light, a metre
// from edge to edge. A scene is told how far it has got, and answers with where it is best seen from just then.
export interface Seen {
  readonly at: Vector3;
  readonly fov: number;
  readonly to: Vector3;
}

export interface Diorama {
  // How much of a sky of its own it has (0 to 1), and what colour.
  readonly day: number;
  readonly glow: string;
  readonly group: Group;
  readonly sky: string;
  update(since: number, time: number): Seen;
}

export type Build = (relic: RelicFind) => Diorama;

export const wooden = (color: ColorRepresentation = "#7d3f24"): Material =>
  new MeshPhysicalMaterial({
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
    color,
    roughness: 0.62,
  });
export const metal = (
  color: ColorRepresentation = "#e0a040",
  roughness = 0.26,
): Material => new MeshPhysicalMaterial({ color, metalness: 0.95, roughness });
export const enamel = (color: ColorRepresentation): Material =>
  new MeshPhysicalMaterial({
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    color,
    roughness: 0.4,
  });
export const cloth = (color: ColorRepresentation): Material =>
  new MeshPhysicalMaterial({
    color,
    roughness: 0.85,
    sheen: 0.5,
    sheenColor: color,
  });
// Light with a colour (above 1, it blooms).
export const lit = (
  color: ColorRepresentation,
  much = 1.6,
): MeshBasicMaterial => {
  const made = new MeshBasicMaterial({ color });
  made.color.multiplyScalar(much);
  return made;
};

export function put(
  shape: BufferGeometry,
  stuff: Material,
  at: readonly [number, number, number] = [0, 0, 0],
): Mesh {
  const mesh = new Mesh(shape, stuff);
  mesh.position.set(...at);
  return mesh;
}

export const block = (
  size: readonly [number, number, number],
  stuff: Material,
  at?: readonly [number, number, number],
): Mesh => put(new BoxGeometry(...size), stuff, at);

export const drum = (
  radius: number,
  long: number,
  stuff: Material,
  at?: readonly [number, number, number],
  sides = 28,
): Mesh => put(new CylinderGeometry(radius, radius, long, sides), stuff, at);

export const ball = (
  radius: number,
  stuff: Material,
  at?: readonly [number, number, number],
): Mesh => put(new SphereGeometry(radius, 24, 16), stuff, at);

// A relic itself, standing on the disc, `size` times as large as life.
export function standing(relic: RelicFind, size: number): Group {
  const thing = relicAlone(relic);
  const box = new Box3().setFromObject(thing);
  thing.position.set(
    -(box.min.x + box.max.x) / 2,
    -box.min.y,
    -(box.min.z + box.max.z) / 2,
  );
  const group = new Group();
  group.add(thing);
  group.scale.setScalar(size);
  return group;
}

// A wheel with teeth cut in it and spokes, lying in the plane of x and y.
export function cog(
  radius: number,
  teeth: number,
  thick: number,
  stuff: Material,
): Mesh {
  const shape = new Shape();
  const steps = teeth * 4;
  for (let k = 0; k <= steps; k += 1) {
    const angle = (k / steps) * Math.PI * 2;
    const out = k % 4 < 2 ? radius : radius * 0.88;
    const [x, y] = [Math.cos(angle) * out, Math.sin(angle) * out];
    if (k === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const [inner, hub] = [radius * 0.7, radius * 0.2];
  const spokes = 5;
  for (let k = 0; k < spokes; k += 1) {
    const [from, to] = [k, k + 1].map((n) => (n / spokes) * Math.PI * 2);
    if (from === undefined || to === undefined) continue;
    const hole = new Path();
    hole.absarc(0, 0, inner, from + 0.12, to - 0.12, false);
    hole.absarc(0, 0, hub * 1.4, to - 0.4, from + 0.4, true);
    shape.holes.push(hole);
  }
  return put(
    new ExtrudeGeometry(shape, {
      bevelSegments: 1,
      bevelSize: 0.004,
      bevelThickness: 0.004,
      curveSegments: 10,
      depth: thick,
    }).translate(0, 0, -thick / 2),
    stuff,
  );
}

const skins = ["#5a2f1c", "#7a4526", "#3f2015", "#8c5733"];
// Somebody small, as if whittled: a coat or a long dress, a round head, and hair of their own.
export function somebody(
  at: number,
  coat: ColorRepresentation,
  long: boolean,
): Group {
  const group = new Group();
  const skin = new MeshPhysicalMaterial({
    clearcoat: 0.4,
    clearcoatRoughness: 0.4,
    color: skins[at % skins.length] ?? "#5a2f1c",
    roughness: 0.55,
  });
  const dress = cloth(coat);
  const hair = new MeshPhysicalMaterial({ color: "#120a0a", roughness: 0.95 });
  group.add(
    put(
      new CylinderGeometry(0.022, long ? 0.052 : 0.03, long ? 0.12 : 0.07, 20),
      dress,
      [0, long ? 0.062 : 0.09, 0],
    ),
    put(new CapsuleGeometry(0.023, 0.026, 4, 14), dress, [0, 0.13, 0]),
    ball(0.024, skin, [0, 0.182, 0]),
  );
  if (long || at % 2 === 0)
    group.add(ball(at % 3 === 0 ? 0.036 : 0.029, hair, [0, 0.197, -0.008]));
  else
    group.add(
      drum(0.033, 0.005, cloth("#2a2230"), [0, 0.2, 0]),
      drum(0.021, 0.026, cloth("#2a2230"), [0, 0.213, 0]),
    );
  for (const side of [-1, 1]) {
    const arm = put(new CapsuleGeometry(0.0085, 0.05, 3, 8), dress, [
      side * 0.032,
      0.12,
      0.004,
    ]);
    arm.rotation.z = side * 0.28;
    group.add(arm);
    if (long) continue;
    const leg = put(new CapsuleGeometry(0.0095, 0.05, 3, 8), cloth("#2b2338"), [
      side * 0.013,
      0.034,
      0,
    ]);
    leg.name = side < 0 ? "left" : "right";
    group.add(leg);
  }
  return group;
}

// Somebody walking: their legs go, and they bob.
export function stepping(one: Group, time: number, moving: boolean): void {
  one.children.forEach((part) => {
    if (part.name === "left" || part.name === "right")
      part.rotation.x = moving
        ? Math.sin(time * 9 + (part.name === "left" ? 0 : Math.PI)) * 0.6
        : 0;
  });
  one.position.y = moving ? Math.abs(Math.sin(time * 9)) * 0.006 : 0;
}

export const point = (x: number, y: number, z: number): Vector3 =>
  new Vector3(x, y, z);
// A place on a circle round the middle, `round` in radians.
export const circle = (radius: number, round: number, high = 0): Vector3 =>
  new Vector3(Math.sin(round) * radius, high, Math.cos(round) * radius);
