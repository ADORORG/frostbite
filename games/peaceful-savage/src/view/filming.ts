import type { PerspectiveCamera } from "three";

import { type HeroId, heroIds } from "../rules/constants.ts";
import { creationOf } from "../rules/create.ts";
import { stepsOf } from "../rules/moment.ts";
import type { PlayState } from "../rules/types.ts";
import { jacketOf } from "./apart.ts";
import type { Parts } from "./assemble.ts";
import type { FamilyFrame } from "./family.ts";
import { createExtras, type Extras } from "./films/extras.ts";
import {
  type Direction,
  type Filmed,
  films,
  type Scene,
} from "./films/films.ts";
import { farewell } from "./farewell.ts";
import type { Told } from "./world-frame.ts";
import { risingLasts } from "./world/snake/rising.ts";

// A film being shot (`films/`): who is in it and what the world shows for it, told to the family and the world before they are drawn, and
// then the camera, which is the film's own. What a film changed for good (the great snake up, the ancestors come home) is kept after it.
export interface Shooting {
  // What the family is told.
  readonly cast: Pick<FamilyFrame, "cast" | "posed">;
  readonly direction: Direction;
  readonly scene: Scene;
  // What the world is told, once the family is where the film has them.
  told(): Told;
}

export interface Filming {
  readonly extras: Extras;
  // How far into the farewell it already is when it begins: the film of the ancestors has shown the start of it.
  begun(): number;
  frame(film: Filmed | null, state: PlayState, time: number): Shooting | null;
  // What the world goes on being told when no film plays.
  kept(state: PlayState, since: number | null): Told | null;
}

// How far into the farewell the film leaves them: turned to the tree, about to turn round to the screen.
export const homeAlready = farewell.turn[0];

export function createFilming({ family, world }: Parts): Filming {
  const extras = createExtras((hero: HeroId) =>
    jacketOf(family.characters, hero),
  );
  let risen = false;
  let home = false;
  return {
    begun: () => (home ? homeAlready : 0),
    extras,
    frame(film, state, time) {
      if (film === null) return null;
      const direction = films[film.id];
      const moment = state.moment;
      const making = moment !== null && creationOf(moment.kind) !== undefined;
      const scene: Scene = {
        characters: family.characters,
        film,
        lead: family.lead(),
        level: making
          ? moment.step / Math.max(1, stepsOf(moment).length)
          : film.id === "grow"
            ? 1
            : 0,
        party: state.party,
        snake: world.snake,
        time,
      };
      if (film.id === "snake") risen = true;
      if (film.id === "ancestors") home = true;
      return {
        cast: {
          cast:
            direction.cast === undefined
              ? null
              : (hero) => direction.cast?.(hero, scene) ?? null,
          posed: () => {
            direction.after?.(scene);
          },
        },
        direction,
        scene,
        told: () => direction.world?.(scene) ?? {},
      };
    },
    kept(state, since) {
      if (state.moment?.kind !== "finale") risen = false;
      if (state.cause === null) home = false;
      if (risen) return { rising: risingLasts };
      // They have come already: they do not come again as the farewell begins.
      if (home && since !== null)
        return { home: Math.max(since, farewell.appear[1] + 0.2) };
      return null;
    },
  };
}

export function shootFilm(
  { direction, scene }: Shooting,
  camera: PerspectiveCamera,
): void {
  const { eye, fov, look } = direction.shoot(scene);
  camera.position.copy(eye);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.lookAt(look);
}

// Nobody stands thinned out in a film, whatever the last picture of the run did.
export const whole = (tones: Parts["tones"]): void => {
  for (const hero of heroIds) {
    const { fade } = tones[hero];
    if (fade !== undefined) fade.value = 1;
  }
};
