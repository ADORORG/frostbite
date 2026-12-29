import {
  CylinderGeometry,
  Group,
  type Mesh,
  SphereGeometry,
  Vector3,
} from "three";

import { incubator, rooms, runMiddle } from "../../rules/level.ts";
import { savannaTrees } from "../../rules/scenery.ts";
import { rockShape } from "../fx/rocks.ts";
import { acacias, dryGrass } from "./acacias.ts";
import { buildIncubator, type Incubator } from "./incubator.ts";
import { type Kit, solid, turned } from "./kit.ts";
import {
  cliffFace,
  mouthLining,
  redBoulders,
  redRock,
  savannaGround,
} from "./savanna.ts";
import { sunsetSky } from "./sunset.ts";

// Outside the Depths: a savanna at sunset, stony red earth and dry gold grass under a burning sky, flat-topped trees, red boulders at the
// foot of the broken cliff the Fire Run comes out of, a ruined pavilion far off, and the old incubator the eggs are hatched in
// (`incubator.ts`). The land is `savanna.ts`, the trees and the grass
// `acacias.ts`, the sky `sunset.ts`.
export interface Outside {
  readonly group: Group;
  readonly incubator: Incubator;
  readonly pad: Vector3;
  readonly tubeGlow: Vector3;
  readonly sky: Mesh;
}

const metres = (mm: number): number => mm / 1000;
// The incubator is drawn a third as big again as its model, so the hatchlings have room on its pad.
export const incubatorScale = 1.35;

// A ruined pavilion far off: a cracked platform, four columns (one broken short) and what is left of a round roof.
function pavilion(kit: Kit): Mesh {
  return solid(
    [
      new CylinderGeometry(3.4, 3.7, 0.5, 10).translate(0, 0.2, 0),
      new CylinderGeometry(3, 3.2, 0.35, 10).translate(0, 0.6, 0),
      ...[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => {
          const high = sx < 0 && sz > 0 ? 1.7 : 3.2;
          return turned(
            [
              [0.36, 0],
              [0.36, 0.2],
              [0.25, 0.3],
              [0.22, high - 0.25],
              [0.34, high],
              [0, high],
            ],
            12,
          ).translate(sx * 1.8, 0.75, sz * 1.8);
        }),
      ),
      new SphereGeometry(2.8, 16, 8, 0.4, Math.PI * 1.55, 0, Math.PI / 2)
        .scale(1, 0.62, 1)
        .translate(0, 3.9, 0),
      ...[0, 1, 2, 3].map((k) =>
        rockShape(0.35 + k * 0.1, k).translate(
          -2.4 - k * 0.7,
          0.2,
          2 + k * 0.5,
        ),
      ),
    ],
    kit.darkStone,
  );
}

export function buildOutside(kit: Kit, amount: number, detail = 1): Outside {
  const group = new Group();
  group.name = "outside";
  const area = rooms.outside;
  const centre = new Vector3(
    metres((area.x0 + area.x1) / 2),
    0,
    metres((area.z0 + area.z1) / 2),
  );
  const sky = sunsetSky();
  sky.position.copy(centre);
  const rock = redRock();
  group.add(
    savannaGround(area, detail),
    sky,
    cliffFace(area, rock),
    mouthLining(area, rock),
    redBoulders(area, rock),
    acacias(
      [
        ...savannaTrees.map(
          (tree) => new Vector3(metres(tree.x), 0, metres(tree.z)),
        ),
        ...[
          [-14, -10.5],
          [-19, 11.5],
          [-27, -3],
        ].map(
          ([dx = 0, dz = 0]) => new Vector3(centre.x + dx, 0, centre.z + dz),
        ),
      ],
      amount,
    ),
    dryGrass(
      Math.round(900 * amount),
      centre,
      (x, z) =>
        Math.hypot(x - metres(incubator.x), z - metres(incubator.z)) < 2.4 ||
        (x > metres(area.x1) - 6 && Math.abs(z - metres(runMiddle)) < 2.6) ||
        x > metres(area.x1) - 1.4,
    ),
  );
  const ruin = pavilion(kit);
  ruin.position.set(centre.x - 34, 0, centre.z - 14);
  group.add(ruin);
  const drum = buildIncubator();
  drum.group.position.set(metres(incubator.x), 0, metres(incubator.z));
  drum.group.rotation.y = Math.PI / 2;
  drum.group.scale.setScalar(incubatorScale);
  group.add(drum.group);
  const pad = new Vector3(
    metres(incubator.x),
    0.88 * incubatorScale,
    metres(incubator.z),
  );
  const tubeGlow = new Vector3(
    metres(incubator.x) + 0.3 * incubatorScale,
    0.66 * incubatorScale,
    metres(incubator.z) + 0.98 * incubatorScale,
  );
  return { group, incubator: drum, pad, sky, tubeGlow };
}
