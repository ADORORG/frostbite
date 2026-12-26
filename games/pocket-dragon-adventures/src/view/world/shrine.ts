import { BoxGeometry, Group, Mesh, TorusGeometry, Vector3 } from "three";

import { eggs, rooms } from "../../rules/level.ts";
import { paintByUv, smooth } from "../paint.ts";
import { readModels } from "../treasures/load.ts";
import { bakedLook } from "./baked.ts";
import { crystals } from "./crystals.ts";
import woven from "./data/nest.json" with { type: "json" };
import { eggMaterial, eggShape, neon } from "./eggs.ts";
import { type Kit, solid } from "./kit.ts";

// The Shrine of Neon Eggs: stone steps up to a nest of twigs heaped with glowing eggs and pale crystals, under a great rune arch set in
// the north wall, its letters glowing gold. The Heart Egg, the biggest, sits in the middle of the nest; it is lifted out when taken.
export interface Shrine {
  readonly group: Group;
  readonly heart: Mesh;
  // The other eggs of the nest, which flare when the Heart Egg is touched.
  readonly nestEggs: readonly Mesh[];
  // Where the nest's glow is, in metres.
  readonly glowAt: Vector3;
  readonly arch: Mesh;
}

const metres = (mm: number): number => mm / 1000;

// The letters round the arch: a band of angular runes.
function archRunes(): ReturnType<typeof paintByUv> {
  return paintByUv(512, 64, (u, v) => {
    const cell = (u * 24) % 1;
    const which = Math.floor(u * 24);
    const pick = Math.abs(Math.sin(which * 78.233) * 43758.5) % 1;
    let ink = 1 - smooth(0.05, 0.1, Math.abs(cell - 0.5));
    if (pick > 0.3)
      ink = Math.max(
        ink,
        1 - smooth(0.05, 0.1, Math.abs(v - 0.3 - cell * 0.4)),
      );
    if (pick > 0.6)
      ink = Math.max(ink, 1 - smooth(0.05, 0.1, Math.abs(v - 0.75)));
    ink *=
      smooth(0.15, 0.25, v) *
      smooth(0.15, 0.25, 1 - v) *
      smooth(0.1, 0.18, cell) *
      smooth(0.1, 0.18, 1 - cell);
    const level = 0.05 + ink * 0.95;
    return [level, level * 0.85, level * 0.5];
  });
}

export function buildShrine(kit: Kit): Shrine {
  const group = new Group();
  group.name = "shrine";
  const nest = eggs[2];
  const cx = metres(nest?.x ?? 0);
  const cz = metres(nest?.z ?? -43_000);
  const wall = metres(rooms.shrine.z0);
  // Three steps up from the foot of the dais to the nest, the dais running back to the north wall.
  const steps = [0, 1, 2].map((step) => {
    const half = 1.3 - step * 0.22;
    const front = cz + 1.3 - step * 0.35;
    return new BoxGeometry(half * 2, 0.26 * (step + 1), front - wall).translate(
      cx,
      0.13 * (step + 1),
      (front + wall) / 2,
    );
  });
  group.add(solid(steps, kit.stone));
  // The nest, woven in Blender of hundreds of old twigs, with straw and down in it.
  const nestLook = bakedLook(woven);
  void readModels(woven.model, () => nestLook).then((models) => {
    const ring = models.get("Nest");
    if (ring === undefined) return;
    ring.position.set(cx, 0.76, cz);
    ring.scale.set(0.78, 0.56, 0.78);
    ring.traverse((part) => {
      part.castShadow = true;
      part.receiveShadow = true;
    });
    group.add(ring);
  });
  const shape = eggShape();
  const nestEggs: Mesh[] = [];
  const placed: readonly (readonly [number, number, number, number])[] = [
    [-0.42, 0.12, 0.42, 0],
    [0.4, 0.18, 0.4, 2],
    [-0.15, -0.38, 0.38, 3],
    [0.28, -0.35, 0.4, 4],
    [-0.5, -0.12, 0.34, 1],
    [0.52, -0.08, 0.34, 3],
    [0.05, 0.42, 0.36, 2],
  ];
  placed.forEach(([dx, dz, size, colour], index) => {
    const egg = new Mesh(shape, eggMaterial(neon[colour] ?? [1, 1, 1]));
    egg.scale.setScalar(size);
    egg.position.set(cx + dx, 0.82, cz + dz);
    egg.rotation.set(dz * 0.4, index, -dx * 0.4);
    group.add(egg);
    nestEggs.push(egg);
  });
  const heart = new Mesh(shape, eggMaterial(neon[0] ?? [1, 0.3, 0.7]));
  heart.scale.setScalar(0.52);
  heart.position.set(cx, 0.84, cz);
  heart.castShadow = true;
  group.add(heart);
  group.add(
    crystals(
      (
        [
          [-0.8, -0.72, 0.62],
          [0.82, -0.7, 0.78],
          [-0.8, 0.74, 0.46],
          [0.79, 0.76, 0.56],
          [0.05, -0.86, 0.74],
        ] as const
      ).map(([dx, dz, tall]) => ({
        at: new Vector3(cx + dx, 0.76, cz + dz),
        lean: [dx * 0.3, dz * 0.3],
        tall,
      })),
      [0.3, 0.62, 0.86],
    ),
  );
  // The rune arch on the north wall, round the nest: two piers and the round head, its face carved with glowing letters.
  const piers = [-1, 1].map((side) =>
    new BoxGeometry(0.7, 4.2, 0.6).translate(cx + side * 2.6, 2.1, wall + 0.3),
  );
  const head = new TorusGeometry(2.6, 0.38, 8, 28, Math.PI)
    .scale(1, 1, 0.8)
    .translate(cx, 4.2, wall + 0.3);
  group.add(solid([...piers, head], kit.darkStone));
  const runes = kit.rune.clone();
  runes.emissive.set("#ffb040");
  runes.emissiveMap = archRunes();
  runes.emissiveIntensity = 1.6;
  const arch = new Mesh(
    new TorusGeometry(2.6, 0.2, 4, 48, Math.PI).scale(1, 1, 0.3),
    runes,
  );
  arch.position.set(cx, 4.2, wall + 0.64);
  group.add(arch);
  return { arch, glowAt: new Vector3(cx, 1.4, cz), group, heart, nestEggs };
}
