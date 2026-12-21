import {
  Bone,
  Box3,
  type Group,
  Group as Holder,
  type Material,
  MeshStandardMaterial,
  Quaternion,
  ShaderLib,
  Vector3,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { acted, type Action } from "../src/view/beast/acts.ts";
import { blinkLids, clipSeconds, layClip } from "../src/view/beast/clips.ts";
import {
  gaitAt,
  gaitStance,
  moving,
  strideRate,
} from "../src/view/beast/gait.ts";
import { addHolo, createHolo, withHolo } from "../src/view/beast/holo.ts";
import { holdWorld, reach } from "../src/view/beast/ik.ts";
import { applyStance, blinkAt } from "../src/view/beast/pose.ts";
import {
  boneNames,
  buildBeast,
  resetBeast,
  turn,
} from "../src/view/beast/rig.ts";
import {
  blendInto,
  ease,
  envelope,
  neutral,
} from "../src/view/beast/stance.ts";
import { dragonOf, dragons } from "../src/view/dragons/catalog.ts";
import {
  bytesOf,
  type DragonModel,
  idleClipNames,
  loadDragon,
  officialClips,
} from "../src/view/dragons/load.ts";

// The Pocket Dragons from their official models: every one read from inside the game's own script, given a skeleton of its own for each
// dragon that is drawn, painted (and able to beam in as a hologram), and posed from plain numbers: every action over every gait, the
// official clips laid over a pose, the official blink shutting the real lids, its breath swelling its ribs, its legs reaching the ground.
const actions: readonly Action[] = [
  "none",
  "fire",
  "roll",
  "hop",
  "reach",
  "hurt",
  "cheer",
  "sit",
  "land",
  "super",
];
const finite = (root: Group): boolean => {
  const box = new Box3().setFromObject(root);
  return [
    box.min.x,
    box.min.y,
    box.min.z,
    box.max.x,
    box.max.y,
    box.max.z,
  ].every(Number.isFinite);
};
const programOf = (): WebGLProgramParametersWithUniforms =>
  ({
    fragmentShader: ShaderLib.standard.fragmentShader,
    uniforms: {},
    vertexShader: ShaderLib.standard.vertexShader,
  }) as unknown as WebGLProgramParametersWithUniforms;
const built = (material: Material) => {
  const program = programOf();
  material.onBeforeCompile(program, {} as WebGLRenderer);
  return program;
};

let tiger: DragonModel;
beforeAll(async () => {
  tiger = await loadDragon("tiger");
}, 60_000);

describe("the official models", () => {
  it("are every one read once, each with its skeleton, its paint and the official clips", async () => {
    expect(loadDragon("tiger")).toBe(loadDragon("tiger"));
    const models = await Promise.all(dragons.map((d) => loadDragon(d.id)));
    for (const model of models) {
      expect(model.looks.size).toBeGreaterThan(0);
      let bones = 0;
      model.scene.traverse((part) => {
        if (part.type === "Bone") bones += 1;
      });
      expect(bones).toBeGreaterThan(150);
    }
    expect(new Uint8Array(bytesOf("AQID"))).toEqual(new Uint8Array([1, 2, 3]));
    expect(dragonOf("lava").name).toBe("Lava");
    const clips = officialClips();
    expect(officialClips()).toBe(clips);
    for (const name of idleClipNames)
      expect(clipSeconds(name)).toBeGreaterThan(1);
    expect(clips.get("Jump")?.tracks.length).toBeGreaterThan(50);
  });
});

describe("a dragon", () => {
  it("is built with its own skeleton, the hero in its outfit, a hatchling bare", () => {
    const hero = buildBeast(tiger, "tiger", "hero", 2);
    const baby = buildBeast(tiger, "tiger", "hatchling", 2);
    const cast = buildBeast(tiger, "tiger", "cast", 0, "royal");
    expect(hero.bones.head).not.toBe(baby.bones.head);
    expect(hero.outfit?.id).toBe("street");
    expect(baby.outfit).toBeNull();
    expect(cast.outfit?.id).toBe("royal");
    expect(hero.meshes.some((mesh) => mesh.castShadow)).toBe(true);
    expect(cast.meshes.some((mesh) => mesh.castShadow)).toBe(false);
    for (const name of boneNames) expect(hero.bones[name]).toBeDefined();
    expect(hero.size).toBeGreaterThan(0.5);
    expect(hero.rest(new Bone()).scale.x).toBe(1);
    for (const rig of [hero, baby, cast]) rig.dispose();
  });

  it("turns a bone about the model's own axes, and puts every bone back", () => {
    const rig = buildBeast(tiger, "tiger", "hero", 0);
    const head = rig.bones.head;
    const rest = head.quaternion.clone();
    turn(rig, head, new Vector3(1, 0, 0), 0);
    expect(head.quaternion.equals(rest)).toBe(true);
    turn(rig, head, new Vector3(1, 0, 0), 0.4);
    expect(head.quaternion.angleTo(rest)).toBeCloseTo(0.4, 4);
    head.scale.set(2, 2, 2);
    resetBeast(rig);
    expect(head.quaternion.equals(rest)).toBe(true);
    expect(head.scale.x).toBe(1);
    rig.dispose();
  });

  it("takes every action at every point of it, walking, trotting and galloping, without breaking", () => {
    const rig = buildBeast(tiger, "tiger", "hero", 0);
    for (const speed of [0, 0.3, 1.2, 2.6, 3.2])
      for (const action of actions)
        for (const t of [0, 0.15, 0.55, 0.95]) {
          const stance = gaitStance(speed, 1.7 + t * 4, 0.5, 2.2 + t);
          const doing = acted(action, t, 3 + t);
          blendInto(stance, doing.stance, doing.weight);
          applyStance(rig, stance, 2.2 + t);
          expect(finite(rig.root)).toBe(true);
        }
    rig.dispose();
  });

  it("will not turn its head round to look behind it", () => {
    const rig = buildBeast(tiger, "tiger", "hero", 0);
    const stance = neutral();
    stance.headYaw = 3;
    applyStance(rig, stance, 0);
    const far = rig.bones.head.quaternion.clone();
    stance.headYaw = 1.05;
    applyStance(rig, stance, 0);
    expect(rig.bones.head.quaternion.angleTo(far)).toBeLessThan(1e-6);
    rig.dispose();
  });

  it("plays the official clips over its pose, and blinks with its own lids", () => {
    const rig = buildBeast(tiger, "tiger", "hero", 0);
    // The pose of every bone, to see what a clip moves.
    const bones: Bone[] = [];
    rig.root.traverse((part) => {
      if (part instanceof Bone) bones.push(part);
    });
    const snap = (): Quaternion[] =>
      bones.map((bone) => bone.quaternion.clone());
    const moved = (from: Quaternion[]): number =>
      bones.filter((bone, i) => from[i]?.equals(bone.quaternion) === false)
        .length;
    applyStance(rig, neutral(), 0);
    const posed = snap();
    layClip(rig, "Sit_Look_Around_A", 1.2, 0);
    expect(moved(posed)).toBe(0);
    layClip(rig, "Sit_Look_Around_A", 1.2, 1);
    const sat = snap();
    expect(moved(posed)).toBeGreaterThan(20);
    applyStance(rig, neutral(), 0);
    layClip(rig, "Sit_Look_Around_A", 1.2, 0.5);
    expect(moved(posed)).toBeGreaterThan(10);
    expect(moved(sat)).toBeGreaterThan(10);
    // The upper lids shut by the official blink's turn and slide, and the brows come down with them.
    expect(rig.blink.length).toBeGreaterThanOrEqual(10);
    const top = rig.blink.find((lid) =>
      lid.bone.name.startsWith("c_eyelid_top"),
    );
    expect(top?.shut.angleTo(top.open)).toBeGreaterThan(0.6);
    expect(top?.shutAt.distanceTo(top.openAt)).toBeGreaterThan(0.005);
    const stance = neutral();
    stance.lids = 1;
    applyStance(rig, stance, 0);
    expect(top?.bone.quaternion.angleTo(top.shut)).toBeLessThan(1e-4);
    stance.lids = -1;
    applyStance(rig, stance, 0);
    expect(top?.bone.quaternion.angleTo(top.open)).toBeGreaterThan(0.05);
    expect(blinkLids(new Map())).toEqual([]);
    rig.dispose();
  });

  it("swells its ribs as it breathes in, keeping its head and legs their own size", () => {
    const rig = buildBeast(tiger, "tiger", "hero", 0);
    const scale = new Vector3();
    const sizeOf = (name: "chest" | "head" | "frontLowL"): Vector3 => {
      rig.root.updateMatrixWorld(true);
      rig.bones[name].matrixWorld.decompose(
        new Vector3(),
        new Quaternion(),
        scale,
      );
      return scale.clone();
    };
    applyStance(rig, neutral(), 1);
    const calm = {
      chest: sizeOf("chest"),
      head: sizeOf("head"),
      leg: sizeOf("frontLowL"),
    };
    const stance = neutral();
    stance.breath = 1;
    applyStance(rig, stance, 1);
    expect(sizeOf("chest").x / calm.chest.x).toBeGreaterThan(1.01);
    expect(sizeOf("head").x / calm.head.x).toBeCloseTo(1, 4);
    expect(sizeOf("frontLowL").y / calm.leg.y).toBeCloseTo(1, 4);
    rig.dispose();
  });

  it("reaches a paw to a point, and holds a joint's turn in the world whatever its parents do", () => {
    const rig = buildBeast(tiger, "tiger", "hero", 0);
    applyStance(rig, neutral(), 0);
    rig.root.updateMatrixWorld(true);
    const limb = {
      end: rig.bones.frontLowL,
      middle: rig.bones.frontMiddleL,
      top: rig.bones.frontTopL,
    };
    const target = limb.end
      .getWorldPosition(new Vector3())
      .add(new Vector3(0, 0.01, 0.01));
    reach(limb, target, new Vector3(0, 0, -1));
    expect(
      limb.end.getWorldPosition(new Vector3()).distanceTo(target),
    ).toBeLessThan(0.01);
    reach(limb, limb.top.getWorldPosition(new Vector3()), new Vector3());
    const loose = new Holder();
    holdWorld(loose, new Quaternion(0, 1, 0, 0));
    expect(loose.quaternion.y).toBe(1);
    rig.dispose();
  });
});

describe("the gaits, the clocks and the hologram", () => {
  it("walk slowly, trot at a walking pace and gallop running, the paws keeping pace with the ground", () => {
    expect(gaitAt(0.2).duty).toBeGreaterThan(gaitAt(1.2).duty);
    expect(gaitAt(3.5).duty).toBeLessThan(gaitAt(1.2).duty);
    expect(strideRate(3)).toBeGreaterThan(0);
    expect(moving(0)).toBe(0);
    expect(moving(1)).toBe(1);
    expect(ease(2)).toBe(1);
    expect(envelope(0.5)).toBe(1);
    expect(envelope(0)).toBe(0);
    expect(blinkAt(0.05)).toBeGreaterThan(0);
    expect(blinkAt(1.5)).toBe(0);
  });

  it("lets every material beam in as the hologram", () => {
    const holo = createHolo();
    const rig = buildBeast(tiger, "tiger", "hero", 0);
    for (const mesh of rig.meshes) {
      const material = mesh.material;
      if (Array.isArray(material)) continue;
      expect(built(material).fragmentShader).toContain("holo");
    }
    const plain = programOf();
    addHolo(plain, holo);
    expect(plain.uniforms.holoOn).toBe(holo.holoOn);
    const marked = withHolo(new MeshStandardMaterial(), holo);
    expect(built(marked).fragmentShader).toContain("holoTime");
    rig.dispose();
  });
});
