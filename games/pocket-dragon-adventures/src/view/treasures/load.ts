import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Matrix3,
  type Matrix4,
  Mesh,
  type Object3D,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { bytesOf } from "../dragons/load.ts";
import baked from "../world/data/treasures.json" with { type: "json" };
import { loadHoard } from "./hoard.ts";
import { fluteLook, lookNamed } from "./looks.ts";

// The treasures of the Depths, all modelled in Blender: the gems, the relics, the four pieces of the Dragon Flute, and the hoard of $DUN.
export type TreasureName =
  | "GemA"
  | "GemB"
  | "GemC"
  | "GemD"
  | "Lens"
  | "Chart"
  | "Shell"
  | "Feather"
  | "KeyEmber"
  | "KeyRoot"
  | "KeyTide"
  | "Scale"
  | "Heart"
  | "Pot"
  | "Coin"
  | "Goblet"
  | "Crown"
  | "Flute0"
  | "Flute1"
  | "Flute2"
  | "Flute3";

export interface Treasures {
  // A new copy of one, ready to hang somewhere.
  readonly copy: (name: TreasureName) => Object3D;
  // Its one shape, for what is drawn by the dozen.
  readonly mesh: (name: TreasureName) => Mesh;
}

// How long the whole flute is, and the middle of each of its pieces along it.
export const fluteLong = 1.2;
export const fluteMiddles = [0.135, 0.415, 0.705, 1.02] as const;

// The models are packed small, as whole numbers in a box; this gives one back its own size, in metres, where it stands.
function trueSize(packed: BufferGeometry, place: Matrix4): BufferGeometry {
  const made = new BufferGeometry();
  const at = new Vector3();
  const facing = new Matrix3().getNormalMatrix(place);
  for (const name of ["position", "normal"] as const) {
    // (What is cut in facets carries no way of facing: it is laid flat, face by face, as it is drawn.)
    if (!packed.hasAttribute(name)) continue;
    const from = packed.getAttribute(name);
    const to = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i += 1) {
      at.fromBufferAttribute(from, i);
      if (name === "position") at.applyMatrix4(place);
      else at.applyMatrix3(facing).normalize();
      at.toArray(to, i * 3);
    }
    made.setAttribute(name, new Float32BufferAttribute(to, 3));
  }
  for (const name of ["uv", "color"]) {
    const kept = packed.getAttribute(name);
    if (packed.hasAttribute(name)) made.setAttribute(name, kept);
  }
  made.setIndex(packed.index);
  return made;
}

// Reads a packed set of models: each by its name, its parts in the materials `lookOf` gives for theirs.
export async function readModels(
  glb: string,
  lookOf: (material: string) => Material | null,
): Promise<ReadonlyMap<string, Group>> {
  const { scene } = await new GLTFLoader().parseAsync(bytesOf(glb), "");
  scene.updateMatrixWorld(true);
  const all = new Map<string, Group>();
  for (const named of scene.children) {
    const whole = new Group();
    named.traverse((part) => {
      if (!(part instanceof Mesh) || Array.isArray(part.material)) return;
      const { geometry, material } = part;
      if (!(geometry instanceof BufferGeometry)) return;
      whole.add(
        new Mesh(
          trueSize(geometry, part.matrixWorld),
          lookOf(material.name) ?? material,
        ),
      );
    });
    all.set(named.name, whole);
  }
  return all;
}

let loading: Promise<Treasures> | null = null;

export function loadTreasures(): Promise<Treasures> {
  loading ??= Promise.all([
    readModels(baked.jewels, lookNamed),
    readModels(baked.flute.glb, () => fluteLook()),
    loadHoard(),
  ]).then(([jewels, flute, hoard]) => {
    const coin = new Group();
    coin.add(hoard.coin);
    const all = new Map([...jewels, ...flute, ["Coin", coin] as const]);
    const find = (name: TreasureName): Group => {
      const found = all.get(name);
      if (found === undefined) throw new Error(`there is no ${name}`);
      return found;
    };
    return {
      copy: (name) => {
        const made = find(name).clone(true);
        made.traverse((part) => {
          part.castShadow = part instanceof Mesh;
        });
        return made;
      },
      mesh: (name) => {
        const [shape] = find(name).children;
        if (!(shape instanceof Mesh)) throw new Error(`${name} has no shape`);
        return shape;
      },
    };
  });
  return loading;
}

// The whole flute, its middle at the group's own, standing on its mouthpiece; the pieces are its children in order.
export function wholeFlute(treasures: Treasures): Group {
  const whole = new Group();
  (["Flute0", "Flute1", "Flute2", "Flute3"] as const).forEach((name) => {
    const piece = treasures.copy(name);
    piece.position.y -= fluteLong / 2;
    whole.add(piece);
  });
  return whole;
}
