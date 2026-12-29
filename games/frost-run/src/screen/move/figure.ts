import {
  Bone,
  Group,
  Mesh,
  Object3D,
  Skeleton,
  SkinnedMesh,
  type Vector3,
} from "three";

import {
  at,
  bonesOf,
  type CreatureName,
  eyesOf,
  shapeOf,
} from "../body/shape.ts";
import {
  createEyes,
  createSkin,
  type Eyes,
  eyeShape,
  type Skin,
  type SkinLook,
} from "../body/skin.ts";

// A creature that can be posed: its skin on its bones, and its eyes on its head. Every frame starts from rest (`rest`), and each layer of
// movement adds its own turns to that, so no layer has to know what another did.
export class Figure {
  readonly root = new Group();
  readonly skin: Skin;
  readonly eyes: readonly Eyes[];
  private readonly bones = new Map<string, Bone>();
  private readonly home = new Map<Bone, Vector3>();
  private readonly nowhere = new Object3D();
  private readonly skinned: SkinnedMesh;

  constructor(
    readonly name: CreatureName,
    look: SkinLook,
    lid: string,
  ) {
    const bones = bonesOf(name);
    for (const bone of bones) {
      this.bones.set(bone.name, bone);
      this.home.set(bone, bone.position.clone());
    }
    this.skin = createSkin(look);
    this.skinned = new SkinnedMesh(shapeOf(name), this.skin.material);
    this.skinned.castShadow = true;
    // (Its bones carry it well out of the box it was made in.)
    this.skinned.frustumCulled = false;
    for (const bone of bones)
      if (!(bone.parent instanceof Bone)) this.skinned.add(bone);
    this.skinned.updateMatrixWorld(true);
    this.skinned.bind(new Skeleton(bones));
    this.root.add(this.skinned);
    const head = this.bones.get("head");
    const at0 = head?.getWorldPosition(this.root.position.clone());
    this.eyes = eyesOf(name).flatMap((spec) =>
      [1, -1].map((side) => {
        const eyes = createEyes(spec, lid);
        const ball = new Mesh(eyeShape, eyes.material);
        ball.position.set(
          at(spec.at, 0) * side - (at0?.x ?? 0),
          at(spec.at, 1) - (at0?.y ?? 0),
          at(spec.at, 2) - (at0?.z ?? 0),
        );
        ball.rotation.y = (spec.out * side * Math.PI) / 180;
        ball.scale.set(spec.size, spec.size * 1.18, spec.size * 0.34);
        (head ?? this.skinned).add(ball);
        return eyes;
      }),
    );
  }

  has(name: string): boolean {
    return this.bones.has(name);
  }

  // The bone by its name; a pose written for a hero with a tail does nothing to one without.
  bone(name: string): Object3D {
    return this.bones.get(name) ?? this.nowhere;
  }

  homeOf(name: string): Vector3 {
    const bone = this.bones.get(name);
    return (
      (bone === undefined ? undefined : this.home.get(bone)) ??
      this.nowhere.position
    );
  }

  rest(): void {
    for (const [bone, home] of this.home) {
      bone.position.copy(home);
      bone.rotation.set(0, 0, 0);
      bone.scale.set(1, 1, 1);
    }
  }

  // Adds a turn, in radians: about its side (forward), about its own upright (left), and about the way it faces (over to its right).
  turn(name: string, x: number, y = 0, z = 0): void {
    const { rotation } = this.bone(name);
    rotation.set(rotation.x + x, rotation.y + y, rotation.z + z);
  }

  // The same turn for a left and a right limb, mirrored.
  both(name: string, x: number, y = 0, z = 0): void {
    this.turn(`${name}.L`, x, y, z);
    this.turn(`${name}.R`, x, -y, -z);
  }

  shift(name: string, x: number, y: number, z: number): void {
    const { position } = this.bone(name);
    position.set(position.x + x, position.y + y, position.z + z);
  }

  stretch(name: string, wide: number, high: number): void {
    const { scale } = this.bone(name);
    scale.set(scale.x * wide, scale.y * high, scale.z * wide);
  }

  gaze(x: number, y: number): void {
    for (const eye of this.eyes) eye.look.set(x, y);
  }

  lids(shut: number, glad: number): void {
    for (const eye of this.eyes) {
      eye.shut.value = shut;
      eye.glad.value = glad;
    }
  }

  dispose(): void {
    this.skinned.skeleton.dispose();
    this.skin.material.dispose();
    for (const eye of this.eyes) eye.material.dispose();
    this.root.removeFromParent();
  }
}
