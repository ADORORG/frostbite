import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { brightest, createMend, mendShader } from "../src/view/mend.ts";

const root = fileURLToPath(new URL("../src", import.meta.url));
const sources = readdirSync(root, { recursive: true })
  .map(String)
  .filter((name) => name.endsWith(".ts"))
  .map((name) => [name, readFileSync(join(root, name), "utf8")] as const);

// What each `pow` of a shader raises (the arithmetic of the page itself is `Math.pow`, or `**`).
function raised(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/(?<![\w.$])pow\(/gu)) {
    const from = match.index + match[0].length;
    let depth = 0;
    let to = from;
    while (to < text.length) {
      const letter = text.charAt(to);
      if (letter === "," && depth === 0) break;
      if (letter === "(") depth += 1;
      if (letter === ")") depth -= 1;
      to += 1;
    }
    found.push(text.slice(from, to).trim());
  }
  return found;
}

describe("a broken point in the picture", () => {
  it("is mended before the glow can spread it", () => {
    const stage = sources.find(([name]) => name === join("view", "stage.ts"));
    const text = stage?.[1] ?? "";
    const mended = text.indexOf("composer.addPass(createMend())");
    expect(mended).toBeGreaterThan(text.indexOf("composer.addPass(first)"));
    expect(mended).toBeLessThan(text.indexOf("new UnrealBloomPass("));
  });

  it("is known by its bits, so that no graphics chip leaves the question out", () => {
    const { fragmentShader } = mendShader;
    expect(fragmentShader).toContain("floatBitsToUint(colour) & 0x7f800000u");
    expect(fragmentShader).not.toMatch(/isnan|isinf/u);
    // Read point by point: smoothed, a broken one would spoil those beside it.
    expect(fragmentShader).not.toContain("texture2D(");
    expect(fragmentShader).toContain(`0.0, ${brightest.toFixed(1)}), 1.0);`);
  });

  it("is mended on the way to the next step, each picture by its own", () => {
    const [one, two] = [createMend(), createMend()];
    expect(one.needsSwap).toBe(true);
    expect(one.uniforms).toHaveProperty("tDiffuse");
    expect(one.uniforms).not.toBe(two.uniforms);
  });

  // A power of anything under nothing is no number: a rim that comes out a hair over one, or a sine a hair under minus one, is enough.
  it("is not made by a power: nothing a shader raises can be under nothing", () => {
    const all = sources.flatMap(([name, text]) =>
      raised(text).map((base) => [name, base] as const),
    );
    expect(all.length).toBeGreaterThan(90);
    expect(
      all.filter(([, base]) => !/^(?:abs|clamp|max)\(/u.test(base)),
    ).toEqual([]);
  });
});
