import {
  type Bone,
  type BufferGeometry,
  Group,
  type MeshStandardMaterial,
  type Object3D,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
} from "three";

import type { Frame } from "../body/frame.ts";
import { at } from "../body/joints.ts";
import { skeletonOf } from "../body/skeleton.ts";
import {
  boneOf,
  frameFrom,
  packed,
  type PackedAthlete,
  type Sex,
} from "./athlete.ts";
import type { Person } from "./shape.ts";
import {
  facings,
  grown,
  type Shares,
  type Sheet,
  sheetOf,
  surfaceOf,
} from "./sheets.ts";
import { letGo, type Laid, wholeIndex } from "./surfaces.ts";
import { num } from "./num.ts";

// An athlete's bones, grown to somebody's own build, and everything hung on them; with the skin that shows, laid but not yet drawn.
export interface Hung {
  add(
    shape: BufferGeometry,
    stuff: MeshStandardMaterial,
    casts?: boolean,
  ): SkinnedMesh;
  // Whatever rides a joint of its own.
  readonly attached: Object3D[];
  readonly bones: readonly Bone[];
  dispose(): void;
  readonly frame: Frame;
  readonly group: Group;
  // Where the joint of the head is, as they rest.
  readonly head: Vector3;
  readonly one: PackedAthlete;
  readonly sex: Sex;
  readonly shares: Shares;
  readonly skin: { readonly laid: Omit<Laid, "surface"> };
}

// Which vertices are on a hand, for gloves.
const hands = new WeakMap<Sheet, Float32Array>();
function handsOn(sheet: Sheet): Float32Array {
  const known = hands.get(sheet);
  if (known !== undefined) return known;
  const fingers = packed.joints.map((name) =>
    /^(wrist|thumb|index|middle|ring|pinky)/.test(name) ? 1 / 255 : 0,
  );
  const out = new Float32Array(sheet.count);
  for (let i = 0; i < sheet.count * 4; i += 1) {
    const vertex = Math.floor(i / 4);
    out[vertex] =
      num(out, vertex) +
      num(sheet.weight, i) * num(fingers, num(sheet.bone, i));
  }
  hands.set(sheet, out);
  return out;
}

// Where a wrestler is, near enough, whatever they do: told outright, or the first picture of them would stop to work it out from every
// corner of their skin.
const whole = new Sphere(new Vector3(0, 1, 0), 2.2);

export function hungFrom({ sex, shares }: Person, size?: number): Hung {
  const one = packed.sexes[sex];
  const frame = frameFrom(one, shares, size);
  const bones = skeletonOf(frame);
  const group = new Group();
  const root = bones[0];
  if (root !== undefined) group.add(root);
  group.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  const meshes: SkinnedMesh[] = [];
  const attached: Object3D[] = [];
  const sheet = sheetOf(one.skin);
  const places = grown(sheet, shares);
  const to = facings(
    places,
    Object.values(packed.skin).map((part) => wholeIndex(surfaceOf(part))),
  );
  return {
    add(shape, stuff, casts = true) {
      const mesh = new SkinnedMesh(shape, stuff);
      mesh.boundingSphere = whole;
      mesh.frustumCulled = false;
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      group.add(mesh);
      mesh.bind(skeleton);
      meshes.push(mesh);
      return mesh;
    },
    attached,
    bones,
    dispose() {
      group.removeFromParent();
      for (const mesh of meshes) letGo(mesh.geometry);
      for (const extra of attached) extra.removeFromParent();
      skeleton.dispose();
    },
    frame,
    group,
    head: frame.position[at("head")] ?? new Vector3(),
    one,
    sex,
    shares,
    skin: {
      laid: { at: places, boneOf, more: { hand: handsOn(sheet) }, sheet, to },
    },
  };
}
