import { Group, Vector3 } from "three";

import type { PlayState } from "../rules/types.ts";
import { createTunnel } from "./fx/tunnel.ts";
import { createArrows } from "./fx/arrows.ts";
import { createBeacons } from "./beacons.ts";
import { scorchFrom, scorchTo } from "./beast/lens.ts";
import { breathe } from "./framing.ts";
import { createButterfly } from "./fx/butterfly.ts";
import { createGlows } from "./fx/glow.ts";
import { buildGround } from "./fx/ground.ts";
import { drawDangers, drawGuide } from "./fx/guide.ts";
import { createBananaBunch } from "./fx/bananas.ts";
import { createCharge } from "./fx/charge.ts";
import { createFluteMaking } from "./fx/flute.ts";
import { createDrinker } from "./fx/drinker.ts";
import { createPiper } from "./fx/piper.ts";
import { createLock } from "./fx/lock.ts";
import { createSurge } from "./fx/surge.ts";
import { createHelper } from "./fx/helper.ts";
import { createRocks } from "./fx/rocks.ts";
import type { Particles } from "./fx/particles.ts";
import type { Hero } from "./hero.ts";
import type { Lamp } from "./lights.ts";
import type { Depths } from "./world/depths.ts";
import { dressDepths, loadProps } from "./world/dress.ts";
import { buildRelics } from "./world/relics.ts";
import { buildSatchel } from "./world/satchel.ts";
import { buildSecrets } from "./world/secrets.ts";
import { buildShards } from "./world/shards.ts";
import { treasureClock } from "./treasures/looks.ts";

// The parts of the Depths that answer the dragon beyond the quest itself: the cracked walls and clue scrolls, the escape's guide on the
// ground and the dangers that glow in dragon vision, the puddles, pebbles and loose rocks underfoot, its idles' butterfly and fire, the
// power going through it as a skill grows, and the jolt of a hit; the glow on whatever can be used or broken; the thirteen relics and the dragon the flute calls; the shrine's seal, the banana bunch and the satchel of $DUN; and
// the charged blast gathering.
export interface Extras {
  readonly group: Group;
  // The light of a skill growing.
  readonly lamp: Lamp;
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

export function createExtras(depths: Depths, detail: number): Extras {
  const stone = depths.kit.darkStone;
  // The Blender-made furniture comes in once it has loaded.
  void loadProps().then((models) => dressDepths(depths, models));
  const group = new Group();
  group.name = "extras";
  const secrets = buildSecrets(stone);
  const ground = buildGround(stone);
  const butterfly = createButterfly();
  const glows = createGlows(240);
  const beacons = createBeacons();
  const arrows = createArrows();
  const tunnel = createTunnel();
  const rocks = createRocks(stone);
  const relics = buildRelics();
  const helper = createHelper(detail);
  const making = createFluteMaking();
  const piper = createPiper();
  const drinker = createDrinker();
  const bunch = createBananaBunch();
  const satchel = buildSatchel();
  const shards = buildShards();
  const charge = createCharge();
  const lock = createLock();
  const surge = createSurge(stone);
  const mouth = new Vector3();
  const towards = new Vector3();
  group.add(
    secrets.group,
    ground.group,
    butterfly.group,
    glows.mesh,
    arrows.mesh,
    rocks.mesh,
    relics.group,
    helper.group,
    tunnel.group,
    making.group,
    piper.group,
    drinker.group,
    bunch.group,
    satchel.group,
    shards.group,
    charge.group,
    lock.group,
    surge.group,
  );
  const into = new Vector3();
  let hurtShake = 0;
  let lastHurt = -1;
  return {
    group,
    get lamp() {
      return piper.lamp.power > 0
        ? piper.lamp
        : drinker.lamp.power > 0
          ? drinker.lamp
          : surge.lamp;
    },
    update(state, previous, time, dt, hero, fire, dust) {
      // A hit jolts the camera.
      if (state.lastHurt !== lastHurt && state.lastHurt >= 0) hurtShake = 0.05;
      lastHurt = state.lastHurt;
      hurtShake *= Math.exp(-8 * dt);
      hero.mouth(mouth, towards);
      const shake =
        secrets.update(state, time, dt, fire, dust) +
        hurtShake +
        surge.update(state, time, dt, hero, fire, dust) +
        charge.update(state, mouth, time, dt, fire, dust);
      lock.update(state, mouth, time, dt, fire);
      depths.gates.seal.update(state, time, dt, fire, dust);
      bunch.update(state, time, dt, hero, fire, dust);
      satchel.update(state, time, dt, hero.at, fire);
      treasureClock.value = time;
      ground.update(state, previous, time, dt, dust);
      arrows.update(state, time);
      tunnel.update(state, time, dt);
      const guided = drawGuide(state, time, glows);
      const warned = guided + drawDangers(state, time, glows, guided);
      const told =
        warned + shards.update(state, time, hero.at, fire, glows, warned);
      glows.clearFrom(
        told + beacons.update(state, hero.at, time, dt, glows, told),
      );
      rocks.update(hero.at, hero.yaw(), hero.speed(), dt);
      relics.update(state, time, hero.at);
      helper.update(state, time, dt, hero, fire);
      making.update(state, 1, hero.at);
      piper.update(state, 1, time, dt, hero, fire);
      drinker.update(state, 1, time, dt, hero, fire);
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
        antic.t > scorchFrom &&
        antic.t < scorchTo
      )
        breathe(hero, fire, time, into, dust);
      return shake;
    },
  };
}
