import {
  type Bone,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  SkinnedMesh,
  TorusGeometry,
  Vector3,
} from "three";

import { type Afrohawk, createAfrohawk } from "./queen/afrohawk.ts";
import { type Arm, createArm } from "./queen/arms.ts";
import { createEyes, type Eyes } from "./queen/eyes.ts";
import { createFace, type Face } from "./queen/face.ts";
import { isBone, loadQueen, measured } from "./queen/load.ts";
import { createPendant, type Pendant } from "./queen/pendant.ts";
import { type Mood, moods } from "./queen/poses.ts";
import { createSkins } from "./queen/skins.ts";

// Defu herself (an original character of the owner's): tall, dark and beautiful, African with something of Asia and of Spain in her, high
// cheekbones and full lips, an afrohawk with a galaxy in it, gold hoops, and a wrapped gown of teal satin to the floor. She has a whole
// skeleton down to her finger joints (`queen/arms.ts`), a face that moves (`queen/face.ts`), and eyes that hold whoever she looks at.
export type { Mood } from "./queen/poses.ts";
export interface Defu {
  readonly group: Group;
  // Where her eyes are, in the world.
  eyes(into: Vector3): Vector3;
  // Moves her on: into a mood, speaking or not, looking toward a place if she is given one.
  update(
    time: number,
    dt: number,
    mood: Mood,
    speaking: boolean,
    toward?: Vector3,
  ): void;
}

// How high her eyes are (metres) before she is there to be measured.
const eyeLine = 1.645;

interface Living {
  readonly arms: readonly (Arm | null)[];
  readonly bone: (name: string) => Bone | undefined;
  readonly eyes: Eyes;
  readonly face: Face;
  readonly fury: { value: number };
  readonly hair: Afrohawk;
  readonly hoops: readonly Group[];
  readonly pendant: Pendant | null;
}

export function createDefu(detail: number): Defu {
  const group = new Group();
  group.name = "defu";
  let living: Living | null = null;
  void loadQueen().then((model) => {
    const scene = model.scene;
    const skins = createSkins(model);
    const bones = new Map<string, Bone>();
    const faces: SkinnedMesh[] = [];
    scene.traverse((part) => {
      if (isBone(part)) bones.set(part.name, part);
      if (!(part instanceof SkinnedMesh)) return;
      const named: unknown = part.material;
      const own = named instanceof MeshStandardMaterial ? named.name : "";
      const look = skins.of(own);
      if (look !== null) part.material = look;
      part.castShadow = own !== "DF_Lash";
      part.receiveShadow = true;
      part.frustumCulled = false;
      if (part.morphTargetInfluences !== undefined) faces.push(part);
    });
    const head = bones.get("Head");
    const eyes = createEyes(skins.fury);
    const hair = createAfrohawk(detail);
    const gold = skins.of("DF_Gold");
    const hoops = measured.hoops.map(([x = 0, y = 0, z = 0]) => {
      const hoop = new Group();
      hoop.position.set(x, y, z);
      if (gold !== null) {
        const ring = new Mesh(new TorusGeometry(0.029, 0.0021, 10, 56), gold);
        ring.position.y = -0.029;
        ring.rotation.y = Math.PI / 2 - Math.sign(x) * 0.35;
        ring.castShadow = true;
        hoop.add(ring);
      }
      head?.add(hoop);
      return hoop;
    });
    head?.add(eyes.group, hair.group);
    const pendant = gold === null ? null : createPendant(gold);
    if (pendant !== null) bones.get("Spine2")?.add(pendant.group);
    group.add(scene);
    living = {
      arms: [createArm(bones, "Left"), createArm(bones, "Right")],
      bone: (name) => bones.get(name),
      eyes,
      face: createFace(faces),
      fury: skins.fury,
      hair,
      hoops,
      pendant,
    };
  });
  // Every number eases toward its mood's, like weight on a spring.
  const now = {
    down: 0,
    fury: 0,
    lean: 0,
    lift: 0,
    look: 0,
    nod: 0,
    sway: 0,
    tilt: 0,
    twist: 0,
  };
  let started = false;
  let lastLook = 0;
  let swing = 0;
  let lag = 0;
  let nodding = 0;
  let lastNod = 0;
  const local = new Vector3();
  return {
    eyes(into) {
      const head = living?.bone("Head");
      const [first] = measured.eyes;
      return head === undefined || first === undefined
        ? group.localToWorld(into.set(0, eyeLine, 0.1))
        : head.localToWorld(into.set(0, first[1] ?? 0, first[2] ?? 0));
    },
    group,
    update(time, dt, mood, speaking, toward) {
      const want = moods[mood];
      let look = want.look;
      let nod = want.nod;
      if (toward !== undefined) {
        local.copy(toward);
        group.worldToLocal(local);
        look = Math.max(-1.1, Math.min(1.1, Math.atan2(local.x, local.z)));
        nod = Math.max(
          -0.45,
          Math.min(
            0.8,
            Math.atan2(eyeLine - local.y, Math.hypot(local.x, local.z)),
          ),
        );
      }
      const quick = started
        ? 1 - Math.exp(-dt * (mood === "stamping" ? 11 : 5))
        : 1;
      started = true;
      const ease = (key: keyof typeof now, to: number, pace = 1): void => {
        now[key] += (to - now[key]) * Math.min(1, quick * pace);
      };
      ease("lean", want.lean);
      ease("twist", want.twist + look * 0.25);
      ease("nod", nod * 0.72);
      ease("look", look * 0.62, 0.8);
      ease("down", nod * 0.28, 2);
      ease("tilt", want.tilt);
      ease("sway", want.sway);
      ease("lift", want.lift);
      ease("fury", want.fury);
      if (living === null) return;
      const { arms, bone, eyes, face, fury, hair, hoops, pendant } = living;
      const breath = Math.sin(time * 1.35);
      const merry = mood === "laughing" ? Math.sin(time * 13) : 0;
      const step = Math.sin(time * 0.55);
      fury.value = now.fury * (0.9 + 0.1 * Math.sin(time * 15));
      const set = (name: string, x: number, y: number, z: number): void => {
        bone(name)?.rotation.set(x, y, z, "YXZ");
      };
      // Her weight on one hip, moving slowly to the other; her shoulders the other way; her head over them.
      const hips = now.sway * (0.75 + 0.25 * step);
      const root = bone("Hips");
      if (root !== undefined) {
        root.userData["x"] ??= root.position.x;
        root.userData["y"] ??= root.position.y;
        root.position.x = Number(root.userData["x"]) + hips * 0.22;
        root.position.y =
          Number(root.userData["y"]) +
          now.lift -
          Math.abs(hips) * 0.04 +
          0.01 * Math.max(0, merry);
      }
      set("Hips", now.lean * 0.15, now.twist * 0.25, hips * 0.6);
      set("Spine", now.lean * 0.3, now.twist * 0.25, -hips * 0.55);
      set(
        "Spine1",
        now.lean * 0.3 + 0.01 * breath,
        now.twist * 0.25,
        -hips * 0.4,
      );
      set(
        "Spine2",
        now.lean * 0.25 - 0.016 * breath + 0.025 * merry,
        now.twist * 0.25,
        -hips * 0.15,
      );
      const turned = now.look - now.twist * 0.5;
      set(
        "Neck",
        now.nod * 0.4 - now.lean * 0.45,
        turned * 0.4,
        now.tilt * 0.4 + hips * 0.2,
      );
      set(
        "Head",
        now.nod * 0.6 - now.lean * 0.4 + 0.012 * Math.sin(time * 0.9),
        turned * 0.6,
        now.tilt * 0.6 + 0.012 * Math.sin(time * 0.7 + 1),
      );
      for (const [k, name] of (["Left", "Right"] as const).entries()) {
        set(
          `${name}Shoulder`,
          0,
          0,
          (k === 0 ? 1 : -1) * (0.012 * breath + 0.02 * merry),
        );
        arms[k]?.update(k === 0 ? want.left : want.right, quick, time);
      }
      // Her eyes are there before her head is, and stay.
      eyes.look(
        Math.max(-0.5, Math.min(0.5, (look - now.look) * 0.85)),
        Math.max(-0.35, Math.min(0.4, now.down + (nod * 0.72 - now.nod) * 0.8)),
      );
      face.update(want.face, speaking, mood, time, dt);
      // Hair, hoops and skirt all come after her.
      const spin = (now.look + now.twist - lastLook) / Math.max(dt, 1e-3);
      lastLook = now.look + now.twist;
      const dip = (now.nod + now.lean - lastNod) / Math.max(dt, 1e-3);
      lastNod = now.nod + now.lean;
      swing += (-spin * 0.12 - swing * 38 * dt) * Math.min(1, dt * 6);
      lag += (swing - lag) * (1 - Math.exp(-dt * 5));
      nodding += (dip * 0.05 - nodding) * (1 - Math.exp(-dt * 7));
      hair.update(
        time,
        Math.max(-1.5, Math.min(1.5, nodding * 3 + merry * 0.5 + 0.12 * step)),
        Math.max(-0.12, Math.min(0.12, lag)),
      );
      pendant?.update(time, dt, now.fury, -lag);
      hoops.forEach((hoop, k) => {
        hoop.rotation.set(
          -now.nod -
            now.lean * 0.2 +
            0.06 * merry +
            0.03 * Math.sin(time * 1.9 + k),
          0,
          -now.tilt - lag * 1.4 + 0.04 * Math.sin(time * 1.6),
        );
      });
      // Her weight goes over her right leg, and her left comes forward out of her skirt.
      const pose = now.lift > 0.05 ? 0.5 : 0;
      set("LeftUpLeg", -0.2 - now.lean * 0.15 - pose, 0.1, -hips * 0.6 - 0.02);
      set("LeftLeg", 0.26 + pose * 1.6, 0, 0);
      set("LeftFoot", -0.05 - pose * 0.4, 0, 0);
      set("RightUpLeg", -now.lean * 0.15, -0.06, -hips * 0.6);
      set("Skirt1", -now.lean * 0.12, lag * 0.4, -hips * 0.25);
      set(
        "Skirt2",
        0.018 * Math.sin(time * 1.2),
        lag * 0.8,
        0.02 * Math.sin(time * 0.8) - hips * 0.2,
      );
      set(
        "Skirt3",
        0.03 * Math.sin(time * 1.2 - 0.9) + (now.lift > 0.05 ? 0.12 : 0),
        lag,
        0.03 * Math.sin(time * 0.8 - 0.8),
      );
    },
  };
}

// The red of her eyes' beams, for the light they cast.
export const beamRed = new Color("#ff2a16");
