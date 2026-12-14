import {
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  Vector3,
} from "three";

import {
  braziers,
  eggs,
  pillars,
  potions,
  runeStones,
  shards,
} from "../../rules/level.ts";
import { eggMaterial, eggShape, neon } from "./eggs.ts";
import { brazier, runeStone } from "./furniture.ts";
import { heights } from "./halls.ts";
import { type Kit, solid, turned } from "./kit.ts";

// The Depths' furniture: braziers of iron on carved stone, the rune stones with their glowing glyphs, the two pedestals with the violet and
// cyan eggs on them, the pillars, the crystal shards floating where they lie, and the potions.
export interface Props {
  readonly group: Group;
  // Each brazier's coals (glowing once lit) and where its fire burns, in metres.
  readonly coals: readonly Mesh[];
  readonly fireAt: readonly Vector3[];
  // Each rune stone's glyphs: cyan to be read, gold once read.
  readonly glyphs: readonly Mesh[];
  // The violet and cyan eggs on their pedestals, hidden once taken.
  readonly pedestalEggs: readonly Mesh[];
  readonly shards: InstancedMesh;
  readonly potions: readonly Group[];
}

const metres = (mm: number): number => mm / 1000;

function pillar(kit: Kit, height: number): Mesh {
  const shaft = new CylinderGeometry(0.36, 0.4, height - 0.7, 16, 1).translate(
    0,
    height / 2,
    0,
  );
  const base = turned(
    [
      [0.001, 0],
      [0.55, 0],
      [0.55, 0.22],
      [0.42, 0.36],
      [0.001, 0.36],
    ],
    16,
  );
  const capital = turned(
    [
      [0.001, height - 0.36],
      [0.4, height - 0.36],
      [0.55, height - 0.16],
      [0.55, height],
      [0.001, height],
    ],
    16,
  );
  return solid([shaft, base, capital], kit.stone);
}

export function buildProps(kit: Kit, eggSize: number): Props {
  const group = new Group();
  group.name = "props";
  const coals: Mesh[] = [];
  const fireAt: Vector3[] = [];
  for (const point of braziers) {
    const made = brazier(kit);
    made.group.position.set(metres(point.x), 0, metres(point.z));
    group.add(made.group);
    coals.push(made.coals);
    fireAt.push(new Vector3(metres(point.x), 1.05, metres(point.z)));
  }
  const glyphs: Mesh[] = [];
  runeStones.forEach((point, index) => {
    const made = runeStone(kit, index * 5 + 1);
    made.group.position.set(metres(point.x), 0, metres(point.z));
    made.group.rotation.y = index === 0 ? 0 : Math.PI;
    group.add(made.group);
    glyphs.push(made.glyphs);
  });
  const pedestalEggs: Mesh[] = [];
  eggs.slice(0, 2).forEach((point, index) => {
    const column = turned(
      [
        [0.001, 0],
        [0.46, 0],
        [0.46, 0.14],
        [0.3, 0.24],
        [0.26, 0.82],
        [0.4, 0.92],
        [0.4, 1.0],
        [0.001, 1.0],
      ],
      18,
    );
    const stand = solid([column], kit.darkStone);
    stand.position.set(metres(point.x), 0, metres(point.z));
    const colour = neon[index === 0 ? 3 : 1] ?? [1, 1, 1];
    const egg = new Mesh(
      eggShape().scale(0.42, 0.44, 0.42),
      eggMaterial(colour, index + 2, eggSize),
    );
    egg.position.set(metres(point.x), 1.0, metres(point.z));
    egg.castShadow = true;
    group.add(stand, egg);
    pedestalEggs.push(egg);
  });
  for (const box of pillars) {
    const room = box.z0 < -30_000 ? "shrine" : "beamHall";
    const column = pillar(kit, heights[room]);
    column.position.set(
      metres((box.x0 + box.x1) / 2),
      0,
      metres((box.z0 + box.z1) / 2),
    );
    group.add(column);
  }
  const shardMesh = new InstancedMesh(
    new OctahedronGeometry(0.11, 0).scale(0.7, 1.9, 0.7),
    kit.crystal,
    shards.length,
  );
  const matrix = new Matrix4();
  shards.forEach((point, index) =>
    shardMesh.setMatrixAt(
      index,
      matrix.makeTranslation(metres(point.x), 0.6, metres(point.z)),
    ),
  );
  group.add(shardMesh);
  const potionGlass = new MeshStandardMaterial({
    color: "#ff3550",
    emissive: new Color("#ff1030"),
    emissiveIntensity: 0.9,
    metalness: 0.1,
    roughness: 0.15,
  });
  const potionGroups = potions.map((point) => {
    const flask = new Group();
    const glass = solid(
      [
        turned(
          [
            [0.001, 0],
            [0.09, 0.01],
            [0.12, 0.08],
            [0.1, 0.17],
            [0.035, 0.22],
            [0.035, 0.29],
            [0.001, 0.29],
          ],
          14,
        ),
      ],
      potionGlass,
    );
    const cork = solid(
      [new CylinderGeometry(0.04, 0.035, 0.06, 8).translate(0, 0.31, 0)],
      kit.wood,
    );
    flask.add(glass, cork);
    flask.position.set(metres(point.x), 0, metres(point.z));
    group.add(flask);
    return flask;
  });
  return {
    coals,
    fireAt,
    glyphs,
    group,
    pedestalEggs,
    potions: potionGroups,
    shards: shardMesh,
  };
}
