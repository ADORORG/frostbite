import { Group, type MeshStandardMaterial, Vector3 } from "three";

import type { PlayState } from "../rules/types.ts";
import { breatheFrom, breatheTo } from "./beast/antics.ts";
import { breathe } from "./framing.ts";
import { createButterfly } from "./fx/butterfly.ts";
import { createGlows } from "./fx/glow.ts";
import { buildGround } from "./fx/ground.ts";
import { drawGuide } from "./fx/guide.ts";
import type { Particles } from "./fx/particles.ts";
import type { Hero } from "./hero.ts";
import { buildSecrets } from "./world/secrets.ts";

// The parts of the Depths that answer the dragon beyond the quest itself: the cracked walls and clue scrolls, the escape's guide on the
// ground, the puddles and pebbles underfoot, its idles' butterfly and fire, and the jolt of a hit.
export interface Extras {
  readonly group: Group;
  // Moves them all on; returns how hard the camera should shake.
  update(
    state: PlayState,
    previous: PlayState,
    time: number,
    dt: number,
    hero: Hero,
    fire: Particles,
    dust: Particles,
  ): number;
}

export function createExtras(stone: MeshStandardMaterial): Extras {
  const group = new Group();
  group.name = "extras";
  const secrets = buildSecrets(stone);
  const ground = buildGround(stone);
  const butterfly = createButterfly();
  const glows = createGlows(64);
  group.add(secrets.group, ground.group, butterfly.group, glows.mesh);
  const into = new Vector3();
  let hurtShake = 0;
  let lastHurt = -1;
  return {
    group,
    update(state, previous, time, dt, hero, fire, dust) {
      // A hit jolts the camera.
      if (state.lastHurt !== lastHurt && state.lastHurt >= 0) hurtShake = 0.05;
      lastHurt = state.lastHurt;
      hurtShake *= Math.exp(-8 * dt);
      const shake = secrets.update(state, time, dt, fire, dust) + hurtShake;
      ground.update(state, previous, time, dt, dust);
      glows.clearFrom(drawGuide(state, time, glows));
      glows.commit(time);
      const antic = hero.idle()?.antic ?? null;
      butterfly.update(
        antic?.name === "butterfly" ? antic.t : null,
        hero.at,
        hero.yaw(),
        time,
      );
      if (
        antic?.name === "breathe" &&
        antic.t > breatheFrom &&
        antic.t < breatheTo
      )
        breathe(hero, fire, time, into, dust);
      return shake;
    },
  };
}
