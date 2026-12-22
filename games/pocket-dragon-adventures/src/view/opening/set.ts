import {
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";

import { noise, smooth } from "../paint.ts";
import type { Burnt } from "./burnt.ts";
import { topples } from "./hazards.ts";
import { buildPortal } from "./portal.ts";
import { buildSky } from "./sky.ts";

// The opening's set: a forest at night going up in flames, a path of scorched earth running through it, and at its end a portal of
// swirling light. The trees are charred black with embers breathing in their cracks (see `burnt.ts`); where they burn is given as points
// for the flames (drawn as glows each frame). The ground heaves up on either side of the path, littered with rocks, and the wider fire
// glows through the smoke behind. Everything is built from a seeded count, so the forest is the same every time.
export interface OpeningSet {
  readonly group: Group;
  // Where flames stand on the trees (in the set's own frame), and how big each is.
  readonly flames: readonly { readonly at: Vector3; readonly size: number }[];
  readonly portal: Vector3;
  // The portal itself, there only for the last cut: the others run where it would be in the way.
  readonly gate: Group;
  readonly portalTime: { value: number };
  readonly portalFlare: { value: number };
  readonly skyTime: { value: number };
  readonly dispose: () => void;
}

// A small seeded random number source, so the forest grows the same way every time.
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The path runs along z, from the far end of the forest (negative) to the portal.
export const portalZ = 8;
const upward = new Vector3(0, 1, 0);

// How high the ground stands at a place: level and lightly rutted along the path, heaving up away from it.
export function groundAt(x: number, z: number): number {
  const off = smooth(1.9, 5.5, Math.abs(x));
  return (
    0.05 * (noise(x * 1.7, z * 1.7, 2) - 0.5) +
    off *
      (0.55 * noise(x * 0.45, z * 0.45, 5) + 0.22 * noise(x * 1.3, z * 1.3, 8))
  );
}

function buildGround(burnt: Burnt): Mesh {
  const shape = new PlaneGeometry(52, 52, 84, 84)
    .rotateX(-Math.PI / 2)
    .translate(0, 0, -4);
  const at = shape.getAttribute("position");
  const uv = shape.getAttribute("uv");
  const colours = new Float32Array(at.count * 4);
  for (let i = 0; i < at.count; i += 1) {
    const x = at.getX(i);
    const z = at.getZ(i);
    const y = groundAt(x, z);
    at.setY(i, y);
    uv.setXY(i, x / 2.8 + 0.13 * noise(x, z, 1), z / 2.8);
    const tone = 0.75 + 0.6 * noise(x * 0.8, z * 0.8, 11);
    const heat =
      0.25 + 0.9 * smooth(0.45, 0.8, noise(x * 0.6 + 4, z * 0.6, 17));
    colours.set([tone, tone, tone, heat], i * 4);
  }
  shape.setAttribute("color", new Float32BufferAttribute(colours, 4));
  shape.computeVertexNormals();
  return new Mesh(shape, burnt.earth);
}

// `detail` 0 grows a thinner forest, for a small phone.
export function buildOpeningSet(burnt: Burnt, detail: number): OpeningSet {
  const group = new Group();
  const random = seeded(31);
  const flames: { at: Vector3; size: number }[] = [];
  const count = detail > 0 ? 36 : 26;
  const trees = new InstancedMesh(burnt.piece("Grown"), burnt.bark, count);
  const place = new Matrix4();
  const turn = new Quaternion();
  const lean = new Quaternion();
  const size = new Vector3();
  const spot = new Vector3();
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    // Most along the path, and four close about the portal.
    const near = i >= count - 4;
    let x =
      side *
      (near ? 3.1 + (i % 4 >= 2 ? 1.2 : 0) : 2.9 + random() * random() * 7.5);
    const z = near
      ? portalZ - 1.2 + (i % 4 >= 2 ? 2 : 0)
      : -20 + (i / (count - 4)) * 27 + random() * 1.4;
    while (topples.some(({ foot }) => Math.hypot(x - foot.x, z - foot.z) < 1.5))
      x += side * 0.9;
    const tall = 0.85 + random() * 0.4;
    const stout = tall * (0.9 + random() * 0.35);
    turn
      .setFromAxisAngle(upward, random() * Math.PI * 2)
      .premultiply(
        lean.setFromAxisAngle(
          spot.set(random() - 0.5, 0, random() - 0.5).normalize(),
          random() * 0.13,
        ),
      );
    place.compose(
      spot.set(x, groundAt(x, z) - 0.05, z),
      turn,
      size.set(stout, tall, stout),
    );
    trees.setMatrixAt(i, place);
    // Six flames a tree, licking along its limbs and its top.
    burnt.flames.forEach((flame, k) => {
      if ((k + i) % 3 !== 0) return;
      flames.push({
        at: flame.at
          .clone()
          .setY(flame.at.y + 0.3)
          .applyMatrix4(place),
        size: flame.size * tall * (1.2 + random() * 0.7),
      });
    });
    flames.push({
      at: new Vector3(x, groundAt(x, z) + 0.2, z),
      size: 0.6 + random() * 0.5,
    });
  }
  const stones = detail > 0 ? 54 : 26;
  const rocks = new InstancedMesh(burnt.piece("BoulderB"), burnt.rock, stones);
  for (let i = 0; i < stones; i += 1) {
    const side = random() < 0.5 ? -1 : 1;
    const x = side * (2 + random() * random() * 7);
    const z = -15 + random() * 24;
    const big = 0.12 + random() * random() * 0.85;
    turn.setFromAxisAngle(
      spot.set(random() - 0.5, random(), random() - 0.5).normalize(),
      random() * 6,
    );
    place.compose(
      spot.set(x, groundAt(x, z) + big * 0.12, z),
      turn,
      size.set(big, big * 0.8, big),
    );
    rocks.setMatrixAt(i, place);
  }
  const ground = buildGround(burnt);
  const sky = buildSky();
  for (const part of [trees, rocks, ground]) {
    part.receiveShadow = true;
    part.castShadow = part === trees;
    part.frustumCulled = false;
    group.add(part);
  }
  group.add(sky.mesh);
  // The portal: a disc of swirling light in a ring, standing across the path.
  const portal = new Vector3(0, 1.35, portalZ);
  const gate = new Group();
  const { flare: portalFlare, time: portalTime } = buildPortal(
    gate,
    portal,
    burnt.rock,
  );
  group.add(gate);
  // The burnt kit's materials go on being used, by the carousel.
  const shared = new Set<Material>([burnt.bark, burnt.rock, burnt.earth]);
  return {
    dispose: () => {
      group.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        part.geometry.dispose();
        const materials = Array.isArray(part.material)
          ? part.material
          : [part.material];
        for (const material of materials)
          if (!shared.has(material)) material.dispose();
      });
    },
    flames,
    gate,
    group,
    portal,
    portalFlare,
    portalTime,
    skyTime: sky.time,
  };
}

export const portalColour = new Color("#ffa04a");
