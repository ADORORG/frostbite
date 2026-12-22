import { Group, type PerspectiveCamera, Vector3 } from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import {
  arriveMoment,
  defuMoment,
  inMoment,
  launchMoment,
  spillMoment,
} from "../../rules/moments.ts";
import { allKeys } from "../../rules/lair.ts";
import { lairGate } from "../../rules/places.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import type { Particles } from "../fx/particles.ts";
import type { Hero } from "../hero.ts";
import type { Lamp } from "../lights.ts";
import { arriveBeats } from "../road/pose.ts";
import { direct } from "./acting.ts";
import { createBrood } from "./brood.ts";
import { metres } from "./build.ts";
import { momentSeconds } from "./cinema.ts";
import { balconyAt, rocketGoes } from "./climb-film.ts";
import { createDefu } from "./defu.ts";
import { createFight } from "./fight.ts";
import { createGiant } from "./giant.ts";
import { buildGrounds } from "./grounds.ts";
import { createGuards } from "./guards.ts";
import { buildHall } from "./hall.ts";
import { buildKeys, layKeys } from "./keys.ts";
import { ridden } from "./lift.ts";
import { buildLoaders } from "./loaders.ts";
import { buildRocket } from "./rocket.ts";
import { createShip, flyOver } from "./ship.ts";
import { buildSilo } from "./silo.ts";
import { buildTopFloor } from "./top-floor.ts";
import { buildTower } from "./tower.ts";
import { tower } from "./tower-draw.ts";

// The second quest in three dimensions: everything in this folder, made when it is first needed (as the eggs hatch, or at once for a run
// that starts there), shown a place at a time, and moved on with the run. On the savanna it is only the hatchlings at play and Defu's ship
// going over.
export interface LairDraw {
  readonly state: PlayState;
  readonly alpha: number;
  readonly time: number;
  readonly dt: number;
  readonly hero: Hero;
  readonly camera: PerspectiveCamera;
  readonly glows: Glows;
  readonly from: number;
  readonly lamps: Lamp[];
  readonly fire: Particles;
  readonly dust: Particles;
}
export interface LairView {
  readonly group: Group;
  // Whether the run is in the Lair, so the Depths need not be drawn.
  within(state: PlayState): boolean;
  // Begins to read what it will need (the hatchlings), while there is time.
  prepare(): void;
  // Where Defu's ship is as it goes over the savanna (null while it does not).
  overhead(): Vector3 | null;
  // Draws what there is of it now; returns the glows after its own and how hard the camera shakes.
  update(draw: LairDraw): { readonly glows: number; readonly shake: number };
}

const eyes = new Vector3();
const shipHangs = new Vector3(0, 15, -331);

export function createLairView(detail: number): LairView {
  const group = new Group();
  group.name = "lair";
  const brood = createBrood(detail);
  const ship = createShip();
  group.add(brood.group, ship.group);
  brood.hide();
  const build = () => {
    const defu = createDefu(detail);
    const made = {
      defu,
      fight: createFight(),
      giant: createGiant(detail),
      grounds: buildGrounds(detail),
      guards: createGuards(detail),
      hall: buildHall(),
      keys: buildKeys(),
      loaders: buildLoaders(),
      rocket: buildRocket(),
      silo: buildSilo(),
      top: buildTopFloor(),
      tower: buildTower(),
    };
    group.add(
      defu.group,
      made.fight.group,
      made.giant.group,
      made.grounds.group,
      made.guards.group,
      made.hall.group,
      ...made.keys,
      made.loaders.group,
      made.rocket.group,
      made.silo.group,
      made.top.group,
      made.tower.group,
    );
    return made;
  };
  let parts: ReturnType<typeof build> | null = null;
  let doorOpened = 0;
  let flying = false;

  const outside = (draw: LairDraw): { glows: number; shake: number } => {
    const { alpha, dt, dust, from, glows, hero, lamps, state, time } = draw;
    if (state.bornTick < 0) {
      brood.hide();
      ship.group.visible = false;
      return { glows: from, shake: 0 };
    }
    parts ??= build();
    for (const part of [
      parts.defu,
      parts.fight,
      parts.giant,
      parts.grounds,
      parts.guards,
      parts.hall,
      parts.loaders,
      parts.rocket,
      parts.silo,
      parts.top,
      parts.tower,
    ])
      part.group.visible = false;
    for (const key of parts.keys) key.visible = false;
    parts.guards.prepare();
    parts.tower.prepare(hero.choice().dragon);
    const since = (state.tick - state.bornTick) / ticksPerSecond;
    // They play until the dragon sets off after the ship.
    const near = Math.hypot(hero.at.x + 71, hero.at.z + 40) < 5.5 ? 1 : 0;
    brood.update(state, hero, time, dt, since < 14 ? 1 : near);
    const flown = flyOver(
      ship,
      state,
      alpha,
      time,
      glows,
      from,
      lamps,
      dust,
      hero.at,
    );
    flying = ship.group.visible;
    return flown;
  };

  return {
    group,
    overhead: () => (flying ? ship.group.position : null),
    prepare: () => {
      brood.prepare();
    },
    update(draw) {
      const { alpha, dt, dust, fire, from, glows, hero, lamps, state, time } =
        draw;
      const { lair } = state;
      if (state.phase !== "lair" || lair === null) return outside(draw);
      parts ??= build();
      const now = parts;
      now.guards.prepare();
      now.giant.prepare();
      brood.prepare();
      now.tower.prepare(hero.choice().dragon);
      const film = inMoment(state) || state.ended;
      const s = momentSeconds(state, alpha);
      const inTower = film && state.moment === defuMoment;
      const { stage } = lair;
      now.tower.group.visible = inTower;
      now.grounds.group.visible = stage === 0 && !inTower;
      now.hall.group.visible = stage === 1;
      now.loaders.group.visible = stage === 2;
      now.top.group.visible = stage === 3;
      now.silo.group.visible = stage > 0;
      now.rocket.group.visible = stage > 0;
      let glow = from;
      let shake = 0;
      ship.group.visible = false;
      if (inTower) glow = now.tower.update(s, time, dt, glows, glow, lamps);
      glow = layKeys(now.keys, lair, !inTower, time, glows, glow);
      if (stage === 0 && !inTower) {
        // The door slides open as the dragon comes up to it with the keys.
        const at = Math.hypot(hero.at.x, hero.at.z - metres(lairGate.z));
        const wide = lair.keys === allKeys && at < 5 ? 1 : 0;
        doorOpened += (wide * 0.35 - doorOpened) * (1 - Math.exp(-dt * 2.5));
        now.grounds.open(doorOpened);
        glow = now.grounds.update(state, lair, time, dt, glows, glow, lamps);
        // As the kart comes in they are still coming down out of the ship, which hangs over the Lair.
        const arriving = film && state.moment === arriveMoment;
        const down = arriving
          ? Math.max(0, 1 - (s - arriveBeats.ship - 0.4) / 2.4)
          : 0;
        now.guards.descend(11 * down * down);
        glow = now.guards.update(
          state,
          lair,
          alpha,
          time,
          dt,
          hero,
          glows,
          glow,
          fire,
          dust,
        );
        if (arriving)
          glow = ship.fly(
            shipHangs,
            0.15 * Math.sin(time * 0.4),
            0,
            0.05,
            time,
            glows,
            glow,
            lamps,
          );
      }
      if (stage === 1 || stage === 2) {
        glow =
          stage === 1
            ? now.hall.update(state, lair, time, dt, glows, glow, lamps)
            : now.loaders.update(
                state,
                lair,
                time,
                glows,
                glow,
                lamps,
                fire,
                dust,
              );
        now.guards.descend(0);
        glow = now.guards.update(
          state,
          lair,
          alpha,
          time,
          dt,
          hero,
          glows,
          glow,
          fire,
          dust,
        );
      }
      direct(now.defu, draw, lair, film, s);
      now.fight.group.visible = stage === 3 && !film;
      const spilling = state.moment === spillMoment && lair.spilled;
      const going =
        film && state.moment === launchMoment
          ? rocketGoes(s)
          : { high: 0, thrust: 0 };
      if (stage !== 0)
        glow = tower(now, draw, lair, stage, going, spilling ? s : -1, glow);
      shake += going.thrust * 0.05 * Math.exp(-going.high * 0.03);
      if (stage === 3 && !film) {
        const fought = now.fight.update(
          lair,
          state.world + alpha,
          time,
          now.defu.eyes(eyes),
          glows,
          glow,
          lamps,
          fire,
        );
        glow = fought.glows;
        shake += fought.shake;
      }
      if (spilling) {
        const end = now.giant.update(
          s,
          time,
          dt,
          balconyAt,
          glows,
          glow,
          lamps,
          fire,
        );
        glow = end.glows;
        shake += end.shake;
      } else now.giant.hide();
      if (inTower || ridden(state, alpha) !== null) brood.hide();
      else brood.update(state, hero, time, dt, 0);
      return { glows: glow, shake };
    },
    within: (state) => state.phase === "lair",
  };
}
