import { InstancedMesh, Matrix4, Object3D, SkinnedMesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { type HeroId, heroIds } from "../src/rules/constants.ts";
import { buildCharacter, type Character } from "../src/view/body/character.ts";
import { expressions } from "../src/view/body/face.ts";
import { people } from "../src/view/body/people.ts";
import { idle } from "../src/view/body/poses.ts";

const characters = new Map<HeroId, Character>();
const personOf = (hero: HeroId): Character => {
  const known = characters.get(hero);
  if (known !== undefined) return known;
  const made = buildCharacter(hero, {
    detail: 1,
    hairAmount: 0.3,
    tone: { fade: { value: 1 }, value: 1 },
  });
  characters.set(hero, made);
  return made;
};
const partOf = (one: Character, name: string): SkinnedMesh => {
  const found = one.root.getObjectByName(name);
  if (!(found instanceof SkinnedMesh)) throw new Error(`no ${name}`);
  return found;
};
const still = {
  dt: 0.05,
  expression: "calm",
  ground: () => 0,
  lookAt: null,
  pose: null,
  poseArms: false,
  speed: 0,
  time: 1,
  turn: 0,
} as const;

// Where a vertex of a part is in the world, after its bones have moved it.
function seen(mesh: SkinnedMesh, index: number): Vector3 {
  const at = new Vector3().fromBufferAttribute(
    mesh.geometry.getAttribute("position"),
    index,
  );
  mesh.skeleton.update();
  return mesh.applyBoneTransform(index, at);
}

describe("the family as they were modelled", () => {
  it("unpacks everyone whole: every corner of every part held by bones whose shares add up to one", () => {
    for (const hero of heroIds) {
      const person = people[hero];
      const one = personOf(hero);
      expect(one.height).toBe(person.height);
      for (const { name } of person.parts) {
        const { geometry } = partOf(one, name);
        const at = geometry.getAttribute("position");
        const share = geometry.getAttribute("skinWeight");
        const index = geometry.index;
        if (index === null) throw new Error(`${name} has no triangles`);
        for (let k = 0; k < index.count; k += 97)
          expect(index.getX(k)).toBeLessThan(at.count);
        for (let k = 0; k < at.count; k += 31) {
          const sum =
            share.getX(k) + share.getY(k) + share.getZ(k) + share.getW(k);
          expect(sum).toBeCloseTo(1, 1);
          expect(at.getY(k)).toBeGreaterThan(-0.05);
          expect(at.getY(k)).toBeLessThan(person.height + 0.25);
        }
      }
    }
    // The children are children, and the grown-ups stand over them.
    const tall = (hero: HeroId) => people[hero].height;
    expect(tall("zora")).toBeLessThan(tall("kai"));
    expect(tall("kai")).toBeLessThan(tall("heerah"));
    expect(tall("heerah")).toBeLessThan(tall("ali"));
  });

  it("gives every neck one smooth line: no ring of it stands out from the ones above and below", () => {
    for (const hero of heroIds) {
      const one = personOf(hero);
      one.place(0, 0, 0);
      one.update(still);
      const skin = partOf(one, "bare");
      const at = skin.geometry.getAttribute("position");
      const head = one.joint("head").y;
      const neck = one.joint("neck").y;
      const middle = one.joint("neck");
      const rings = Array.from({ length: 6 }, () => ({ count: 0, sum: 0 }));
      for (let k = 0; k < at.count; k += 1) {
        const p = seen(skin, k);
        const up = (p.y - neck) / (head - neck);
        const ring = rings[Math.floor(up * 6)];
        if (up < 0 || ring === undefined) continue;
        ring.count += 1;
        ring.sum += Math.hypot(p.x - middle.x, p.z - middle.z);
      }
      const wide = rings
        .filter(({ count }) => count > 8)
        .map(({ count, sum }) => sum / count);
      wide.slice(1, -1).forEach((here, k) => {
        const [below = here, above = here] = [wide[k], wide[k + 2]];
        expect(here).toBeLessThan(Math.max(below, above) * 1.16);
      });
    }
  });

  it("moves the face with what is felt, and shuts the eyes in a blink", () => {
    for (const hero of heroIds) {
      const one = personOf(hero);
      const face = partOf(one, "face");
      const shapes = new Set<string>();
      for (const expression of expressions) {
        for (let k = 0; k < 30; k += 1)
          one.update({ ...still, expression, time: 1 + k * 0.05 });
        const looks = face.morphTargetInfluences ?? [];
        shapes.add(looks.map((much) => much.toFixed(1)).join(" "));
      }
      expect(shapes.size).toBeGreaterThanOrEqual(4);
      const blink = face.morphTargetDictionary?.blink ?? -1;
      let shut = 0;
      for (let k = 0; k < 400; k += 1) {
        one.update({ ...still, time: k * 0.02, dt: 0.02 });
        shut = Math.max(shut, face.morphTargetInfluences?.[blink] ?? 0);
      }
      expect(shut).toBeGreaterThan(0.8);
    }
  });

  it("puts the jackets on over what they wear, and takes them off again", () => {
    for (const hero of heroIds) {
      const one = personOf(hero);
      const jacket = partOf(one, "jacket");
      expect(jacket.visible).toBe(false);
      const { geometry } = partOf(one, "top");
      one.dress(true, 1);
      expect(jacket.visible).toBe(true);
      const under = geometry.drawRange.count;
      one.dress(false);
      expect(jacket.visible).toBe(false);
      expect(geometry.drawRange.count).toBeGreaterThanOrEqual(under);
    }
  });

  it("poses one of them for a picture at the middle of nothing, and puts them back where they stood", () => {
    const one = personOf("kai");
    one.place(3, 4, 1);
    one.update({ ...still, pose: idle("kai", 1, true) });
    const was = one.joint("pelvis");
    let sat = new Vector3();
    one.pose({ expression: "smirk", lookAt: null, pose: {} }, () => {
      sat = one.joint("pelvis");
    });
    expect(Math.hypot(sat.x, sat.z)).toBeLessThan(0.1);
    expect(one.joint("pelvis").distanceTo(was)).toBeLessThan(0.05);
  });
});

describe("their hair", () => {
  it("grows on every head, clear of the face, and less of it where less is asked for", () => {
    const lockCount = (one: Character): number => {
      let count = 0;
      one.root.traverse((part) => {
        if (part instanceof InstancedMesh && part.name === "locks")
          count += part.count;
      });
      return count;
    };
    for (const hero of heroIds) {
      const one = personOf(hero);
      one.place(0, 0, 0);
      one.update(still);
      expect(lockCount(one)).toBeGreaterThan(100);
      const eyes = people[hero].eyes.map((at) => new Vector3(...at));
      const head = one.root.getObjectByName("head") ?? new Object3D();
      const matrix = new Matrix4();
      const into = head.matrixWorld.clone().invert();
      one.root.updateMatrixWorld(true);
      let before = 0;
      one.root.traverse((part) => {
        if (!(part instanceof InstancedMesh) || part.name !== "locks") return;
        for (let k = 0; k < part.count; k += 1) {
          part.getMatrixAt(k, matrix);
          const at = new Vector3()
            .setFromMatrixPosition(matrix)
            .applyMatrix4(part.matrixWorld)
            .applyMatrix4(into);
          // Nothing springs from in front of an eye.
          for (const eye of eyes)
            if (
              at.z > eye.z - 0.01 &&
              Math.hypot(at.x - eye.x, at.y - eye.y) < 0.022
            )
              before += 1;
        }
      });
      expect(before).toBe(0);
    }
    const sparse = buildCharacter("zora", {
      detail: 0,
      hairAmount: 0.1,
      tone: { value: 1 },
    });
    expect(lockCount(sparse)).toBeLessThan(lockCount(personOf("zora")));
  });
});
