import {
  type Bone,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Quaternion,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  Vector3,
} from "three";

import { type Back, createBack } from "./back.ts";
import { dressElder } from "./hair.ts";
import { bonesOf, loadElder, measures, shapeOf } from "./load.ts";
import {
  clawLook,
  type ElderClock,
  elderClock,
  eyeLook,
  hideLook,
  wingLook,
} from "./looks.ts";
import { type Carriage, createLegs, pitched } from "./legs.ts";
import type { ElderPose } from "./poses.ts";
import type { Steps } from "./tread.ts";

// The ancient dragon the eggs make of themselves: eight metres of it sitting up, horned, bearded, torn-winged, moss on its shoulders, one
// horn broken off so long ago the break is worn smooth. Its hide, wings and claws hang from one set of bones; its eyes, lids, beard, mane
// and rings from its head and neck.
export interface Elder {
  readonly group: Group;
  readonly clock: ElderClock;
  // Whether it has been read and can be shown.
  ready(): boolean;
  prepare(): void;
  pose(pose: ElderPose, dt: number, time?: number, steps?: Steps): void;
  // Where its mouth is, and the way it breathes; and where its chest is.
  mouth(point: Vector3, way: Vector3): void;
  // The flat place on its brow, between its horns, and how far it is tipped (0 to 1): where a little one may stand.
  seat(into: Vector3, turned?: Quaternion): Vector3;
  // The way up its back.
  back(): Back | null;
}

// How far each joint of its neck bends, held high and brought down to the floor, and drawn back; up out of its shoulders once it stands, and
// out before it as it flies.
const neck = [
  { bow: 1.22, coil: -0.16, name: "neck1", reach: 0.2, rise: -0.3, turn: 0.26 },
  {
    bow: 0.74,
    coil: -0.3,
    name: "neck2",
    reach: 0.12,
    rise: -0.16,
    turn: 0.26,
  },
  { bow: 0.3, coil: 0.1, name: "neck3", reach: 0, rise: 0.06, turn: 0.22 },
  {
    bow: -0.28,
    coil: 0.34,
    name: "neck4",
    reach: -0.16,
    rise: 0.12,
    turn: 0.16,
  },
] as const;

export function createElder(): Elder {
  const group = new Group();
  group.name = "elder";
  const clock = elderClock();
  const bones = new Map<string, Bone>();
  const joints = new Map<string, Vector3>();
  const lids: Mesh[] = [];
  let asked = false;
  let made = false;
  let carry: ((now: Carriage) => void) | null = null;
  let way: Back | null = null;
  let was = 0;
  let swing = 0;
  const build = async (): Promise<void> => {
    const pictures = await loadElder();
    const all = bonesOf();
    const root = all[0];
    if (root === undefined) return;
    root.updateMatrixWorld(true);
    for (const bone of all) {
      bones.set(bone.name, bone);
      joints.set(bone.name, bone.getWorldPosition(new Vector3()));
    }
    const skeleton = new Skeleton([...all]);
    group.add(root);
    const hide = hideLook(pictures, clock);
    const looks = {
      claws: clawLook(),
      hide,
      wings: wingLook(pictures, clock),
    } as const;
    for (const part of ["hide", "wings", "claws"] as const) {
      const mesh = new SkinnedMesh(shapeOf(part), looks[part]);
      mesh.bind(skeleton);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    dressElder(bones, joints, pictures, clock);
    const head = bones.get("head");
    const from = joints.get("head");
    if (head !== undefined && from !== undefined) {
      const ball = new SphereGeometry(measures.eye, 28, 20);
      // Its picture lies flat on the front of it.
      const at = ball.getAttribute("position");
      const uv = ball.getAttribute("uv");
      for (let i = 0; i < at.count; i += 1)
        uv.setXY(
          i,
          0.5 + (0.5 * at.getX(i)) / measures.eye,
          at.getZ(i) < 0 ? 0.01 : 0.5 - (0.5 * at.getY(i)) / measures.eye,
        );
      const cloudy = eyeLook(pictures, clock);
      const skin = new MeshStandardMaterial({
        color: "#3a4034",
        roughness: 0.8,
      });
      measures.eyes.forEach((eye, k) => {
        const side = k === 0 ? 1 : -1;
        const holder = new Group();
        holder.position.copy(eye).sub(from);
        // Set in the sides of its head, looking forward and out.
        holder.rotation.y = side * 0.78;
        holder.add(new Mesh(ball, cloudy));
        for (const upper of [true, false]) {
          const lid = new Mesh(
            new SphereGeometry(
              measures.eye * 1.07,
              24,
              10,
              0,
              Math.PI * 2,
              0,
              Math.PI / 2,
            ),
            skin,
          );
          lid.userData.upper = upper;
          lids.push(lid);
          holder.add(lid);
        }
        head.add(holder);
      });
    }
    carry = createLegs(group, bones, joints);
    way = createBack(group, bones, joints);
    made = true;
  };
  const turnOf = (name: string, x: number, y = 0, z = 0): void => {
    bones.get(name)?.rotation.set(x, y, z, "YXZ");
  };
  return {
    clock,
    group,
    mouth(point, way) {
      const head = bones.get("head");
      if (head === undefined) {
        point.copy(group.position).setY(6);
        way.set(Math.sin(group.rotation.y), 0, Math.cos(group.rotation.y));
        return;
      }
      head.updateWorldMatrix(true, false);
      way.set(0, -0.12, 1).transformDirection(head.matrixWorld);
      point.set(0, -0.2, 1.9).applyMatrix4(head.matrixWorld);
    },
    pose(pose, dt, time = 0, steps) {
      if (!made) return;
      const { beat, bow, breath, coil, jaw, nod, tail, tilt, turn, wings } =
        pose;
      const { fly, stand } = pose;
      // Its back goes over as it gets up; its neck comes up out of that, and its head stays level.
      const over = pitched(stand, fly);
      let bent = over;
      for (const joint of neck) {
        const x =
          joint.bow * bow +
          joint.coil * coil +
          joint.rise * stand * (1 - fly) +
          joint.reach * fly;
        bent += x;
        turnOf(joint.name, x, joint.turn * turn, 0);
      }
      // Its head stays level as its neck goes down, and nods on top of that.
      turnOf("head", -bent * 0.86 - nod, 0.1 * turn, tilt);
      // (Its mouth was shaped a little open.)
      turnOf("jaw", -0.17 + 0.62 * jaw);
      const chest = bones.get("chest");
      if (chest !== undefined) {
        chest.scale.setScalar(1 + 0.014 * breath);
        chest.rotation.x = 0.05 * bow - 0.03 * coil - 0.008 * breath;
        for (const hung of chest.children)
          hung.scale.setScalar(1 / chest.scale.x);
      }
      const shut = 1 - wings;
      for (const side of ["L", "R"] as const) {
        const s = side === "L" ? 1 : -1;
        // The arm swings back and down, the forearm folds against it, and the fingers close like a fan.
        turnOf(
          `wing${side}`,
          -0.55 * shut + 0.1 * beat,
          s * (0.95 * shut - 0.1),
          s * (-0.2 * shut + 0.42 * beat),
        );
        turnOf(`fore${side}`, 0.5 * shut, s * 0.1 * shut, s * (-1.75 * shut));
        for (let f = 1; f <= 4; f += 1)
          turnOf(
            `finger${side}${String(f)}`,
            0.12 * shut * f,
            0,
            s * (-(2.05 - 0.42 * f) * shut + 0.12 * beat),
          );
      }
      for (const lid of lids) {
        const upper = lid.userData.upper === true;
        lid.rotation.x = upper
          ? -0.62 + 1.75 * pose.lids
          : Math.PI + 0.85 - 0.45 * pose.lids;
      }
      carry?.({ fly, stand, steps: steps ?? null, tail, time });
      const speed = dt > 0 ? (turn - was) / dt : 0;
      was = turn;
      swing += (-speed * 0.5 - swing) * (1 - Math.exp(-3 * dt));
      clock.swing.value = Math.max(-0.5, Math.min(0.5, swing));
    },
    back: () => way,
    seat(into, turned) {
      const head = bones.get("head");
      if (head === undefined) return into.copy(group.position).setY(7);
      head.updateWorldMatrix(true, false);
      if (turned !== undefined) head.getWorldQuaternion(turned);
      return into.set(0, 0.79, 0.86).applyMatrix4(head.matrixWorld);
    },
    prepare() {
      if (asked) return;
      asked = true;
      void build();
    },
    ready: () => made,
  };
}
