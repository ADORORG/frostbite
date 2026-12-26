import {
  type Bone,
  Group,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
} from "three";

import { textureOf } from "../dragons/load.ts";
import { bonesFrom, skinnedShape } from "../skinned.ts";
import { skinLook, suitLook } from "./suit.ts";
import packed from "./data/hands.json" with { type: "json" };

// A man's two hands, seen close: brown skin, the lines of the palms, the ridges of the fingertips; and over the wrists and the backs of them a
// suit made of a great many tiny plates that creep, light up and settle by themselves. Whoever he is, only his hands are seen. The hand is
// shaped from the MakeHuman community's, and its skin begins from theirs (both CC0); the suit is this game's own. Metres, his own size.
export interface HandsPose {
  // How far his fingers and his thumbs are bent (0 flat, 1 a loose fist), and how close the hands are brought about what they hold (0 to 1).
  readonly fingers: number;
  readonly thumbs: number;
  readonly closed: number;
}
export interface Hands {
  readonly group: Group;
  ready(): boolean;
  prepare(): void;
  // `front` is how far down his arms and hands the suit has come (0 to 1).
  update(pose: HandsPose, front: number, time: number): void;
}

const fingers = ["index", "middle", "ring", "pinky"] as const;

export function createHands(): Hands {
  const group = new Group();
  group.name = "hands";
  const uniforms = { front: { value: 0 }, time: { value: 0 } };
  const sides: { readonly arm: Group; readonly bones: Map<string, Bone> }[] =
    [];
  let asked = false;
  let made = false;
  const build = async (): Promise<void> => {
    const { pictures } = packed;
    const [colour, normal, orm] = await Promise.all([
      textureOf(pictures.colour, true),
      textureOf(pictures.normal, false),
      textureOf(pictures.orm, false),
    ]);
    for (const picture of [colour, normal, orm])
      if (picture !== null) picture.anisotropy = 8;
    const skin: MeshPhysicalMaterial = skinLook(colour, normal, orm);
    const suit: MeshStandardMaterial = suitLook(uniforms);
    const shapes = [
      { look: skin, shape: skinnedShape(packed.skin) },
      { look: suit, shape: skinnedShape(packed.suit) },
    ];
    for (const side of [1, -1]) {
      const all = bonesFrom(packed.bones);
      const root = all[0];
      if (root === undefined) return;
      root.updateMatrixWorld(true);
      const arm = new Group();
      arm.add(root);
      const skeleton = new Skeleton([...all]);
      for (const { look, shape } of shapes) {
        const mesh = new SkinnedMesh(shape, look);
        mesh.bind(skeleton);
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        arm.add(mesh);
      }
      // His right is his left in a mirror.
      arm.scale.x = side;
      group.add(arm);
      sides.push({ arm, bones: new Map(all.map((one) => [one.name, one])) });
    }
    made = true;
  };
  return {
    group,
    prepare() {
      if (asked) return;
      asked = true;
      void build();
    },
    ready: () => made,
    update({ closed, fingers: bent, thumbs }, front, time) {
      uniforms.front.value = front;
      uniforms.time.value = time;
      sides.forEach(({ arm, bones }, k) => {
        const s = k === 0 ? 1 : -1;
        const alive = 0.012 * Math.sin(time * 1.1 + k * 1.3);
        // Little fingers together, thumbs out, tipped into a bowl; closing, they come in and over.
        arm.position.set(s * (0.062 - 0.012 * closed), 0, 0.004 * k);
        arm.rotation.set(
          0.16 + alive,
          s * (0.1 + 0.1 * closed),
          s * (0.42 + 0.3 * closed),
          "ZYX",
        );
        fingers.forEach((name, f) => {
          // The little finger bends most, and each a moment after the last.
          const curl =
            bent * (1 + 0.1 * f) +
            0.02 * Math.sin(time * 0.9 + f * 0.8 + k * 2) +
            0.05 * closed * f;
          const fan = (1.4 - f) * 0.045;
          bones.get(`${name}1`)?.rotation.set(-0.75 * curl, fan, 0, "YXZ");
          bones.get(`${name}2`)?.rotation.set(-1.0 * curl, 0, 0);
          bones.get(`${name}3`)?.rotation.set(-0.62 * curl, 0, 0);
        });
        bones
          .get("thumb1")
          ?.rotation.set(-0.25 * thumbs, -0.55 * thumbs, 0.35 * thumbs, "YXZ");
        bones.get("thumb2")?.rotation.set(-0.2 * thumbs, -0.5 * thumbs, 0);
        bones.get("thumb3")?.rotation.set(-0.15 * thumbs, -0.45 * thumbs, 0);
      });
    },
  };
}
