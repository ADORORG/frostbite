import type { Object3D } from "three";

import { type HeroId, heroIds } from "../rules/constants.ts";
import { buildCharacter, type Character } from "./body/character.ts";
import { picturesRead } from "./body/people.ts";
import { buildFamily, type Family, familyTones } from "./family.ts";
import type { Stage } from "./stage.ts";
import {
  createSight,
  softwareSight,
  softwareWarming,
  softwareTriangles,
  thinInstances,
} from "./software.ts";
import { buildWorld } from "./world.ts";
import type { World } from "./world-frame.ts";

// What the view draws, made a part at a time (the world, then each of the family), each part in a task of its own, so the page goes on
// answering while it is made (where the picture is drawn in software the whole would hold it for seconds). In software it is then made
// lighter (`software.ts`). Nothing is drawn until every shader is built.
export interface Parts {
  readonly family: Family;
  readonly tones: ReturnType<typeof familyTones>;
  // Keeps what is too far off undrawn (in software; elsewhere nothing).
  readonly sight: (camera: Object3D) => void;
  readonly world: World;
}

const breathe = (): Promise<void> =>
  new Promise((settle) => {
    setTimeout(settle, 0);
  });

// `more` makes whatever else is to be ready before anything is drawn, once the world and the family are there; it is given a way to rest.
export async function assemble(
  stage: Stage,
  more: (parts: Parts, rest: () => Promise<void>) => Promise<void> = () =>
    Promise.resolve(),
): Promise<Parts> {
  const drawn = stage.quality;
  await breathe();
  // Drawn in software, the glasses and the pond show no reflection (each would draw the whole scene again).
  const world = buildWorld(
    drawn.amount,
    drawn.lights,
    stage.software ? 0 : drawn.shadows > 0 ? 512 : 256,
    drawn.detail,
  );
  const tones = familyTones();
  const made: Character[] = [];
  for (const hero of heroIds) {
    await breathe();
    made.push(
      buildCharacter(hero, {
        detail: drawn.detail,
        hairAmount: drawn.amount,
        tone: tones[hero],
      }),
    );
  }
  // One made for each of the family, in the family's order.
  const characters = Object.fromEntries(
    heroIds.map((hero, index) => [hero, made[index]]),
  ) as Record<HeroId, Character>;
  const family = buildFamily(drawn.detail, drawn.amount, {
    characters,
    tones,
  });
  stage.scene.add(world.group, family.group);
  let sight: Parts["sight"] = () => undefined;
  if (stage.software) {
    thinInstances(stage.scene, softwareTriangles);
    const far = createSight(stage.scene, softwareSight, softwareWarming);
    sight = (camera) => {
      far(camera);
    };
  }
  await picturesRead();
  const parts = { family, sight, tones, world };
  await more(parts, breathe);
  await stage.prepare();
  return parts;
}
