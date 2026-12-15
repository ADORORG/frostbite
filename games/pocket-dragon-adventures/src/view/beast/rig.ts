import {
  Bone,
  type Group,
  Group as Holder,
  Quaternion,
  SkinnedMesh,
  Vector3,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import { growFur, shellsFor } from "./fur.ts";
import { createHolo, type HoloUniforms } from "./holo.ts";
import {
  type BeastMaterials,
  createMaterials,
  type MeshName,
} from "./materials.ts";

// One tiger dragon, made from the Blender model: its own copy of the skeleton (so the hero and each hatchling move on their own), its own
// materials (so each beams in on its own), and the rest pose of every bone, kept to pose from. Bones are turned about axes given in the
// model's own frame (x to its left, y up, z the way it faces), whatever way Blender pointed them: `turn` works the axis into the bone's
// own frame at rest, so "nod the head" is the same call for every bone.
export const boneNames = [
  "body",
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "jaw",
  "eyeL",
  "lidUpL",
  "lidLowL",
  "earL",
  "wingL",
  "wingTipL",
  "eyeR",
  "lidUpR",
  "lidLowR",
  "earR",
  "wingR",
  "wingTipR",
  "frontTopL",
  "frontMiddleL",
  "frontLowL",
  "frontTopR",
  "frontMiddleR",
  "frontLowR",
  "hindTopL",
  "hindMiddleL",
  "hindLowL",
  "hindTopR",
  "hindMiddleR",
  "hindLowR",
  "tail0",
  "tail1",
  "tail2",
  "tail3",
  "tail4",
  "tail5",
] as const;
export type BoneName = (typeof boneNames)[number];

export type Kind = "hero" | "hatchling";

interface Rest {
  readonly position: Vector3;
  readonly quaternion: Quaternion;
  // Its turn in the model's frame at rest, and the inverse (to bring model axes into its own frame).
  readonly world: Quaternion;
  readonly inverse: Quaternion;
}

export interface BeastRig {
  readonly kind: Kind;
  // Stands on the ground and faces +z; the view places, turns and sizes it.
  readonly root: Group;
  readonly bones: Readonly<Record<BoneName, Bone>>;
  readonly holo: HoloUniforms;
  readonly meshes: readonly SkinnedMesh[];
  // The fur's shells (none for a hatchling or on the plainest quality): hidden while the dragon is a hologram.
  readonly shells: readonly SkinnedMesh[];
  readonly rest: (bone: Bone) => Rest;
  readonly dispose: () => void;
}

const meshNames: readonly MeshName[] = [
  "Bandana",
  "Dark",
  "Eyes",
  "Fur",
  "Gold",
  "Horn",
  "Liner",
  "Mouth",
  "Nose",
  "Shirt",
  "Wing",
];
const isMeshName = (name: string): name is MeshName =>
  meshNames.some((known) => known === name);
// What a hatchling does not wear.
const outfit: readonly MeshName[] = ["Bandana", "Gold", "Shirt"];

export function buildBeast(
  template: Group,
  kind: Kind,
  detail: number,
): BeastRig {
  const root = new Holder();
  const model = clone(template);
  root.add(model);
  const holo = createHolo();
  const materials: BeastMaterials = createMaterials(holo, detail);
  const meshes: SkinnedMesh[] = [];
  const found = new Map<string, Bone>();
  model.traverse((object) => {
    if (object instanceof Bone) found.set(object.name, object);
    if (object instanceof SkinnedMesh && isMeshName(object.name)) {
      object.material = materials[object.name];
      object.frustumCulled = false;
      object.castShadow = detail > 0;
      object.visible = kind === "hero" || !outfit.includes(object.name);
      meshes.push(object);
    }
  });
  const fur = meshes.find((mesh) => mesh.name === "Fur");
  const shells =
    fur === undefined || kind === "hatchling"
      ? { dispose: () => undefined, meshes: [] }
      : growFur(fur, shellsFor(detail));
  const bones = bonesOf(found);
  root.updateMatrixWorld(true);
  const rests = new Map<Bone, Rest>();
  for (const bone of found.values()) {
    const world = bone.getWorldQuaternion(new Quaternion());
    rests.set(bone, {
      inverse: world.clone().invert(),
      position: bone.position.clone(),
      quaternion: bone.quaternion.clone(),
      world,
    });
  }
  const none: Rest = {
    inverse: new Quaternion(),
    position: new Vector3(),
    quaternion: new Quaternion(),
    world: new Quaternion(),
  };
  return {
    bones,
    dispose: () => {
      materials.dispose();
      shells.dispose();
    },
    holo,
    kind,
    meshes,
    rest: (bone) => rests.get(bone) ?? none,
    root,
    shells: shells.meshes,
  };
}

// Every named bone, found in the model (a stand-in where the model has none, so a pose never fails).
function bonesOf(found: ReadonlyMap<string, Bone>): Record<BoneName, Bone> {
  const bones: Partial<Record<BoneName, Bone>> = {};
  for (const name of boneNames) bones[name] = found.get(name) ?? new Bone();
  return {
    ...Object.fromEntries(boneNames.map((name) => [name, new Bone()])),
    ...bones,
  } satisfies Record<string, Bone> as Record<BoneName, Bone>;
}

const local = new Vector3();
const spin = new Quaternion();

// Turns a bone by `angle` radians about `axis` (in the model's frame at rest), on top of whatever turn it has.
export function turn(
  rig: BeastRig,
  bone: Bone,
  axis: Vector3,
  angle: number,
): void {
  if (angle === 0) return;
  local.copy(axis).applyQuaternion(rig.rest(bone).inverse);
  bone.quaternion.multiply(spin.setFromAxisAngle(local.normalize(), angle));
}

// Puts every bone back where it rests.
export function resetBeast(rig: BeastRig): void {
  for (const name of boneNames) {
    const bone = rig.bones[name];
    const rest = rig.rest(bone);
    bone.position.copy(rest.position);
    bone.quaternion.copy(rest.quaternion);
    bone.scale.set(1, 1, 1);
  }
}
