import {
  Box3,
  Group,
  type Material,
  Quaternion,
  ShaderLib,
  type SkinnedMesh,
  Vector3,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { acted, type Action } from "../src/view/beast/acts.ts";
import { shellsFor } from "../src/view/beast/fur.ts";
import {
  gaitAt,
  gaitStance,
  moving,
  strideRate,
} from "../src/view/beast/gait.ts";
import { addHolo, createHolo, withHolo } from "../src/view/beast/holo.ts";
import { butterflyAt, idled, idleNames } from "../src/view/beast/idles.ts";
import { holdWorld, reach } from "../src/view/beast/ik.ts";
import { loadBeast } from "../src/view/beast/load.ts";
import { createMaterials } from "../src/view/beast/materials.ts";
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

// The tiger dragon from its Blender model: read from inside the game's own script, given a skeleton of its own for each dragon, painted
// in its shaders (fur with depth, cloth, eyes, the mouth, and the hologram it beams in as), and posed from plain numbers: every action and
// idle over every gait, its breath swelling its ribs without growing its head, its legs reaching for the ground.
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
// A program's shaders as three hands them to a material just before building it (the test has no WebGL to build them with).
const programOf = (
  kind: "physical" | "standard",
): WebGLProgramParametersWithUniforms =>
  ({
    fragmentShader: ShaderLib[kind].fragmentShader,
    uniforms: {},
    vertexShader: ShaderLib[kind].vertexShader,
  }) as unknown as WebGLProgramParametersWithUniforms;
const noRenderer = {} as WebGLRenderer;
const built = (material: Material, kind: "physical" | "standard") => {
  const program = programOf(kind);
  material.onBeforeCompile(program, noRenderer);
  return { key: material.customProgramCacheKey(), program };
};

let template = new Group();
beforeAll(async () => {
  template = await loadBeast();
}, 60_000);

describe("the model", () => {
  it("is read once, with every part the dragon is made of and its paint", async () => {
    expect(await loadBeast()).toBe(template);
    const names: string[] = [];
    template.traverse((part) => names.push(part.name));
    for (const part of ["Fur", "Shirt", "Bandana", "Gold", "Eyes", "Wing"])
      expect(names).toContain(part);
    for (const bone of boneNames) expect(names).toContain(bone);
    const fur = template.getObjectByName("Fur");
    const geometry = (fur as SkinnedMesh | undefined)?.geometry;
    expect(geometry?.getAttribute("paintA")).toBeDefined();
    expect(geometry?.getAttribute("uv")).toBeUndefined();
  });
});

describe("a dragon", () => {
  it("is built with its own skeleton, the hero dressed and furred, a hatchling bare", () => {
    const hero = buildBeast(template, "hero", 2);
    const baby = buildBeast(template, "hatchling", 2);
    const plain = buildBeast(template, "hero", 0);
    expect(hero.bones.head).not.toBe(baby.bones.head);
    expect(hero.shells).toHaveLength(shellsFor(2));
    expect(baby.shells).toHaveLength(0);
    expect(plain.shells).toHaveLength(0);
    expect(shellsFor(1)).toBeGreaterThan(0);
    const shown = (rig: typeof hero, name: string) =>
      rig.meshes.find((mesh) => mesh.name === name)?.visible;
    expect(shown(hero, "Shirt")).toBe(true);
    expect(shown(baby, "Shirt")).toBe(false);
    const fur = hero.meshes.find((mesh) => mesh.name === "Fur");
    expect(hero.shells.every((shell) => shell.skeleton === fur?.skeleton)).toBe(
      true,
    );
    for (const rig of [hero, baby, plain]) rig.dispose();
  });

  it("turns a bone about the model's own axes, and puts every bone back", () => {
    const rig = buildBeast(template, "hero", 0);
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

  it("takes every action and idle at every point of them, walking, trotting and galloping, without breaking", () => {
    const rig = buildBeast(template, "hero", 0);
    for (const speed of [0, 0.3, 1.2, 2.6, 3.2])
      for (const action of actions)
        for (const t of [0, 0.15, 0.55, 0.95]) {
          const stance = gaitStance(speed, 1.7 + t * 4, 0.5, 2.2 + t);
          const doing = acted(action, t, 3 + t);
          blendInto(stance, doing.stance, doing.weight);
          applyStance(rig, stance, 2.2 + t);
          expect(finite(rig.root)).toBe(true);
        }
    for (const idle of idleNames)
      for (const t of [0, 0.3, 0.7, 1])
        for (const toward of [-2, 0, 2]) {
          const played = idled(idle, t, 4 + t, toward);
          const stance = neutral();
          blendInto(stance, played.stance, played.weight);
          applyStance(rig, stance, 4 + t);
          expect(finite(rig.root)).toBe(true);
        }
    rig.dispose();
  });

  it("swells its ribs as it breathes in, keeping its head and legs their own size", () => {
    const rig = buildBeast(template, "hero", 0);
    const stance = neutral();
    stance.breath = 1;
    applyStance(rig, stance, 1);
    rig.root.updateMatrixWorld(true);
    const scale = new Vector3();
    rig.bones.chest.matrixWorld.decompose(
      new Vector3(),
      new Quaternion(),
      scale,
    );
    expect(scale.x).toBeGreaterThan(1.02);
    rig.bones.head.matrixWorld.decompose(
      new Vector3(),
      new Quaternion(),
      scale,
    );
    expect(scale.x).toBeCloseTo(1, 5);
    rig.bones.frontLowL.matrixWorld.decompose(
      new Vector3(),
      new Quaternion(),
      scale,
    );
    expect(scale.y).toBeCloseTo(1, 5);
    rig.dispose();
  });

  it("reaches a paw to a point, and holds a joint's turn in the world whatever its parents do", () => {
    const rig = buildBeast(template, "hero", 0);
    applyStance(rig, neutral(), 0);
    rig.root.updateMatrixWorld(true);
    const limb = {
      end: rig.bones.frontLowL,
      middle: rig.bones.frontMiddleL,
      top: rig.bones.frontTopL,
    };
    const target = limb.end
      .getWorldPosition(new Vector3())
      .add(new Vector3(0, 0.02, 0.02));
    reach(limb, target, new Vector3(0, 0, -1));
    expect(
      limb.end.getWorldPosition(new Vector3()).distanceTo(target),
    ).toBeLessThan(0.01);
    reach(limb, limb.top.getWorldPosition(new Vector3()), new Vector3());
    const loose = new Group();
    holdWorld(loose, new Quaternion(0, 1, 0, 0));
    expect(loose.quaternion.y).toBe(1);
    rig.dispose();
  });
});

describe("the gaits and the clocks of a pose", () => {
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
    const flight = butterflyAt(0.5);
    expect(Number.isFinite(flight.x + flight.y + flight.z)).toBe(true);
  });
});

describe("the dragon's paint", () => {
  it("builds each material's own shaders, every one able to be the hologram", () => {
    const holo = createHolo();
    for (const detail of [0, 2]) {
      const set = createMaterials(holo, detail);
      const fur = built(set.Fur, "physical");
      expect(fur.program.fragmentShader).toContain("furStripe");
      expect(fur.program.fragmentShader).toContain("holoReveal");
      expect(fur.program.vertexShader).toContain("paintB");
      expect(fur.key).toBe(`beast-fur-${String(detail > 0 ? 0.0011 : 0)}`);
      expect(built(set.Shirt, "physical").program.fragmentShader).toContain(
        "clothFleck",
      );
      expect(built(set.Eyes, "physical").program.fragmentShader).toContain(
        "eyeC",
      );
      expect(built(set.Mouth, "standard").program.fragmentShader).toContain(
        "mouthFang",
      );
      for (const name of [
        "Bandana",
        "Dark",
        "Gold",
        "Horn",
        "Liner",
        "Nose",
        "Wing",
      ] as const)
        expect(
          built(
            set[name],
            name === "Dark" || name === "Liner" ? "standard" : "physical",
          ).program.fragmentShader,
        ).toContain("holoFade");
      set.dispose();
    }
    const plain = programOf("standard");
    addHolo(plain, holo);
    expect(plain.uniforms.holoOn).toBe(holo.holoOn);
    const marked = withHolo(createMaterials(holo, 0).Dark, holo);
    expect(built(marked, "standard").program.fragmentShader).toContain(
      "holoTime",
    );
  });

  it("grows fur shells that thin to strands, kept short round the mouth", () => {
    const rig = buildBeast(template, "hero", 1);
    const material = rig.shells[0]?.material;
    if (material === undefined || Array.isArray(material))
      throw new Error("no fur shells");
    const shader = built(material, "standard");
    expect(shader.program.vertexShader).toContain("shellMouth");
    expect(shader.program.fragmentShader).toContain("strandLength");
    expect(shader.program.uniforms.shellLevel?.value).toBeGreaterThan(0);
    expect(shader.key).toMatch(/^beast-shell-/u);
    rig.dispose();
  });
});
