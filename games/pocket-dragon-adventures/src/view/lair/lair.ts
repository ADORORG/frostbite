import { Group, type PerspectiveCamera, Vector3 } from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import {
  arriveMoment,
  defuMoment,
  inMoment,
  launchMoment,
  lostMoment,
  spillMoment,
} from "../../rules/moments.ts";
import { allKeys } from "../../rules/lair.ts";
import { flightBeats, flightSeconds, inFlight } from "../flight/path.ts";
import { lostSet } from "../lost/beats.ts";
import { lairGate } from "../../rules/places.ts";
import { aloft, inEncore, type Scene } from "../../encore.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import type { Particles } from "../fx/particles.ts";
import type { Hero } from "../hero.ts";
import type { Lamp } from "../lights.ts";
import { mantraOf } from "../../script/mantra.ts";
import { arriveBeats } from "../road/pose.ts";
import { direct } from "./acting.ts";
import { createBrood } from "./brood.ts";
import { metres } from "./build.ts";
import { momentSeconds } from "./cinema.ts";
import { rocketGoes } from "./climb-film.ts";
import { finish } from "./ending.ts";
import { lowerFloor } from "./floors.ts";
import { layKeys } from "./keys.ts";
import { ridden } from "./lift.ts";
import { createShip, flyOver } from "./ship.ts";
import { tower } from "./tower-draw.ts";
import { buildParts, type LairParts } from "./parts.ts";
import { warmWorks } from "../world/works.ts";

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
  // What the ancient dragon is about, once the run is won and over.
  readonly scene: Scene | null;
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
  let parts: LairParts | null = null;
  let doorOpened = 0;
  let flying = false;

  const outside = (draw: LairDraw): { glows: number; shake: number } => {
    const { alpha, dt, dust, from, glows, hero, lamps, state, time } = draw;
    if (state.bornTick >= 0) parts ??= buildParts(group, detail);
    parts?.lost.hide(parts.rocket);
    for (const part of group.children) part.visible = false;
    if (parts === null || state.bornTick < 0) return { glows: from, shake: 0 };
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
      warmWorks();
      brood.prepare();
    },
    update(draw) {
      const { alpha, dt, dust, fire, from, glows, hero, lamps, state, time } =
        draw;
      const { lair } = state;
      if (state.phase !== "lair" || lair === null) return outside(draw);
      parts ??= buildParts(group, detail);
      const now = parts;
      now.guards.prepare();
      if (lair.stage > 1) {
        now.giant.prepare();
        now.rescue.prepare();
        now.surprises.prepare();
      }
      if (lair.stage === 3) now.lost.prepare();
      brood.prepare();
      now.tower.prepare(hero.choice().dragon);
      const film = inMoment(state) || state.ended;
      const s = momentSeconds(state, alpha);
      // The last rocket gone: the rest of it happens a long way from here.
      if (film && state.moment === lostMoment && lostSet(s) !== null) {
        for (const part of group.children) part.visible = false;
        return now.lost.update(draw, s, now.rocket);
      }
      now.lost.hide(now.rocket);
      // Nor is the hall there any more, once the ancient dragon has flown out of it.
      const { scene } = draw;
      if (inFlight(scene) && flightSeconds(scene) >= flightBeats.out) {
        for (const part of group.children) part.visible = false;
        now.giant.group.visible = true;
        const flown = finish(now, draw, Infinity, from);
        brood.update(state, hero, time, dt, 0, true);
        return flown;
      }
      const inTower = film && state.moment === defuMoment;
      const { stage } = lair;
      now.tower.group.visible = inTower;
      now.grounds.group.visible = stage === 0 && !inTower;
      now.hall.group.visible = stage === 1;
      now.loaders.group.visible = stage === 2;
      now.stones.group.visible = stage === 2 && lair.stones !== null;
      now.top.group.visible = stage === 3;
      now.silo.group.visible = stage > 0;
      now.rocket.group.visible = stage > 0;
      let glow = from;
      let shake = 0;
      const guarded = (first: number): number =>
        now.guards.update(
          state,
          lair,
          alpha,
          time,
          dt,
          hero,
          glows,
          first,
          fire,
          dust,
        );
      ship.group.visible = false;
      if (inTower) glow = now.tower.update(s, time, dt, glows, glow, lamps);
      glow = layKeys(now.keys, lair, !inTower, time, glows, glow);
      if (stage === 0 && !inTower) {
        // The door slides open as the dragon comes up to it with the keys.
        const at = Math.hypot(hero.at.x, hero.at.z - metres(lairGate.z));
        const wide = lair.keys === allKeys && at < 5 ? 1 : 0;
        doorOpened += (wide * 0.35 - doorOpened) * (1 - Math.exp(-dt * 2.5));
        now.grounds.open(doorOpened);
        glow = now.grounds.update(
          state,
          lair,
          time,
          dt,
          glows,
          glow,
          lamps,
          dust,
          fire,
        );
        // As the kart comes in they are still coming down out of the ship, which hangs over the Lair.
        const arriving = film && state.moment === arriveMoment;
        const down = arriving
          ? Math.max(0, 1 - (s - arriveBeats.ship - 0.4) / 2.4)
          : 0;
        now.guards.descend(11 * down * down);
        glow = guarded(glow);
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
        const alive = lowerFloor(now, draw, lair, glow);
        glow = alive.glows;
        shake += alive.shake;
        now.guards.descend(0);
        glow = guarded(glow);
      }
      // On the floors below her she is only ever seen on her screens.
      const screened = stage === 1 || stage === 2;
      now.screens.group.visible = screened;
      if (screened)
        now.screens.update(now.defu, stage, mantraOf(state), time, dt, lamps);
      else {
        if (now.defu.group.parent !== group) group.add(now.defu.group);
        direct(now.defu, draw, lair, film, s);
      }
      const encore = inEncore(state);
      now.fight.group.visible = stage === 3 && !film && !encore;
      const spilling = state.moment === spillMoment && lair.spilled && !encore;
      const going =
        film && (state.moment === launchMoment || state.moment === lostMoment)
          ? rocketGoes(s)
          : { high: 0, thrust: 0 };
      if (stage !== 0)
        glow = tower(
          now,
          draw,
          lair,
          stage,
          going,
          encore ? 99 : spilling ? s : -1,
          glow,
        );
      shake += going.thrust * 0.05 * Math.exp(-going.high * 0.03);
      if (stage === 3 && !film && !encore) {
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
      const end = finish(
        now,
        draw,
        spilling ? s : encore ? Infinity : -1,
        glow,
      );
      glow = end.glows;
      shake += end.shake;
      if (inTower || ridden(state, alpha) !== null) brood.hide();
      else {
        const flying = scene !== null && aloft(scene.mood);
        brood.update(state, hero, time, dt, 0, flying, alpha);
      }
      return { glows: glow, shake };
    },
    within: (state) => state.phase === "lair",
  };
}
