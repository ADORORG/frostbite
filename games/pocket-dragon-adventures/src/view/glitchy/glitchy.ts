import {
  type Bone,
  BoxGeometry,
  BufferAttribute,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  Vector3,
} from "three";

import { bonesFrom, skinnedShape } from "../skinned.ts";
import { eyes, eyeSize, loadGlitchy, packed } from "./load.ts";
import {
  type GlitchyClock,
  glitchyClock,
  glitchyEye,
  glitchyGhost,
  glitchySkin,
} from "./looks.ts";
import type { GlitchyPose } from "./poses.ts";

// Glitchy, whole: a metre tall as it is made (`group` is scaled), on its own bones, with lids that shut, and the squares that keep coming off
// the end of its tail.
export interface Glitchy {
  readonly group: Group;
  readonly clock: GlitchyClock;
  prepare(): void;
  ready(): boolean;
  pose(pose: GlitchyPose, time: number): void;
  // Where a bone is, or a place against it, in the world.
  at(bone: string, into: Vector3, off?: Vector3): Vector3;
}

const crumbs = 30;
const bit = (k: number): number => {
  const v = Math.sin(k * 91.7 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};
const shades = ["#38f3ff", "#ff5fd2", "#5beac6", "#f2fff9"].map(
  (one) => new Color(one),
);
const lidDark = new Color("#0c2f2c");
const lidTint = new Color();
const matrix = new Matrix4();
const spot = new Vector3();
const from = new Vector3();
const way = new Vector3();

export function createGlitchy(): Glitchy {
  const group = new Group();
  group.name = "glitchy";
  const clock = glitchyClock();
  const bones = new Map<string, Bone>();
  const lids: Mesh[] = [];
  const squares = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
    crumbs,
  );
  squares.frustumCulled = false;
  for (let k = 0; k < crumbs; k += 1)
    squares.setColorAt(k, shades[k % shades.length] ?? new Color("#ffffff"));
  group.add(squares);
  let asked = false;
  let made = false;
  const build = async (): Promise<void> => {
    const pictures = await loadGlitchy();
    const all = bonesFrom(packed.bones);
    const root = all[0];
    if (root === undefined) return;
    root.updateMatrixWorld(true);
    for (const bone of all) bones.set(bone.name, bone);
    const skeleton = new Skeleton([...all]);
    group.add(root);
    const skin = glitchySkin(pictures, clock, false);
    const claw = new MeshStandardMaterial({
      color: "#ffeec2",
      roughness: 0.35,
    });
    const parts = [
      { look: skin, shape: skinnedShape(packed.hide) },
      {
        look: glitchySkin(pictures, clock, true),
        shape: skinnedShape(packed.wings),
      },
      { look: claw, shape: skinnedShape(packed.claws) },
      {
        look: glitchyGhost(clock, "#14d8ff", 0.03),
        shape: skinnedShape(packed.hide),
      },
      {
        look: glitchyGhost(clock, "#ff2bb0", -0.03),
        shape: skinnedShape(packed.hide),
      },
    ];
    for (const { look, shape } of parts) {
      const mesh = new SkinnedMesh(shape, look);
      mesh.bind(skeleton);
      mesh.frustumCulled = false;
      mesh.castShadow = !look.transparent;
      mesh.receiveShadow = !look.transparent;
      if (look.transparent) mesh.renderOrder = 4;
      group.add(mesh);
    }
    const head = bones.get("head");
    const joint = packed.bones.find((one) => one.name === "head");
    if (head !== undefined && joint !== undefined) {
      const [hx = 0, hy = 0, hz = 0] = joint.at;
      const ball = new SphereGeometry(eyeSize, 32, 24);
      const at = ball.getAttribute("position");
      const uv = ball.getAttribute("uv");
      for (let i = 0; i < at.count; i += 1)
        uv.setXY(
          i,
          0.5 + (0.52 * at.getX(i)) / eyeSize,
          at.getZ(i) < 0 ? 0.01 : 0.5 - (0.52 * at.getY(i)) / eyeSize,
        );
      const wet = glitchyEye(pictures, clock);
      const lidSkin = new MeshStandardMaterial({
        roughness: 0.55,
        vertexColors: true,
      });
      const lid = new SphereGeometry(
        eyeSize * 1.035,
        36,
        26,
        0,
        Math.PI * 2,
        0,
        Math.PI / 2,
      );
      // Mint, creased where it folds, and dark along its lashes.
      const folds = lid.getAttribute("uv");
      const tints = new Float32Array(folds.count * 3);
      for (let i = 0; i < folds.count; i += 1) {
        const v = folds.getY(i);
        const crease = Math.exp(-(((v - 0.42) / 0.035) ** 2));
        const lash = Math.max(0, 1 - v / 0.075);
        lidTint
          .set("#6ad8ba")
          .lerp(lidDark, 0.45 * crease)
          .lerp(lidDark, Math.min(1, lash * 1.6))
          .toArray(tints, i * 3);
      }
      lid.setAttribute("color", new BufferAttribute(tints, 3));
      eyes.forEach((eye, k) => {
        const holder = new Group();
        holder.position.set(eye.x - hx, eye.y - hy, eye.z - hz);
        // Taller than it is wide, shallow, and turned out with the round of its face.
        const [tall = 1, deep = 1, out = 0] = packed.eyeShape;
        holder.rotation.y = k === 0 ? out : -out;
        holder.scale.set(1, tall, deep);
        holder.add(new Mesh(ball, wet));
        for (const upper of [true, false]) {
          const shutter = new Mesh(lid, lidSkin);
          shutter.userData.upper = upper;
          lids.push(shutter);
          holder.add(shutter);
        }
        head.add(holder);
      });
    }
    made = true;
  };
  return {
    at(bone, into, off) {
      const found = bones.get(bone);
      if (found === undefined) return into.copy(group.position);
      found.updateWorldMatrix(true, false);
      return (
        off === undefined ? into.set(0, 0, 0) : into.copy(off)
      ).applyMatrix4(found.matrixWorld);
    },
    clock,
    group,
    pose(pose, time) {
      if (!made) return;
      clock.time.value = time;
      for (const [name, turn] of Object.entries(pose.turns))
        bones.get(name)?.rotation.set(turn[0], turn[1], turn[2], "YXZ");
      const chest = bones.get("chest");
      if (chest !== undefined) {
        const breath = 1 + 0.022 * pose.breath;
        chest.scale.set(breath, 1, breath);
      }
      for (const lid of lids)
        lid.rotation.x =
          lid.userData.upper === true
            ? -1.46 + 2.23 * pose.lids
            : Math.PI + 1.52 - 0.76 * pose.lids;
      // The squares off the end of its tail: each drifts away behind it, shrinking, and another takes its place.
      const tail = bones.get("tail6");
      const before = bones.get("tail5");
      if (tail === undefined || before === undefined) return;
      group.updateWorldMatrix(true, true);
      from.setFromMatrixPosition(tail.matrixWorld);
      way.copy(from).sub(spot.setFromMatrixPosition(before.matrixWorld));
      group.worldToLocal(from);
      way.transformDirection(matrix.copy(group.matrixWorld).invert());
      for (let k = 0; k < crumbs; k += 1) {
        const age = (time * (0.32 + 0.2 * bit(k)) + bit(k + 40)) % 1;
        const wide = 0.02 + 0.11 * age;
        spot.set(
          from.x + way.x * (0.03 + 0.3 * age) + (bit(k + 9) - 0.5) * wide,
          from.y + way.y * (0.03 + 0.3 * age) + (bit(k + 19) - 0.5) * wide,
          from.z + way.z * (0.03 + 0.3 * age) + (bit(k + 29) - 0.5) * wide,
        );
        // They move in steps, as squares do.
        const step = 0.012;
        const size =
          (0.013 + 0.016 * bit(k + 3)) * (1 - age) * clock.here.value;
        squares.setMatrixAt(
          k,
          matrix
            .makeScale(size, size, size)
            .setPosition(
              Math.round(spot.x / step) * step,
              Math.round(spot.y / step) * step,
              Math.round(spot.z / step) * step,
            ),
        );
      }
      squares.instanceMatrix.needsUpdate = true;
    },
    prepare() {
      if (asked) return;
      asked = true;
      void build();
    },
    ready: () => made,
  };
}
