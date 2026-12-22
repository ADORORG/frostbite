import {
  AnimationMixer,
  Bone,
  DoubleSide,
  FrontSide,
  type Group,
  Group as Holder,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  Quaternion,
  SkinnedMesh,
  Vector3,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import type { DragonId } from "../dragons/catalog.ts";
import type { DragonModel, Look } from "../dragons/load.ts";
import { type BoneName, boneNames, official } from "../dragons/rig-map.ts";
import { blinkLids, type Lid } from "./clips.ts";
import { createHolo, type HoloUniforms, withHolo } from "./holo.ts";
import { dressDragon, girls, type Outfit, type OutfitId } from "./outfit.ts";

export { type BoneName, boneNames } from "../dragons/rig-map.ts";

// One Pocket Dragon, from its official model: its own copy of the skeleton (so the hero, the hatchlings and the carousel's dragons each
// move on their own), its own materials (so each beams in on its own), the rest pose of every bone to pose from, and a mixer for the
// official clips. Bones are turned about axes given in the model's own frame (x to its left, y up, z the way it faces), whatever way the
// rig points them: `turn` works the axis into the bone's own frame at rest, so "nod the head" is the same call for every bone.
export type Kind = "hero" | "hatchling" | "cast";

interface Rest {
  readonly position: Vector3;
  readonly quaternion: Quaternion;
  readonly scale: Vector3;
  // Its turn in the model's frame at rest, and the inverse (to bring model axes into its own frame).
  readonly world: Quaternion;
  readonly inverse: Quaternion;
}

export interface BeastRig {
  readonly kind: Kind;
  readonly id: DragonId;
  // Stands on the ground and faces +z; the view places, turns and sizes it.
  readonly root: Group;
  readonly bones: Readonly<Record<BoneName, Bone>>;
  // The upper lids' bones, with the official blink's open and shut turns.
  readonly blink: readonly Lid[];
  readonly holo: HoloUniforms;
  readonly meshes: readonly SkinnedMesh[];
  readonly outfit: Outfit | null;
  readonly mixer: AnimationMixer;
  // What it rolls over about (the middle of its body at rest, in the model's frame), and its size against the stances' measure.
  readonly centre: Vector3;
  readonly size: number;
  readonly rest: (bone: Bone) => Rest;
  readonly dispose: () => void;
}

// The official dragons stand about half a metre tall; the stances were measured for one about three quarters of a metre tall.
const stanceSize = 0.66;

// Of clear gel with its bones showing through it, as the official Acid is: seen through, tinted with the model's own colour.
const clearness = 0.42;

function materialOf(
  mesh: Mesh,
  look: Look | undefined,
  holo: HoloUniforms,
): Material {
  const given = Array.isArray(mesh.material) ? undefined : mesh.material;
  const name = given?.name ?? "";
  const eye = /iris/iu.test(name);
  const gel = given instanceof MeshPhysicalMaterial && given.transmission > 0;
  const material = new MeshStandardMaterial({
    depthWrite: look?.blend !== true,
    map: look?.map ?? null,
    metalness: 0,
    name,
    normalMap: look?.normalMap ?? null,
    roughness: eye ? 0.22 : gel || look?.blend === true ? 0.05 : 0.82,
    side: look?.double === true && !gel ? DoubleSide : FrontSide,
    transparent: gel || look?.blend === true,
  });
  // The parts with no picture of their own (the tongue) keep the model's colour.
  if ((look?.map ?? null) === null && given instanceof MeshStandardMaterial)
    material.color.copy(given.color);
  if (gel) {
    material.color.copy(given.color);
    material.emissive.copy(given.color).multiplyScalar(0.12);
    material.opacity = clearness;
  }
  return withHolo(material, holo);
}

export function buildBeast(
  model: DragonModel,
  id: DragonId,
  kind: Kind,
  detail: number,
  dress: OutfitId = kind === "hero" ? "street" : "bare",
): BeastRig {
  const root = new Holder();
  const copy: Object3D = clone(model.scene);
  root.add(copy);
  const holo = createHolo();
  const meshes: SkinnedMesh[] = [];
  const materials: Material[] = [];
  const found = new Map<string, Bone>();
  copy.traverse((object) => {
    if (object instanceof Bone) found.set(object.name, object);
    if (object instanceof SkinnedMesh) {
      const name = Array.isArray(object.material) ? "" : object.material.name;
      const material = materialOf(object, model.looks.get(name), holo);
      object.material = material;
      materials.push(material);
      object.frustumCulled = false;
      object.castShadow = detail > 0 && kind !== "cast";
      meshes.push(object);
    }
  });
  const bones = bonesOf(found);
  root.updateMatrixWorld(true);
  const rests = new Map<Bone, Rest>();
  for (const bone of found.values()) {
    const world = bone.getWorldQuaternion(new Quaternion());
    rests.set(bone, {
      inverse: world.clone().invert(),
      position: bone.position.clone(),
      quaternion: bone.quaternion.clone(),
      scale: bone.scale.clone(),
      world,
    });
  }
  const body = bones.body.getWorldPosition(new Vector3());
  const outfit =
    dress === "bare"
      ? null
      : dressDragon(meshes, bones, dress, holo, girls.includes(id));
  return {
    blink: blinkLids(found),
    bones,
    centre: body.add(new Vector3(0, 0.03, 0.04)),
    dispose: () => {
      for (const material of materials) material.dispose();
      outfit?.dispose();
    },
    holo,
    id,
    kind,
    meshes,
    mixer: new AnimationMixer(copy),
    outfit,
    rest: (bone) => rests.get(bone) ?? none,
    root,
    size: stanceSize,
  };
}

const none: Rest = {
  inverse: new Quaternion(),
  position: new Vector3(),
  quaternion: new Quaternion(),
  scale: new Vector3(1, 1, 1),
  world: new Quaternion(),
};

// Every named bone, found in the model (a stand-in where the model has none, so a pose never fails).
function bonesOf(found: ReadonlyMap<string, Bone>): Record<BoneName, Bone> {
  const pick = (name: BoneName): Bone =>
    found.get(official[name]) ?? new Bone();
  const bones: Partial<Record<BoneName, Bone>> = {};
  for (const name of boneNames) bones[name] = pick(name);
  if (!hasEvery(bones)) throw new Error("a bone is missing");
  return bones;
}

const hasEvery = (
  bones: Partial<Record<BoneName, Bone>>,
): bones is Record<BoneName, Bone> =>
  boneNames.every((name) => bones[name] !== undefined);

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
  rig.root.traverse((object) => {
    if (!(object instanceof Bone)) return;
    const rest = rig.rest(object);
    object.position.copy(rest.position);
    object.quaternion.copy(rest.quaternion);
    object.scale.copy(rest.scale);
  });
}
