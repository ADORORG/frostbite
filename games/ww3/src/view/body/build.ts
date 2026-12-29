import {
  Bone,
  BufferGeometry,
  Color,
  Group,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { Wrestler } from "../../roster/index.ts";
import { bodyClay, ink, skinClay } from "../clay.ts";
import { baseFor } from "./base.ts";
import { faceOf } from "./face.ts";
import type { Frame } from "./frame.ts";
import { at, joints } from "./joints.ts";
import { createKit } from "./kit.ts";
import { outfitOf } from "./outfit.ts";
import { restyled, styleFor } from "./styles.ts";
import { buildOf, dressOf, type Build, type Dress } from "./palette.ts";
import { regions } from "./shape.ts";
import { statureOf, type Stature } from "./stature.ts";

// A wrestler, built: a skeleton of 66 joints, the melted body of their species in their colours (grown to their build), and everything
// they wear and hold merged into one more mesh on the same skeleton; coily hair and a painted emblem ride the joints they belong to.
// Two draws (and a few for hair and emblem) paint a whole wrestler.
export interface Body {
  readonly bones: readonly Bone[];
  // What they carry to the ring, shown on the way in and when they celebrate (null if nothing).
  readonly held: SkinnedMesh | null;
  readonly build: Build;
  readonly dress: Dress;
  readonly frame: Frame;
  readonly group: Group;
  readonly mesh: SkinnedMesh;
  readonly pieces: SkinnedMesh;
  // How tall they stand and how big their head is.
  readonly stature: Stature;
  readonly wrestler: Wrestler;
  dispose(): void;
}

const bodyInk = ink(0.011);
const piecesInk = ink(0.0065, true);

function skeletonOf(frame: Frame): Bone[] {
  const bones = joints.map((spec, index) => {
    const bone = new Bone();
    bone.name = spec.name;
    bone.position.copy(frame.local[index] ?? new Vector3());
    bone.quaternion.copy(frame.rest[index] ?? new Quaternion());
    return bone;
  });
  joints.forEach((spec, index) => {
    const bone = bones[index];
    const parent = spec.parent === null ? undefined : bones[at(spec.parent)];
    if (bone !== undefined && parent !== undefined) parent.add(bone);
  });
  return bones;
}

export interface BodyOptions {
  // Smaller is finer: about 1.1 for a close-up, 1.6 in the ring, 2.4 far off.
  readonly detail: number;
  // How blinged out, 0 to 5.
  readonly bling: number;
  // How much hair to grow, 0.2 to 1.
  readonly amount: number;
}

// Where a wrestler is, near enough, whatever they do: told outright, or the first picture of them would stop to work it out from every
// corner of their skin.
const whole = new Sphere(new Vector3(0, 1, 0), 2.2);
const bounded = (mesh: SkinnedMesh): SkinnedMesh => {
  mesh.boundingSphere = whole;
  return mesh;
};

function piecesMesh(
  geometries: BufferGeometry[],
  skeleton: Skeleton,
  group: Group,
  inkMaterial: ReturnType<typeof ink>,
): SkinnedMesh {
  const merged = mergeGeometries(geometries) ?? new BufferGeometry();
  for (const piece of geometries) piece.dispose();
  const mesh = bounded(new SkinnedMesh(merged, bodyClay()));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const line = bounded(new SkinnedMesh(merged, inkMaterial));
  line.frustumCulled = false;
  mesh.add(line);
  group.add(mesh);
  mesh.bind(skeleton);
  line.bind(skeleton);
  return mesh;
}

export function createBody(wrestler: Wrestler, options: BodyOptions): Body {
  const { detail } = options;
  const style = styleFor(wrestler.look, wrestler.fighter.index);
  const look = restyled(wrestler.look, style);
  const base = baseFor(look.species, detail);
  const { frame } = base;
  const dress = dressOf(look);
  const stature = statureOf(
    look,
    wrestler.fighter.weight,
    wrestler.fighter.index,
  );
  const build = {
    ...buildOf(look, wrestler.fighter.weight, wrestler.fighter.style),
    height: stature.scale,
  };
  const bones = skeletonOf(frame);
  const group = new Group();
  const root = bones[0] ?? new Bone();
  group.add(root);
  group.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  const skin = skinClay(
    regions.map((name) => new Color(dress.colour[name])),
    regions.map((name) => [dress.soft[name], dress.metal[name]] as const),
  );
  // The melted body is shared by every wrestler of the species and kept, so only this wrestler's own skin material is let go.
  const mesh = bounded(new SkinnedMesh(base.geometry, skin));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.morphTargetInfluences = [...build.influences];
  group.add(mesh);
  mesh.bind(skeleton);
  // The ink line round the body: the same skin, a little fatter, inside out, moving with the same joints and builds.
  const line = bounded(new SkinnedMesh(base.geometry, bodyInk));
  line.morphTargetInfluences = mesh.morphTargetInfluences;
  line.frustumCulled = false;
  group.add(line);
  line.bind(skeleton);
  const kit = createKit(frame);
  const carried = createKit(frame);
  faceOf(kit, base.plan, look, dress);
  const outfit = outfitOf(kit, carried, {
    amount: options.amount,
    bling: options.bling,
    bones,
    build,
    dress,
    look,
    plan: base.plan,
    style,
  });
  const pieces = piecesMesh(kit.pieces, skeleton, group, piecesInk);
  const held = outfit.carries
    ? piecesMesh(carried.pieces, skeleton, group, piecesInk)
    : null;
  if (held !== null) held.visible = false;
  group.scale.setScalar(build.height);
  bones[at("head")]?.scale.setScalar(stature.head);
  return {
    bones,
    build,
    dispose() {
      group.removeFromParent();
      skin.dispose();
      pieces.geometry.dispose();
      held?.geometry.dispose();
      for (const extra of outfit.attached) extra.removeFromParent();
      skeleton.dispose();
    },
    dress,
    frame,
    group,
    held,
    mesh,
    pieces,
    stature,
    wrestler,
  };
}
