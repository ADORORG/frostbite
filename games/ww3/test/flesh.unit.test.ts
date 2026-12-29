// @vitest-environment jsdom
import { type BufferGeometry, Mesh, type SkinnedMesh, Vector3 } from "three";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { roster } from "../src/roster/index.ts";
import type { Look } from "../src/roster/looks.ts";
import { at } from "../src/view/body/joints.ts";
import { dressOf } from "../src/view/body/palette.ts";
import { styles } from "../src/view/body/styles.ts";
import { referee } from "../src/view/match-view.ts";
import { packed } from "../src/view/real/athlete.ts";
import { createBody } from "../src/view/real/body.ts";
import { hatOf } from "../src/view/real/hatter.ts";
import { headFormOf } from "../src/view/real/headform.ts";
import { hungFrom } from "../src/view/real/hung.ts";
import { outfitFor } from "../src/view/real/outfits.ts";
import { personOf } from "../src/view/real/shape.ts";
import { grown, sheetOf, surfaceOf } from "../src/view/real/sheets.ts";
import { coarseOf } from "../src/view/real/surfaces.ts";
import { clothed } from "../src/view/real/wear.ts";
import { installFakeCanvas } from "./support/fake-canvas.ts";

// The wrestlers in the flesh: grown from two athletes into everybody on the roster, dressed, and hatted to fit their own heads.

let remove = (): void => undefined;
beforeAll(() => {
  remove = installFakeCanvas(window);
});
afterAll(() => remove());

const wrestler = (id: string) => {
  const found = roster.find(({ fighter }) => fighter.id === id);
  if (found === undefined) throw new Error(`Nobody called ${id}`);
  return found;
};
const built = (id: string, detail = 2.4) =>
  createBody(wrestler(id), { amount: 0.25, bling: 0, detail });
const personal = (id: string) => {
  const { fighter, look } = wrestler(id);
  return {
    hung: hungFrom(personOf(look, fighter.weight, fighter.style, id)),
    look,
  };
};
const placesOf = (shape: BufferGeometry): Vector3[] => {
  const from = shape.getAttribute("position");
  return Array.from({ length: from.count }, (_, i) =>
    new Vector3().fromBufferAttribute(from, i),
  );
};

describe("the athletes", () => {
  it("grows somebody heavy wider than somebody light, and the same person twice alike", () => {
    const by = roster
      .filter(({ look }) => look.species === "human" && look.body === "m")
      .sort((a, b) => a.fighter.weight - b.fighter.weight);
    // How far forward a shirt stands over their belly.
    const belly = (id: string): number => {
      const { hung } = personal(id);
      const { top } = hung.one.wears;
      if (top === undefined) throw new Error("No shirt");
      const places = grown(sheetOf(top), hung.shares);
      const y = (hung.frame.position[at("pelvis")]?.y ?? 1) + 0.12;
      let most = 0;
      for (let i = 0; i < places.length; i += 3)
        if (
          Math.abs((places[i + 1] ?? 0) - y) < 0.03 &&
          Math.abs(places[i] ?? 9) < 0.1
        )
          most = Math.max(most, places[i + 2] ?? 0);
      return most;
    };
    const light = by[0]?.fighter.id ?? "";
    const heavy = by.at(-1)?.fighter.id ?? "";
    expect(belly(heavy)).toBeGreaterThan(belly(light) * 1.05);
    expect(belly(heavy)).toBe(belly(heavy));
  });

  it("hangs every corner on the skeleton with its whole weight", () => {
    for (const id of ["freddy-frost", "sia-stables", "ledge", "meta-foxx"]) {
      const body = built(id);
      body.group.traverse((one) => {
        if (!(one instanceof Mesh)) return;
        const shape: BufferGeometry = (one as SkinnedMesh).geometry;
        const weight = shape.attributes["skinWeight"];
        const bone = shape.attributes["skinIndex"];
        if (weight === undefined || bone === undefined) return;
        for (let i = 0; i < weight.count; i += 97) {
          const sum = [0, 1, 2, 3].reduce(
            (all, k) => all + weight.getComponent(i, k),
            0,
          );
          expect(sum).toBeCloseTo(1, 1);
          expect(bone.getX(i)).toBeLessThan(body.bones.length);
        }
      });
      body.dispose();
    }
  });

  it("gives a person's face its looks, though a steel one was made from the same sheet before", () => {
    const looks = (id: string): number => {
      const body = built(id, 1.5);
      let most = 0;
      body.group.traverse((one) => {
        if (one instanceof Mesh) {
          const shape: BufferGeometry = one.geometry;
          most = Math.max(most, shape.morphAttributes.position?.length ?? 0);
        }
      });
      body.dispose();
      return most;
    };
    expect(looks("ledge")).toBe(0);
    expect(looks("fud-fiend")).toBe(packed.looks.length);
  });

  it("lets one go without taking from anybody else what they share", () => {
    const [one, other] = [built("freddy-frost"), built("arbiter-tom")];
    const weightsOf = (body: typeof one): unknown[] => {
      const all: unknown[] = [];
      body.group.traverse((mesh) => {
        if (mesh instanceof Mesh) {
          const shape: BufferGeometry = mesh.geometry;
          all.push(shape.attributes["skinWeight"]);
        }
      });
      return all.filter((some) => some !== undefined);
    };
    const theirs = weightsOf(other);
    // (Some of what they are made of is the very same.)
    expect(weightsOf(one).some((some) => theirs.includes(some))).toBe(true);
    one.dispose();
    expect(weightsOf(one).some((some) => theirs.includes(some))).toBe(false);
    expect(weightsOf(other)).toEqual(theirs);
    other.dispose();
  });

  it("draws the same surface in far fewer triangles for a slower machine", () => {
    const { hung } = personal("freddy-frost");
    const { sheet } = hung.skin.laid;
    const whole = surfaceOf(packed.skin.face);
    const few = coarseOf(whole, sheet, 0.009);
    expect(coarseOf(whole, sheet, 0)).toBe(whole);
    expect(few.index.length).toBeLessThan(whole.index.length * 0.6);
    expect(few.index.length).toBeGreaterThan(300);
    expect(coarseOf(whole, sheet, 0.009)).toBe(few);
    expect(sheetOf(hung.one.mouth)).toBe(sheetOf(hung.one.mouth));
  });
});

describe("their clothes", () => {
  it("dresses all six styles, every costume and the referee, each from the wardrobe there is", () => {
    const sheets = new Set(
      Object.keys(personal("freddy-frost").hung.one.wears),
    );
    const looks: Look[] = roster.map(({ look }) => look);
    for (const [n, look] of looks.entries()) {
      const style = [...styles, "official" as const, null][n % 8] ?? null;
      const outfit = outfitFor(look, dressOf(look), style);
      expect(outfit.layers.length).toBeGreaterThan(1);
      for (const { sheet } of outfit.layers) expect(sheets).toContain(sheet);
      // Something on their feet, and something over their legs.
      const worn = outfit.layers.map(({ sheet }) => sheet);
      expect(
        worn.some((sheet) => sheet === "boot" || sheet === "sneaker"),
      ).toBe(true);
      expect(worn.includes("bottom") || outfit.skirts.length > 0).toBe(true);
    }
  });

  it("puts the referee, and nobody else, in black and white stripes", () => {
    const striped = (who: typeof referee): boolean => {
      const body = createBody(who, { amount: 0.25, bling: 0, detail: 2.4 });
      let found = false;
      body.group.traverse((one) => {
        if (!(one instanceof Mesh)) return;
        const { material } = one as SkinnedMesh;
        const all = Array.isArray(material) ? material : [material];
        found ||= all.some((some) =>
          some.customProgramCacheKey().includes("official"),
        );
      });
      body.dispose();
      return found;
    };
    expect(striped(referee)).toBe(true);
    expect(striped(wrestler("freddy-frost"))).toBe(false);
  });

  it("never leaves anyone looking bare: cloth in a colour of skin is dyed another", () => {
    expect(clothed("#7c5344", "#c99a72")).not.toBe("#7c5344");
    expect(clothed("#7c5344", "#4a2c1d")).not.toBe(
      clothed("#7c5344", "#c99a72"),
    );
    for (const fine of ["#1f6fb0", "#a8182c", "#c9c6be", "#262626"])
      expect(clothed(fine, "#c99a72")).toBe(fine);
  });
});

describe("their hats", () => {
  const gears = [
    "bandana",
    "beanie",
    "cap",
    "chef",
    "cowboy",
    "crown",
    "gnome",
    "headband",
    "headset",
    "helmet",
    "hood",
    "horn",
    "knit",
    "laurel",
    "samurai",
    "tiara",
    "tricorn",
    "viking",
    "wizard",
  ];
  const glasses = ["glasses", "goggles", "shades", "visor"];
  const made = (id: string, gear: string): Vector3[] | null => {
    const { hung, look } = personal(id);
    const all: Vector3[] = [];
    const fits = hatOf(
      (shape, _paint, placed) => {
        const [x, y, z] = placed?.at ?? [0, 0, 0];
        if (placed === undefined) all.push(...placesOf(shape));
        else all.push(new Vector3(x, y, z));
      },
      headFormOf(hung),
      gear,
      dressOf(look),
    );
    return fits ? all : null;
  };

  it("fits every hat to the head under it, a man's or a woman's: over the skull, clear of the eyes", () => {
    for (const id of ["freddy-frost", "sia-stables"]) {
      const form = headFormOf(personal(id).hung);
      for (const gear of gears) {
        const places = made(id, gear);
        if (places === null) throw new Error(`No ${gear}`);
        const top = Math.max(...places.map(({ y }) => y));
        expect(top, gear).toBeGreaterThan(form.eye.y + 0.03);
        for (const place of places) {
          expect(Number.isFinite(place.x + place.y + place.z), gear).toBe(true);
          expect(place.length(), gear).toBeLessThan(0.62);
          // (The microphone of a headset comes round to the mouth, under the eyes.)
          const before =
            Math.abs(Math.abs(place.x) - form.eye.x) < 0.012 &&
            Math.abs(place.y - form.eye.y) < 0.008 &&
            place.z > form.eye.z;
          expect(before, gear).toBe(false);
        }
      }
    }
  });

  it("sets glasses before the eyes and not in them", () => {
    for (const id of ["freddy-frost", "sia-stables"]) {
      const form = headFormOf(personal(id).hung);
      for (const gear of glasses) {
        const places = made(id, gear) ?? [];
        const front = Math.max(...places.map(({ z }) => z));
        expect(front, gear).toBeGreaterThan(form.brow);
        expect(front, gear).toBeLessThan(form.brow + 0.03);
      }
    }
  });

  it("says so when a thing is not a hat of its making", () => {
    expect(made("freddy-frost", "alarm")).toBeNull();
    expect(made("freddy-frost", "none")).toBeNull();
  });

  it("measures the skull: a height is found at the depth that leads back to it", () => {
    const form = headFormOf(personal("freddy-frost").hung);
    for (const round of [0, 1, 2.5, 4]) {
      const y = form.eye.y + 0.05;
      expect(form.level(y, round).y).toBeCloseTo(y, 3);
      expect(form.level(form.centre.y - 0.08, round).y).toBeCloseTo(
        form.centre.y - 0.08,
        6,
      );
      const near = form.level(y, round).distanceTo(form.centre);
      expect(
        form.level(y, round, 0.02).distanceTo(form.centre),
      ).toBeGreaterThan(near + 0.015);
    }
  });
});
