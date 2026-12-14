import { type Bone, Group, Mesh, SphereGeometry, Vector3 } from "three";

import { braceletPieces, chainPieces } from "./bling.ts";
import { buildHead, type Head } from "./head.ts";
import { type Bandana, buildBandana } from "./headband.ts";
import {
  armPieces,
  haunchPicture,
  legPieces,
  limbPicture,
  limbSizes,
} from "./limbs.ts";
import type { DragonLook } from "./look.ts";
import { createMaterials } from "./materials.ts";
import { linear } from "./paint.ts";
import { joint, meshOf } from "./parts.ts";
import { tint } from "./shapes.ts";
import { buildTail } from "./tail.ts";
import { buildTorso } from "./torso.ts";
import { buildWing, type Wing } from "./wings.ts";

// A whole dragon, jointed so every part can move: the body leans and bobs at the hips, the spine and chest bend, the neck and head turn,
// the jaw opens, the eyes look and blink, the arms swing at shoulder, elbow and wrist, the legs step at hip, knee and ankle, the wings
// flap and fold, and the tail swings bone by bone. It stands on the ground at its root, facing +z.
export interface Limb {
  readonly top: Group;
  readonly middle: Group;
  readonly end: Group;
}

export interface DragonRig {
  readonly look: DragonLook;
  readonly root: Group;
  readonly hips: Group;
  readonly spine: Group;
  readonly chest: Group;
  readonly neck: Group;
  readonly head: Group;
  readonly face: Head;
  readonly bandana: Bandana | null;
  readonly arms: readonly [Limb, Limb];
  readonly legs: readonly [Limb, Limb];
  readonly wings: readonly [Wing, Wing];
  readonly tail: readonly Bone[];
  // Where things sit when standing, for the motion to measure from.
  readonly hipHeight: number;
  readonly dispose: () => void;
}

// Where each joint sits from the one it hangs from, standing, in metres: the hips above the ground, the spine, chest, neck and head up
// from them, the head's centre above the head joint, the shoulders and hips out to the sides, the tail's root and the wings' roots.
interface Layout {
  readonly hips: number;
  readonly spine: number;
  readonly torso: number;
  readonly chest: number;
  readonly neck: number;
  readonly headLift: number;
  // How much bigger than its model the head is drawn (with its horns, ears, fur and bandana): the big head of a Pocket Dragon.
  readonly headScale: number;
  readonly shoulder: Vector3;
  readonly hip: Vector3;
  readonly tail: Vector3;
  readonly wing: Vector3;
  readonly neckRing: Vector3;
}

const layouts: Record<DragonLook["kind"], Layout> = {
  hatchling: {
    chest: 0.1,
    headLift: 0.15,
    headScale: 1,
    hip: new Vector3(0.082, -0.03, 0.02),
    hips: 0.15,
    neck: 0.08,
    neckRing: new Vector3(0, 0.07, 0.01),
    shoulder: new Vector3(0.118, 0.015, 0.035),
    spine: 0.03,
    tail: new Vector3(0, -0.06, -0.11),
    torso: 0.045,
    wing: new Vector3(0.06, 0.06, -0.11),
  },
  tiger: {
    chest: 0.13,
    headLift: 0.205,
    headScale: 1.3,
    hip: new Vector3(0.085, -0.015, 0.01),
    hips: 0.238,
    neck: 0.1,
    neckRing: new Vector3(0, 0.088, 0.012),
    shoulder: new Vector3(0.152, 0.058, 0),
    spine: 0.04,
    tail: new Vector3(0, -0.035, -0.125),
    torso: 0.085,
    wing: new Vector3(0.07, 0.05, -0.135),
  },
};

export function buildDragon(look: DragonLook, detail: number): DragonRig {
  const kit = createMaterials(look);
  const plan = layouts[look.kind];
  const size = limbSizes(look);
  const root = new Group();
  root.name = look.kind;
  const hips = joint("hips", 0, plan.hips, 0, root);
  const spine = joint("spine", 0, plan.spine, 0, hips);
  const torso = buildTorso(look, kit, detail);
  torso.body.position.y = plan.torso;
  spine.add(torso.body);
  const chest = joint("chest", 0, plan.chest, 0, spine);
  const neck = joint("neck", 0, plan.neck, 0.005, chest);
  const head = joint("head", 0, 0.03, 0.015, neck);
  const face = buildHead(look, kit, detail);
  face.root.position.set(0, plan.headLift, 0.015);
  face.root.scale.setScalar(plan.headScale);
  head.add(face.root);
  const bandana = look.dressed
    ? buildBandana(look, kit, face.root, detail)
    : null;
  if (look.dressed) chest.add(meshOf(chainPieces(plan.neckRing), kit.gold));
  const limbSize = detail >= 1 ? 256 : 128;
  const limbSkin = kit.painted(limbPicture(look, limbSize));
  const haunchSkin = kit.painted(haunchPicture(look, limbSize));
  const arm = (side: number, index: number): Limb => {
    const pieces = armPieces(look, detail);
    const top = joint(
      `shoulder-${side}`,
      side * plan.shoulder.x,
      plan.shoulder.y,
      plan.shoulder.z,
      chest,
    );
    const middle = joint(`elbow-${side}`, 0, -size.upperArm, 0.005, top);
    const end = joint(`wrist-${side}`, 0, -size.foreArm, 0.008, middle);
    top.add(meshOf([pieces.upper], limbSkin));
    middle.add(meshOf([pieces.fore], limbSkin));
    end.add(
      meshOf([pieces.paw], kit.tinted),
      meshOf([pieces.claws], kit.tinted),
    );
    const sleeve = torso.sleeves[index];
    if (sleeve !== undefined && torso.sleeveMaterial !== null)
      top.add(meshOf([sleeve], torso.sleeveMaterial));
    if (look.dressed) end.add(meshOf(braceletPieces(size.thick), kit.gold));
    return { end, middle, top };
  };
  const leg = (side: number): Limb => {
    const pieces = legPieces(look, detail);
    const top = joint(
      `hip-${side}`,
      side * plan.hip.x,
      plan.hip.y,
      plan.hip.z,
      hips,
    );
    const middle = joint(`knee-${side}`, 0, -size.thigh, 0.03, top);
    const end = joint(`ankle-${side}`, 0, -size.shin, -0.012, middle);
    top.add(meshOf([pieces.thigh], haunchSkin));
    middle.add(meshOf([pieces.shin], limbSkin));
    end.add(
      meshOf([pieces.foot], kit.tinted),
      meshOf([pieces.claws], kit.tinted),
    );
    return { end, middle, top };
  };
  const arms: readonly [Limb, Limb] = [arm(1, 0), arm(-1, 1)];
  const legs: readonly [Limb, Limb] = [leg(1), leg(-1)];
  const wings: readonly [Wing, Wing] = [
    buildWing(
      look,
      kit,
      1,
      chest,
      new Vector3(plan.wing.x, plan.wing.y, plan.wing.z),
    ),
    buildWing(
      look,
      kit,
      -1,
      chest,
      new Vector3(-plan.wing.x, plan.wing.y, plan.wing.z),
    ),
  ];
  const tail = buildTail(look, kit, hips, plan.tail, detail);
  const neckFur = tint(
    new SphereGeometry(look.kind === "tiger" ? 0.1 : 0.1, 18, 12).scale(
      1,
      0.85,
      0.95,
    ),
    linear(look.fur),
  );
  neck.add(meshOf([neckFur], kit.tinted));
  return {
    arms,
    bandana,
    chest,
    dispose() {
      root.traverse((part) => {
        if (part instanceof Mesh) part.geometry.dispose();
      });
      for (const material of kit.all()) material.dispose();
    },
    face,
    head,
    hipHeight: plan.hips,
    hips,
    legs,
    look,
    neck,
    root,
    spine,
    tail,
    wings,
  };
}
