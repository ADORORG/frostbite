import type { WebGLProgramParametersWithUniforms, WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";

import { clock } from "../src/view/matter.ts";
import { painted } from "../src/view/palette.ts";
import type { Stuff } from "../src/view/stuff.ts";
import { flowerPaint } from "../src/view/world/flowers.ts";

// What the GPU would hand a material's shader hook: the source it is about to compile, to be added to.
const shaderOf = (): WebGLProgramParametersWithUniforms => {
  const chunks = [
    "common",
    "begin_vertex",
    "color_fragment",
    "normal_fragment_maps",
    "roughnessmap_fragment",
    "metalnessmap_fragment",
    "emissivemap_fragment",
    "opaque_fragment",
    "dithering_fragment",
  ].map((name) => `#include <${name}>`);
  return {
    fragmentShader: chunks.join("\n"),
    uniforms: {},
    vertexShader: chunks.join("\n"),
  } as unknown as WebGLProgramParametersWithUniforms;
};
const renderer = {} as WebGLRenderer;

const stuffs: readonly Stuff[] = [
  "mahogany",
  "boards",
  "brass",
  "bronze",
  "carpet",
  "cork",
  "flags",
  "lacquer",
  "leaf",
  "leather",
  "linen",
  "metal",
  "petal",
  "plain",
  "plaster",
  "scales",
  "snake",
  "soil",
  "stone",
  "terrazzo",
  "turf",
  "wood",
];

describe("what things are made of", () => {
  it("makes every stuff a surface of its own, that greys and warms with its room", () => {
    const tone = { value: 0.25 };
    const sources = new Map<string, string>();
    for (const stuff of stuffs) {
      const made = painted(tone, { color: "#a07040", stuff });
      const shader = shaderOf();
      made.onBeforeCompile(shader, renderer);
      expect(shader.uniforms.savageColour).toBe(tone);
      expect(shader.uniforms.savageClock).toBe(clock);
      expect(shader.fragmentShader).toContain("savageColour");
      const key = made.customProgramCacheKey();
      // One key is one shader: two stuffs may share one only if it is the same.
      const known = sources.get(key);
      if (known !== undefined) expect(shader.fragmentShader).toBe(known);
      sources.set(key, shader.fragmentShader);
      expect(made.roughness).toBeGreaterThan(0);
    }
    expect(sources.size).toBeGreaterThan(15);
  });

  it("thins out only what is painted to fade, with a program of its own", () => {
    const solid = painted({ value: 1 }, { color: "#ffffff", stuff: "linen" });
    const fades = painted(
      { fade: { value: 1 }, value: 1 },
      { color: "#ffffff", stuff: "linen" },
    );
    expect(fades.customProgramCacheKey()).not.toBe(
      solid.customProgramCacheKey(),
    );
    const [one, other] = [shaderOf(), shaderOf()];
    solid.onBeforeCompile(one, renderer);
    fades.onBeforeCompile(other, renderer);
    expect(one.fragmentShader).not.toContain("savageFade");
    expect(other.fragmentShader).toContain("savageFade");
  });

  it("sways a flower on its stem, and keeps the green of it green whatever its petals are", () => {
    const shader = shaderOf();
    const paint = flowerPaint({ value: 1 });
    paint.onBeforeCompile(shader, renderer);
    expect(shader.vertexShader).toContain("savageClock");
    expect(shader.vertexShader).toContain("bend_");
    expect(shader.fragmentShader).toContain("mix(vPiece, vColor, vOwn)");
    expect(paint.customProgramCacheKey()).toContain("flower");
  });
});
