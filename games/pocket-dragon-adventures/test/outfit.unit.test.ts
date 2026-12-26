import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  ShaderLib,
  SkinnedMesh,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
  Vector3,
} from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { startRun } from "../src/rules/state.ts";
import {
  clothMaterial,
  createWeather,
  cutCloth,
  restMatrix,
} from "../src/view/beast/cloth.ts";
import { createHolo } from "../src/view/beast/holo.ts";
import {
  girls,
  outfitIds,
  outfitsFor,
  styles,
} from "../src/view/beast/outfit.ts";
import { buildBeast } from "../src/view/beast/rig.ts";
import { frontOf } from "../src/view/beast/wardrobe.ts";
import { type DragonModel, loadDragon } from "../src/view/dragons/load.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { createCodex } from "../src/view/world/codex.ts";
import { createTremor } from "../src/view/world/tremor.ts";

// What the dragons wear, cut from their own skins so it fits each one: the shirt with its one button, the bandana (tied in a bow on the girls), the gold
// chain and medallion and the bracelets, and the wind in them. And two things of the Depths drawn round them: the holographic codex books
// over the glyph statues, and the stones that come down as each egg is lifted.
const programOf = (): WebGLProgramParametersWithUniforms =>
  ({
    fragmentShader: ShaderLib.standard.fragmentShader,
    uniforms: {},
    vertexShader: ShaderLib.standard.vertexShader,
  }) as unknown as WebGLProgramParametersWithUniforms;

let tiger: DragonModel;
let lightning: DragonModel;
beforeAll(async () => {
  [tiger, lightning] = await Promise.all([
    loadDragon("tiger"),
    loadDragon("lightning"),
  ]);
}, 60_000);

describe("the outfits", () => {
  it("dress every dragon in every outfit, the street outfit with all its pieces", () => {
    for (const model of [tiger, lightning])
      for (const id of outfitIds) {
        const rig = buildBeast(model, "tiger", "cast", 0, id);
        expect(rig.outfit?.id ?? "bare").toBe(id);
        rig.outfit?.update(1.5, 0.8);
        rig.outfit?.show(false);
        rig.outfit?.show(true);
        rig.dispose();
      }
    const rig = buildBeast(tiger, "tiger", "hero", 0, "street");
    const names: string[] = [];
    rig.root.traverse((part) => names.push(part.name));
    // The shirt and the bandana, and the gold that lies on its skin: the chain, and a pair of bangles for each front leg.
    expect(names.filter((name) => name === "Cloth")).toHaveLength(5);
    const piecesOf = (root: typeof rig.root): number => {
      let pieces = 0;
      root.traverse((part) => {
        if (part instanceof Mesh && !(part instanceof SkinnedMesh)) pieces += 1;
      });
      return pieces;
    };
    // The button, and the medallion's ring, frame and stone.
    const plain = piecesOf(rig.root);
    expect(plain).toBeGreaterThanOrEqual(4);
    // Only the girls' bandana is tied in a bow: two lobes and two tails more.
    expect(girls).toEqual(["pinky"]);
    const bowed = buildBeast(tiger, "pinky", "hero", 0, "street");
    expect(piecesOf(bowed.root)).toBe(plain + 4);
    bowed.dispose();
    rig.dispose();
    let after = 0;
    rig.root.traverse((part) => {
      if (part instanceof Mesh && !(part instanceof SkinnedMesh)) after += 1;
    });
    expect(after).toBe(0);
    expect(styles.street.name).toBe("Street");
    // The bow is Pinky's alone.
    expect(outfitsFor("pinky")).toContain("bow");
    expect(outfitsFor("tiger")).not.toContain("bow");
    expect(outfitsFor("tiger")).toHaveLength(outfitIds.length - 1);
  });

  it("cut cloth from the skin, lifted off it, with smooth edges cut in its shader", () => {
    const rig = buildBeast(tiger, "tiger", "hatchling", 0);
    const body = rig.meshes.reduce((a, b) =>
      a.geometry.getAttribute("position").count >
      b.geometry.getAttribute("position").count
        ? a
        : b,
    );
    expect(restMatrix(body).determinant()).not.toBe(0);
    const band = cutCloth(body, {
      flow: () => 0.5,
      keep: ({ at, bone }) => bone === "headx" && at.y > 0.35 && at.y < 0.42,
      lift: () => 0.004,
    });
    expect(band?.getAttribute("clothAt").count).toBeGreaterThan(100);
    expect(band?.getAttribute("flow").count).toBe(
      band?.getAttribute("position").count,
    );
    expect(
      cutCloth(body, { flow: () => 0, keep: () => false, lift: () => 0 }),
    ).toBeNull();
    if (band !== null && band !== undefined) {
      expect(frontOf(band, 0.38)).not.toBeNull();
      expect(frontOf(band, 5)).toBeNull();
    }
    const unindexed = new SkinnedMesh(new BufferGeometry());
    unindexed.geometry.setAttribute(
      "position",
      new Float32BufferAttribute([0, 0, 0], 3),
    );
    expect(
      cutCloth(unindexed, { flow: () => 0, keep: () => true, lift: () => 0 }),
    ).toBeNull();
    const weather = createWeather();
    const material = clothMaterial(
      { colour: "#ffffff", fleck: "#000000", sparkles: 20, trim: "at.y > 1.0" },
      weather,
      createHolo(),
    );
    const program = programOf();
    material.onBeforeCompile(program, {} as WebGLRenderer);
    expect(program.fragmentShader).toContain("if (at.y > 1.0) discard;");
    expect(program.vertexShader).toContain("clothWind");
    expect(program.uniforms.clothTime).toBe(weather.time);
    expect(material.customProgramCacheKey()).toBe("cloth-20-0-at.y > 1.0");
    const plain = clothMaterial(
      { colour: "#fff", fleck: "#000", sparkles: 0 },
      weather,
      createHolo(),
    );
    expect(plain.customProgramCacheKey()).toBe("cloth-0-0-false");
    rig.dispose();
  });
});

describe("the Depths round the dragon", () => {
  it("hang a codex of light over each glyph statue, gold and leafing once its glyph is read", () => {
    const codex = createCodex();
    expect(codex.group.children).toHaveLength(3);
    for (let k = 0; k < 120; k += 1)
      codex.update({ ...startRun(1), read: 0b001 }, k / 30);
    const [read, unread] = codex.group.children;
    const leafOf = (book: typeof read): boolean | undefined =>
      book?.children[2]?.visible;
    expect(leafOf(read)).toBe(true);
    expect(leafOf(unread)).toBe(false);
  });

  it("bring stones down about the dragon as each egg is lifted, which settle and sink away", () => {
    const tremor = createTremor(new MeshStandardMaterial());
    const dust = createParticles(200);
    const at = new Vector3();
    const start = startRun(1);
    expect(tremor.update(start, 1 / 30, at, dust)).toBe(0);
    const shake = tremor.update(
      { ...start, eggs: 0b001, tick: 10 },
      1 / 30,
      at,
      dust,
    );
    expect(shake).toBeGreaterThan(0);
    let last = shake;
    for (let k = 0; k < 400; k += 1)
      last = tremor.update(
        { ...start, eggs: 0b001, tick: 11 + k },
        1 / 30,
        at,
        dust,
      );
    expect(last).toBe(0);
    expect(tremor.mesh.count).toBe(46);
    expect(tremor.update(start, 1 / 30, at, dust)).toBe(0);
  });
});
