import {
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  Scene,
  ShaderLib,
  Texture,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three";
import { describe, expect, it } from "vitest";

import { bodies, looks } from "../src/view/people/everyone.ts";
import { createPerson } from "../src/view/people/person.ts";
import { qualityAt } from "../src/view/quality.ts";
import { rockPaint } from "../src/view/scenes/rock.ts";
import { createShow } from "../src/view/show.ts";

// Every surface painted in code goes into the engine's own shader at places named in it. This puts each one in as the engine would: it has
// to change something, leave no hole in it, keep its brackets, and be the same for every material that says it shares a program.

type Shader = WebGLProgramParametersWithUniforms;
const sourceOf = (material: Material): Shader => {
  const lib =
    material instanceof MeshStandardMaterial
      ? ShaderLib.standard
      : material instanceof MeshBasicMaterial
        ? ShaderLib.basic
        : ShaderLib.depth;
  // Only the two sources and the uniforms are ever touched.
  const made: Pick<Shader, "fragmentShader" | "uniforms" | "vertexShader"> = {
    fragmentShader: lib.fragmentShader,
    uniforms: {},
    vertexShader: lib.vertexShader,
  };
  return made as Shader;
};
const renderer: WebGLRenderer = Object.create(null);

function materialsOf(root: Object3D): Material[] {
  const found = new Set<Material>();
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { customDepthMaterial, material } = part;
    for (const one of [material, customDepthMaterial].flat())
      if (one !== undefined && one !== null) found.add(one);
  });
  return [...found];
}

const sources = new Map<string, string>();
function check(material: Material): boolean {
  const plain = sourceOf(material);
  const shader = sourceOf(material);
  material.onBeforeCompile(shader, renderer);
  const whole = shader.vertexShader + shader.fragmentShader;
  if (whole === plain.vertexShader + plain.fragmentShader) return false;
  expect(whole).not.toMatch(/undefined|NaN|\[object/);
  for (const [open, shut] of [
    ["{", "}"],
    ["(", ")"],
  ] as const)
    expect(whole.split(open).length).toBe(whole.split(shut).length);
  for (const { value } of Object.values(shader.uniforms))
    expect(value).toBeDefined();
  const key = `${material.type} ${material.customProgramCacheKey()}`;
  const known = sources.get(key);
  if (known !== undefined) expect(whole, key).toBe(known);
  sources.set(key, whole);
  return true;
}

describe("the surfaces painted in code", () => {
  it("go into the engine's shaders whole, each program its own, all over the island, the cave and the arena", () => {
    const scene = new Scene();
    const show = createShow(scene, new PerspectiveCamera(), qualityAt(2));
    show.set({ kind: "opening", started: 0 });
    show.frame(1 / 30, 5, 0);
    show.set({
      bling: 0,
      fighter: 0,
      hover: 1,
      kind: "gate",
      opened: -1,
      started: -20,
    });
    show.frame(1 / 30, 6, 0);
    const painted = materialsOf(scene).filter(check);
    expect(painted.length).toBeGreaterThan(20);
    expect(sources.size).toBeGreaterThan(12);
  }, 60_000);

  it("dress a person: skin, cloth, hair and what they hold, solid or thinning out", () => {
    const solid = createPerson(bodies.augusta, looks.augusta, {
      detail: 1,
      hairAmount: 0.1,
    });
    const thins = createPerson(bodies.augusta, looks.augusta, {
      detail: 1,
      hairAmount: 0.1,
      tone: { fade: { value: 0.5 } },
    });
    const [a, b] = [solid, thins].map((one) =>
      materialsOf(one.root).filter(check),
    );
    expect(a?.length).toBeGreaterThan(8);
    expect(b).toHaveLength(a?.length ?? 0);
    const fading = [...sources].filter(([, text]) => text.includes("uFade"));
    expect(fading.length).toBeGreaterThan(6);
    // (Hair is one program, thinning or not.)
    for (const [key] of fading) expect(key).toMatch(/fades|strand/);
  });

  it("carve rock plain, in courses, with a painted frieze or a hole through it, each its own program", () => {
    const keys = new Set<string>();
    const map = new Texture();
    for (const made of [
      rockPaint({ courses: 0 }),
      rockPaint({ courses: 1.2 }),
      rockPaint({ courses: 0, frieze: { across: true, high: 4, low: 1, map } }),
      rockPaint({ courses: 0, frieze: { high: 4, low: 1, map } }),
      rockPaint({ courses: 0, hole: { from: 3, r: 2, y: 1 } }),
    ]) {
      expect(check(made)).toBe(true);
      keys.add(made.customProgramCacheKey());
    }
    expect(keys.size).toBe(5);
  });
});
