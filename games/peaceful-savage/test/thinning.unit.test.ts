import {
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Points,
  ShaderMaterial,
} from "three";
import { describe, expect, it } from "vitest";

import { heroIds } from "../src/rules/constants.ts";
import { buildCharacter } from "../src/view/body/character.ts";

// How much of a thing the screen lets through, as its shader is given it (nothing, when it has never heard of it).
function faded(material: Material): unknown {
  if (material instanceof ShaderMaterial) return material.uniforms.savageFade;
  if (!(material instanceof MeshStandardMaterial)) return undefined;
  const shader = {
    fragmentShader: "",
    uniforms: {} as Record<string, unknown>,
    vertexShader: "",
  };
  // Only what it is given is looked at here, not what three would do with it.
  Reflect.apply(material.onBeforeCompile, material, [shader, null]);
  return shader.uniforms.savageFade;
}

describe("somebody in the way of the camera", () => {
  it("thins out whole: skin, clothes, eyes, hair and what is in it, with nothing left hanging in the air", () => {
    for (const hero of heroIds) {
      const tone = { fade: { value: 1 }, value: 1 };
      const { root } = buildCharacter(hero, {
        detail: 2,
        hairAmount: 0.2,
        tone,
      });
      const left: string[] = [];
      let drawn = 0;
      root.traverse((one: Object3D) => {
        if (!(one instanceof Mesh || one instanceof Points)) return;
        const materials: readonly Material[] = [one.material].flat();
        drawn += 1;
        if (materials.some((material) => faded(material) !== tone.fade))
          left.push(`${hero}: ${one.name}`);
      });
      expect(drawn).toBeGreaterThan(8);
      expect(left).toEqual([]);
    }
  });
});
