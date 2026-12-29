import {
  type Material,
  Mesh,
  type Object3D,
  ShaderLib,
  type WebGLRenderer,
} from "three";
import { expect } from "vitest";

// Puts what each material under `root` adds to three's own shader into it, and checks that nothing it meant to find was missing and that every
// brace it opened it closed; how many of them add anything.
export const compile = (root: Object3D): number => {
  const seen = new Set<Material>();
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const materials: readonly Material[] = Array.isArray(part.material)
      ? part.material
      : [part.material];
    for (const material of materials) seen.add(material);
  });
  let changed = 0;
  for (const material of seen) {
    const program = {
      fragmentShader: ShaderLib.physical.fragmentShader,
      uniforms: {},
      vertexShader: ShaderLib.physical.vertexShader,
    };
    material.onBeforeCompile(program as never, {} as WebGLRenderer);
    if (program.fragmentShader === ShaderLib.physical.fragmentShader) continue;
    changed += 1;
    // Nothing it meant to find was missing, and every brace it opened it closed.
    expect(program.fragmentShader).toContain("#include <opaque_fragment>");
    expect(program.fragmentShader.split("{").length).toBe(
      program.fragmentShader.split("}").length,
    );
  }
  return changed;
};
