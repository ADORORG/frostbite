import { Vector3 } from "three";

import { doorAt } from "../world/street.ts";
import { ringCentres } from "./arena/layout.ts";
import type { Act } from "./body/animate.ts";
import type { Shot } from "./camera.ts";
import { chase, standsAt, tallOf } from "./chase.ts";
import { danceAt } from "./dances.ts";
import { climbing } from "./climbing.ts";
import { ridingTheBowl } from "./bowl-ride.ts";
import { atTheGate } from "./gate-shots.ts";
import { idleAt } from "./idles.ts";
import { walkingOut } from "./walkout.ts";
import { training } from "./training.ts";
import { resetTour, tourOf } from "./tour.ts";
import type { Gym } from "./scenes/gym.ts";
import { placeLocals, riderKey, type Local, type Solo } from "./locals.ts";
import { openingShot } from "./opening.ts";
import type { Stroll } from "./scene3.ts";
import type { Credits } from "./scenes/credits.ts";
import type { Gate } from "./scenes/gate.ts";
import type { Home } from "./scenes/home.ts";
import type { Stores } from "./scenes/stores.ts";
import type { Town } from "./scenes/town.ts";
import { liftBottom, liftTop, liftZ } from "./scenes/penthouse.ts";

// The scenes away from the matches, and where each puts the player's wrestler, the locals and the camera: the opening's flight; turning
// in the ring on the select screen; the Fate Gate; walking the town (the camera close behind: `chase.ts`) or a room; or dancing a lesson.

export interface Sets {
  readonly credits: Credits;
  readonly gate: Gate;
  // Where the scene's wrestler has their right hand now (null if they are not there yet).
  readonly hand: () => Vector3 | null;
  readonly home: Home;
  readonly stores: Stores;
  readonly studio: { update(time: number): void };
  readonly town: Town;
  readonly under: { update(time: number, ride?: number): void };
  readonly gym: Gym;
}

export type { Local, Solo } from "./locals.ts";
export { localsOf } from "./locals.ts";

// Puts the scene's wrestler somewhere with an act (and a spin that is not kept), turning to `yaw` if given.
export type Place = (
  act: Act,
  x: number,
  z: number,
  turn?: number,
  yaw?: number,
) => void;

// Arriving in town: the camera drops from high over the whole island to the player's start pad, ending where the follow shot begins.
const arrival = 4.2;
function arrivalShot(end: Shot, since: number): Shot {
  if (end.kind !== "fly") return end;
  const k = 1 - (1 - Math.max(0, since) / arrival) ** 3;
  return {
    from: new Vector3(end.from.x * 0.4, 78, end.from.z * 0.4 + 70).lerp(
      end.from,
      k,
    ),
    kind: "fly",
    look: new Vector3(0, 0, 0).lerp(end.look, Math.min(1, k * 1.3)),
  };
}

// The walker in place, and the camera following them from overhead: higher on the street, closer indoors.
function strolling(
  walker: Stroll,
  place: Place,
  indoors: boolean,
  time: number,
  who: number,
  tall = 1.75,
): Shot {
  const ground = indoors ? 0 : standsAt(walker, tall);
  const dance =
    walker.dance === undefined
      ? null
      : danceAt(walker.dance.id, time - walker.dance.started);
  const act: Act =
    dance !== null
      ? dance.act
      : walker.sitting === true
        ? { pose: "meditate", snap: 0.5 }
        : walker.board === true
          ? // On the hoverboard: a rider's crouch, legs still (gait -1), carried a hand's width up.
            { gait: -1, lift: 0.24, pose: "ride", snap: 0.6 }
          : walker.moving
            ? { gait: 1, pose: "stand" }
            : (idleAt(who, walker.alone ?? 0) ?? { pose: "stand" });
  place(
    { ...act, ground },
    walker.x + (dance?.shift ?? 0),
    walker.z,
    dance?.turn ?? 0,
    walker.yaw,
  );
  const lead = walker.moving ? 0.6 : 0.2;
  const sitting = walker.sitting === true;
  if (!indoors && !sitting) return chase(walker, tall);
  return {
    at: new Vector3(walker.x, ground, walker.z),
    back: sitting ? 3.4 : 4.8,
    from: new Vector3(-Math.cos(walker.look), 0, -Math.sin(walker.look)),
    kind: "follow",
    lead: new Vector3(
      Math.sin(walker.yaw) * lead,
      0,
      Math.cos(walker.yaw) * lead * 0.6,
    ),
    up: sitting ? 2.4 : 4.4,
  };
}

export function soloShot(
  now: Solo,
  sets: Sets,
  place: Place,
  local: Local,
  time: number,
): Shot {
  const [ringX, ringZ] = ringCentres[0] ?? [0, 0];
  const breathe = (speed: number): number => (Math.sin(time * speed) + 1) / 2;
  placeLocals(now, local, time);
  switch (now.kind) {
    case "opening":
      return openingShot(
        time - now.started,
        time,
        sets.credits,
        sets.gate,
        local,
      );
    case "select":
      place(
        { carry: true, mix: breathe(0.8) * 0.5, next: "flex", pose: "stance" },
        ringX,
        ringZ,
        Math.sin(time * 0.5) * 0.5,
      );
      return { at: new Vector3(ringX, 0, ringZ), kind: "close", turn: 0 };
    case "gate":
      sets.credits.rest();
      return atTheGate(now, sets, place, time);
    case "town": {
      sets.town.set(now.home);
      sets.town.lift(0);
      sets.town.light(now.lit ?? []);
      sets.town.fight(now.fight ?? null);
      sets.town.update(time);
      const walker = now.walker ?? {
        look: -Math.PI / 2,
        moving: false,
        x: doorAt(0)[0],
        yaw: 0,
        z: doorAt(0)[1],
      };
      sets.town.mountain.climb(-1, 0, 0);
      const shot = strolling(
        walker,
        place,
        false,
        time,
        now.fighter,
        tallOf(now.fighter),
      );
      const since = time - (now.arrived ?? -99);
      if (since < arrival) {
        resetTour();
        return arrivalShot(shot, since);
      }
      return tourOf(walker.x, walker.z, time) ?? shot;
    }
    case "store":
      sets.stores.set(now.store);
      sets.stores.update(time);
      if (now.walker !== undefined)
        return strolling(now.walker, place, true, time, now.fighter);
      place(
        { mix: breathe(0.6), next: "point", pose: "stand" },
        -1.2,
        1.6,
        0.3,
      );
      return { at: new Vector3(0, 1.6, -1), back: 8.4, kind: "wide", up: 0.9 };
    case "home":
      sets.home.set(now.tier);
      if (now.walker !== undefined)
        return strolling(now.walker, place, true, time, now.fighter);
      place(
        { mix: breathe(0.7), next: "flex", pose: "stand" },
        -1.8,
        -0.4,
        0.4,
      );
      return {
        at: new Vector3(-0.6, 1.5, -1.5),
        back: 6.8,
        kind: "wide",
        up: 0.5,
      };
    case "under":
      sets.under.update(time, now.ride);
      if (now.ride !== undefined) {
        // On the train: standing by a pole in the carriage, swaying with it, the camera along the aisle.
        place(
          {
            mix: 0.3 + Math.sin(time * 2.2) * 0.2,
            next: "flex",
            pose: "stand",
          },
          0.6,
          0.3,
          0,
          -Math.PI / 2,
        );
        return {
          fov: 50,
          from: new Vector3(-3.2, 1.75, 0.9),
          kind: "fly",
          look: new Vector3(0.6, 1.3, -0.2),
          rate: 4,
        };
      }
      if (now.walker !== undefined) {
        // The station is wider than a room: the camera stands further back and higher, to see the train.
        const shot = strolling(now.walker, place, true, time, now.fighter);
        return shot.kind === "follow"
          ? { ...shot, back: shot.back * 1.7, up: shot.up * 1.5 }
          : shot;
      }
      place({ pose: "stand" }, 0, 3.8, 0, Math.PI);
      return { at: new Vector3(0, 1.4, 0), back: 7, kind: "wide", up: 1 };
    case "climb":
      return climbing(now, sets.town, place, time);
    case "walkout":
      return walkingOut(now, place, time);
    case "gym":
      return training(now, sets.gym, place, time);
    case "lift": {
      // In the glass elevator up the spire: the player in the cab looking out, the town opening out below as it climbs.
      sets.town.update(time);
      sets.town.lift(now.rise);
      const rise = Math.max(0, Math.min(1, now.rise));
      const y = liftBottom + (liftTop - liftBottom) * rise;
      place(
        { lift: y, mix: 0.4, next: "point", pose: "stand" },
        0,
        liftZ,
        0,
        0,
      );
      return {
        fov: 52,
        from: new Vector3(5.4, y + 2.2 + rise * 2, liftZ + 7.6),
        kind: "fly",
        look: new Vector3(0, y + 1.1, liftZ),
        rate: 4,
      };
    }
    case "bowl":
      sets.town.update(time);
      return ridingTheBowl(now, place, local, riderKey(now.rider), time);
    case "studio": {
      // In the Dance Studio, on its light-up square, the teacher dancing the same steps alongside; in a battle, the player faces the
      // dancer across the square and answers when the call is done, bouncing on the beat while it is danced.
      sets.studio.update(time);
      const step = danceAt(now.dance, time - now.started);
      if (now.rival !== undefined) {
        const bounce = Math.abs(Math.sin(time * Math.PI * 2)) * 0.06;
        place(
          now.calling === true
            ? { face: "focus", lift: bounce, pose: "stand" }
            : step.act,
          -1.4,
          -0.4,
          now.calling === true ? 0 : step.turn,
          Math.PI / 2,
        );
        return {
          at: new Vector3(0, 1.2, -0.4),
          back: 6.2 + Math.sin(time * 0.3) * 0.4,
          kind: "wide",
          up: 1,
        };
      }
      place(step.act, step.shift - 0.9, -0.4, step.turn, 0);
      return {
        at: new Vector3(0.2, 1.3, -0.4),
        back: 6.8 + Math.sin(time * 0.3) * 0.6,
        kind: "wide",
        up: 1.2,
      };
    }
  }
}
