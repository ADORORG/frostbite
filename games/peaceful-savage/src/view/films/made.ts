import { Vector3 } from "three";

import type { HeroId } from "../../rules/constants.ts";
import { creations } from "../../rules/create.ts";
import { smooth } from "../body/profile.ts";
import { groundAt } from "../world/ground.ts";
import type { Direction, Scene } from "./films.ts";

// The thing somebody is making, seen close as it grows. `grow`: after each step, the camera goes in among what has just been built, on its
// own level, and round it. `kept`: finished, all of it, from its foot to its crown.
const spans: Readonly<
  Record<HeroId, { readonly foot: number; readonly tall: number }>
> = {
  ali: { foot: 1.7, tall: 0.6 },
  heerah: { foot: 0.7, tall: 1.6 },
  kai: { foot: 0.9, tall: 2.05 },
  zora: { foot: 1.05, tall: 0.9 },
};
// From where each is seen with nothing in the way: Kai's from the open porch, Zora's from the meadow, Mama's and Daddy's down the room.
const fronts: Readonly<Record<HeroId, number>> = {
  ali: 0.35,
  heerah: 0.2,
  kai: Math.PI - 0.5,
  zora: -Math.PI / 2,
};

const placeOf = (by: HeroId): Vector3 => {
  const { at } = creations.find(({ hero }) => hero === by) ?? {
    at: { x: 0, z: 0 },
  };
  const [x, z] = [at.x / 1000, at.z / 1000];
  return new Vector3(x, z < 0 ? groundAt(x, z) : 0, z);
};

const maker = ({ film }: Scene): HeroId => film.by ?? "kai";

export const grow: Direction = {
  lasts: 1.9,
  shoot(scene) {
    const by = maker(scene);
    const { foot, tall } = spans[by];
    const { since } = scene.film;
    const at = placeOf(by);
    // Up with the level being built, close enough to be inside its light.
    const level = foot + tall * Math.min(1, scene.level) - 0.14;
    const round = fronts[by] + 0.5 - since * 0.42;
    // (Light is faint too near the eye.)
    const far = by === "zora" ? 1.15 : 1.6;
    return {
      eye: at
        .clone()
        .add(
          new Vector3(
            Math.sin(round) * far,
            level - 0.18 + since * 0.1,
            Math.cos(round) * far,
          ),
        ),
      fov: 52 - since * 5,
      look: at.clone().setY(at.y + level - 0.02),
    };
  },
};

export const kept: Direction = {
  lasts: 5.4,
  shoot(scene) {
    const by = maker(scene);
    const { foot, tall } = spans[by];
    const { since } = scene.film;
    const at = placeOf(by);
    const back = smooth(1.8, 4.4, since);
    const round = fronts[by] + 0.6 - since * 0.22;
    const far = 1.2 + back * 1.35;
    const up = smooth(0, 2.6, since);
    return {
      eye: at
        .clone()
        .add(
          new Vector3(
            Math.sin(round) * far,
            foot + tall * (0.1 + 0.55 * up) + back * 0.15,
            Math.cos(round) * far,
          ),
        ),
      fov: 46,
      look: at
        .clone()
        .setY(at.y + foot + tall * (0.12 + 0.72 * up - 0.34 * back)),
    };
  },
};
