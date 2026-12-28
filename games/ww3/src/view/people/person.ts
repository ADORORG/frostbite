import {
  Matrix4,
  type MeshStandardMaterial,
  Object3D,
  SkinnedMesh,
  Vector3,
} from "three";

import { type Clothes, clothsOf, sewn } from "./cloth.ts";
import type { Doing } from "./doing.ts";
import type { EyeLook } from "./eyes.ts";
import { faceOf, lookNames } from "./face.ts";
import { type HairLook, hairOf } from "./hair/hair.ts";
import { type Hands, handsOf } from "./hands.ts";
import type { Tone } from "./matter.ts";
import { createMotion } from "./motion.ts";
import { type GaitName, gaits, type MoveName } from "./moves.ts";
import {
  bindingsOf,
  coarser,
  giveLooks,
  type PackedPerson,
  shapeOf,
} from "./pack.ts";
import { buildRig } from "./rig.ts";
import { skinsOf } from "./skins.ts";

// Somebody, whole: a person modelled and dressed, hung on a skeleton with every joint of their fingers, with a face that feels, eyes that
// look, hair that moves, and hands that can bring a thing to their lips. (From the 3D people kit.)

export interface PersonLook {
  readonly clothes: Clothes;
  readonly eyes?: EyeLook;
  readonly gait: GaitName;
  readonly hair: HairLook;
  // Whether they have their jacket on, if they own one.
  readonly jacket?: boolean;
}

export interface PersonDetail {
  // 2 for a close-up, 1 for a phone, 0 for software and people far off; and how much of their hair to grow (0 to 1).
  readonly detail: number;
  readonly hairAmount: number;
  readonly tone?: Tone;
}

// A moment of their life: how fast they really go (metres a second) and turn (radians a second), how high the ground is, and what they
// look at.
export interface Moment {
  readonly dt: number;
  readonly ground?: (x: number, z: number) => number;
  readonly lookAt?: Vector3 | null;
  readonly speed?: number;
  readonly time: number;
  readonly turn?: number;
}

export interface Person extends Hands {
  act(doing: Doing | null, moment: Moment): void;
  dispose(): void;
  // Which recorded movement is on them, if any.
  doing(): MoveName | null;
  // How far the front of them stands out from the line of their back (metres).
  readonly front: {
    readonly belly: number;
    readonly chest: number;
    readonly heart: number;
  };
  hand(side: "L" | "R"): Vector3;
  readonly height: number;
  joint(name: string): Vector3;
  // How high the hips stand over the feet.
  readonly legs: number;
  place(x: number, z: number, heading: number): void;
  readonly root: Object3D;
  // How much they are talking (0 to 1): their lips shape words while they do.
  talk(much: number): void;
  thinHair(share: number): void;
}

const jacketParts = new Set(["jacket", "jacketKnit", "jacketMetal"]);
const faceParts = new Set(["face", "lash", "mouth"]);

// Measured on the body they were given: at the heart, the belly and between.
function frontOf(
  packed: PackedPerson,
  parts: readonly SkinnedMesh[],
): Person["front"] {
  const chest = packed.frames["chest"] ?? [];
  const [up = 0, out = 0] = [chest[10], chest[11]];
  const tall = packed.height;
  const furthest = (across: number, high: number): number => {
    let most = 0.1 * tall;
    for (const { geometry } of parts) {
      const at = geometry.getAttribute("position");
      for (let i = 0; i < at.count; i += 1)
        if (
          Math.abs(at.getX(i) - across * tall) < 0.03 * tall &&
          Math.abs(at.getY(i) - up - high * tall) < 0.02 * tall
        )
          most = Math.max(most, at.getZ(i) - out);
    }
    return most;
  };
  return {
    belly: furthest(0.045, -0.035) * 0.94,
    chest: furthest(0, 0.03) * 0.83,
    heart: furthest(-0.035, 0.085) * 0.93,
  };
}

let made = 0;

export function createPerson(
  packed: PackedPerson,
  look: PersonLook,
  { detail, hairAmount, tone = {} }: PersonDetail,
): Person {
  const rig = buildRig(packed.build, {
    bindings: bindingsOf(packed),
    legs: packed.legs,
    offsets: packed.offsets,
  });
  const stuffs: Readonly<Record<string, MeshStandardMaterial | undefined>> = {
    ...sewn(tone),
    ...clothsOf(tone, look.clothes),
    ...skinsOf(packed, tone),
  };
  const bones = packed.names.map((name) => rig.boneIndex(name));
  const root = new Object3D();
  root.add(rig.root);
  const still = new Matrix4();
  const meshes = new Map<string, SkinnedMesh>();
  const jacket = look.jacket ?? false;
  for (const part of packed.parts) {
    const stuff = stuffs[part.name];
    if (stuff === undefined) continue;
    if (jacketParts.has(part.name) && !jacket) continue;
    if (jacket && part.name === "cuffs") continue;
    const shape = shapeOf(part, (joint) => bones[joint] ?? 0);
    if (faceParts.has(part.name)) giveLooks(shape, part, lookNames);
    if (detail === 0) coarser(shape, faceParts.has(part.name) ? 0.009 : 0.022);
    // Under a jacket the shirt's sleeves are not drawn.
    else if (jacket && part.first !== undefined)
      shape.setDrawRange(0, part.first);
    const mesh = new SkinnedMesh(shape, stuff);
    mesh.name = part.name;
    mesh.bind(rig.skeleton, still);
    // (Its bounds are those of the pose it was modelled in; a body on the move leaves them.)
    mesh.frustumCulled = false;
    mesh.castShadow = part.name !== "lash" && part.name !== "mouth";
    mesh.receiveShadow = true;
    meshes.set(part.name, mesh);
    root.add(mesh);
  }
  const head = rig.joint("head");
  const face = faceOf(
    [...meshes.values()].filter((mesh) => faceParts.has(mesh.name)),
    head,
    packed,
    tone,
    look.eyes ?? {},
    detail,
  );
  const hair = hairOf(head, packed, tone, look.hair, {
    amount: hairAmount,
    detail,
  });
  // No two of them breathe, blink or sway in step.
  made += 1;
  const motion = createMotion(
    rig,
    face,
    hair,
    made * 977 + 31,
    gaits[look.gait],
  );
  const hands = handsOf(rig, packed, meshes.get("mouth")?.geometry, face);
  const front = frontOf(
    packed,
    ["top", "bottom", "bare"].flatMap((name) => meshes.get(name) ?? []),
  );
  const person: Person = {
    ...hands,
    act(doing, moment) {
      motion.update({
        dt: moment.dt,
        expression: doing?.expression ?? "calm",
        ground: moment.ground ?? (() => 0),
        lookAt: moment.lookAt ?? null,
        moving: doing?.moving ?? null,
        pose: doing?.pose ?? null,
        poseArms: doing?.arms === true,
        shut: doing?.shut,
        speed: moment.speed ?? 0,
        time: moment.time,
        turn: moment.turn ?? 0,
      });
      root.updateMatrixWorld(true);
      doing?.after?.(person);
      hands.eat(doing?.holds ?? null, doing?.mouth);
    },
    dispose() {
      root.removeFromParent();
      root.traverse((part) => {
        if (part instanceof SkinnedMesh) part.geometry.dispose();
      });
      rig.skeleton.dispose();
    },
    doing: () => motion.doing(),
    front,
    hand: (side) => rig.joint(`wrist${side}`).getWorldPosition(new Vector3()),
    height: packed.height,
    joint: (name) => rig.joint(name).getWorldPosition(new Vector3()),
    legs: rig.legLength,
    place(x, z, heading) {
      rig.root.position.set(x, rig.root.position.y, z);
      rig.root.rotation.y = heading;
    },
    root,
    talk(much) {
      face.talk(much);
    },
    thinHair: hair.thin,
  };
  return person;
}
