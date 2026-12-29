import { Mesh } from "three";
import { describe, expect, it } from "vitest";

import { relicSeconds } from "../src/script/films.ts";
import { relicFinds } from "../src/script/finds.ts";
import { buildDiorama } from "../src/view/dioramas/dioramas.ts";

describe("the small scenes that show what the relics did", () => {
  it("move, from a camera over the disc, with a sky and a light of their own", () => {
    for (const relic of relicFinds) {
      const { day, glow, group, sky, update } = buildDiorama(relic);
      expect(day).toBeGreaterThanOrEqual(0);
      expect(day).toBeLessThanOrEqual(1);
      expect(glow).toMatch(/^#/);
      expect(sky).toMatch(/^#/);
      let meshes = 0;
      group.traverse((one) => (meshes += one instanceof Mesh ? 1 : 0));
      expect(meshes, relic).toBeGreaterThan(8);
      const still = (): string => {
        group.updateMatrixWorld(true);
        const out: number[] = [];
        group.traverse(({ matrixWorld, visible }) =>
          out.push(
            ...matrixWorld.elements.map((n) => Math.round(n * 1e3)),
            +visible,
          ),
        );
        return out.join();
      };
      const seen = new Set<string>();
      for (let since = 0; since < relicSeconds; since += 0.2) {
        const { at, fov, to } = update(since, since);
        const where = `${relic} ${since.toFixed(1)}`;
        expect(at.y, where).toBeGreaterThan(0.05);
        expect(at.distanceTo(to), where).toBeGreaterThan(0.4);
        expect(fov, where).toBeGreaterThan(15);
        expect(fov, where).toBeLessThan(75);
        seen.add(still());
      }
      expect(seen.size, relic).toBeGreaterThan(30);
    }
  });
});
