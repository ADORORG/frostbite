import { Group } from "three";

import type { HeroId } from "../../rules/constants.ts";
import { createMotes } from "../fx/motes.ts";
import type { Direction, FilmId, Scene } from "./films.ts";
import { films } from "./films.ts";
import { createStorm } from "./storm.ts";
import { createWeaving } from "./weaving.ts";
import { createWhale } from "./whale.ts";

// What is made only for the films: the storm Sparky comes out of, the jackets being woven in light, the city and the whale, and a throw of
// stardust round whatever somebody has just built. They are in the world from the first, unseen, so nothing is built when a film begins.
export interface Extras {
  readonly group: Group;
  update(scene: Scene | null): void;
}

export function createExtras(jacket: (hero: HeroId) => Group | null): Extras {
  const group = new Group();
  group.name = "films";
  const storm = createStorm();
  const weaving = createWeaving(jacket);
  const whale = createWhale();
  const dust = createMotes({
    colours: ["#8ff0ff", "#ffe2a0", "#ffb0e0"],
    count: 110,
    flow: "burst",
    high: 0.4,
    seed: 3_303,
    size: 0.05,
    wide: 0.9,
  });
  group.add(storm.group, weaving.group, whale.group, dust.points);
  return {
    group,
    update(scene) {
      const id: FilmId | null = scene?.film.id ?? null;
      const since = scene?.film.since ?? 0;
      storm.update(id === "sparky" ? since : null);
      weaving.update(id === "jackets" ? scene : null);
      whale.group.visible = false;
      if (scene !== null && id === "hologram")
        whale.update(since, scene.time, scene.characters.kai);
      dust.points.visible = id === "grow" || id === "kept";
      if (scene === null || !dust.points.visible) return;
      const direction: Direction = films[id === "kept" ? "kept" : "grow"];
      dust.points.position.copy(direction.shoot(scene).look);
      dust.show(1, Math.min(1, since / 1.8));
    },
  };
}
