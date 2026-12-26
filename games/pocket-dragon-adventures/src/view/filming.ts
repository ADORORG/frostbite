import { type Group, PerspectiveCamera, Vector3 } from "three";

import { exitRubble } from "../rules/level.ts";
import type { PlayState } from "../rules/types.ts";
import { createCameraRig, gates } from "./camera.ts";
import { aimCutscene } from "./cutscene.ts";
import type { Scene } from "../encore.ts";
import { eye, filmLair, look } from "./lair/cinema.ts";
import { filmFlight } from "./flight/leaving.ts";
import { createAloft } from "./lair/aloft.ts";
import { spotHero } from "../spot.ts";
import { readThroughEyes } from "./eyes.ts";
import type { Page } from "./fx/page.ts";
import type { Hero } from "./hero.ts";
import { createLens } from "./lens.ts";
import { filmDrink } from "./drink-shot.ts";
import { filmOmen } from "./loft/omen.ts";
import { filmPiper } from "./piper-shot.ts";
import { shotFor } from "./shots.ts";
import { createSurgeShot } from "./surge-shot.ts";

// The camera on each frame: the rig that follows the dragon, then whatever takes over from it (the dragon's own eyes as it reads, the
// Depths' moments, the escape's opening), shaken by everything that shakes.
export interface Filming {
  // What is on the lens itself.
  readonly group: Group;
  forward(): { readonly x: number; readonly z: number };
  // Places the camera; returns whether it looks through the dragon's own eyes.
  film(
    camera: PerspectiveCamera,
    state: PlayState,
    alpha: number,
    running: boolean,
    hero: Hero,
    pad: Vector3,
    dt: number,
    time: number,
    shake: number,
    // Something overhead to look up at as it goes by (null for nothing).
    glance: Vector3 | null,
    // In the sky garden or the Lair; and seconds since the run ended there.
    away?: boolean,
    after?: number,
    // After the end, what the ancient dragon is about.
    scene?: Scene | null,
  ): boolean;
}

export function createFilming(page: Page): Filming {
  const rig = createCameraRig();
  const lens = createLens();
  const aloft = createAloft();
  const surge = createSurgeShot();
  const centre = new Vector3();
  const seen = new Vector3();
  const turn = new PerspectiveCamera();
  let up = 0;
  let onRoad = false;
  let visions = 0;
  return {
    group: lens.group,
    film(
      camera,
      state,
      alpha,
      running,
      hero,
      pad,
      dt,
      time,
      shake,
      glance,
      away = false,
      after = 0,
      scene = null,
    ) {
      onRoad = state.phase === "chase";
      // Dragon vision has turned the dragon to the way out: the camera goes round with it.
      if (state.phase === "escape" && state.visions > visions) rig.hurry();
      visions = state.visions;
      const shot = shotFor(state, running, hero.still() > 2.2);
      const focus =
        shot === "hatch"
          ? centre.copy(pad).setY(0).lerp(hero.at, 0.4)
          : hero.at;
      // The camera stays west of the collapse's front in the escape, and of the rubble sealing the way back once out.
      const fence = away
        ? Number.POSITIVE_INFINITY
        : state.phase === "escape"
          ? state.front / 1000 - 0.6
          : state.phase === "explore"
            ? Number.POSITIVE_INFINITY
            : // Out from under it, the camera follows through the way out before the way is shut behind it.
              Math.max(exitRubble.x0 / 1000 - 0.4, hero.at.x + 3.4);
      rig.update(
        camera,
        shot,
        focus,
        hero.yaw(),
        dt,
        time,
        shake,
        fence,
        hero.speed(),
        // Nor does the heap that shuts the way out stand in its way till it is through.
        gates(state).filter(
          (gate) =>
            gate !== exitRubble || hero.at.x < exitRubble.x0 / 1000 - 3.8,
        ),
      );
      lens.film(camera, hero, dt);
      // It looks up after what goes over, and back to the dragon.
      up += ((glance === null ? 0 : 1) - up) * (1 - Math.exp(-2.2 * dt));
      if (glance !== null) seen.copy(glance);
      if (up > 0.01) {
        turn.position.copy(camera.position);
        turn.lookAt(seen);
        camera.quaternion.slerp(turn.quaternion, 0.8 * up);
      }
      if (
        running &&
        readThroughEyes(camera, page, state, alpha, hero.at, hero.yaw(), time)
      )
        return true;
      if (surge.film(camera, state, alpha, hero.at, hero.yaw(), gates(state))) {
        spotHero(camera, hero.at);
        camera.position.x += Math.sin(time * 61) * shake;
        camera.position.y += Math.sin(time * 47) * shake;
        camera.rotateZ(Math.sin(time * 39) * shake * 0.5);
        return false;
      }
      if (
        filmOmen(camera, state, alpha, hero.at, hero.yaw(), gates(state)) ||
        filmPiper(camera, state, alpha, hero, gates(state)) ||
        filmDrink(camera, state, alpha, hero, gates(state))
      ) {
        spotHero(camera, hero.at);
        return false;
      }
      if (scene !== null && filmFlight(camera, scene, alpha, hero.at)) {
        spotHero(camera, hero.at);
        camera.position.x += Math.sin(time * 61) * shake * 0.6;
        camera.position.y += Math.sin(time * 47) * shake;
        return false;
      }
      if (aloft.aim(camera, scene, hero.at, dt)) {
        spotHero(camera, hero.at);
        camera.position.x += Math.sin(time * 61) * shake * 0.6;
        camera.position.y += Math.sin(time * 47) * shake;
        return false;
      }
      if (filmLair(state, alpha, hero.at, after)) {
        camera.position.copy(eye);
        camera.lookAt(look);
        spotHero(camera, hero.at);
        camera.position.x += Math.sin(time * 61) * shake * 0.6;
        camera.position.y += Math.sin(time * 47) * shake;
        return false;
      }
      if (away) spotHero(camera, hero.at);
      else if (aimCutscene(camera, state, alpha, hero.at)) {
        // A scene is shaken like everything else.
        camera.position.x += Math.sin(time * 61) * shake * 0.6;
        camera.position.y += Math.sin(time * 47) * shake;
        camera.rotateZ(Math.sin(time * 39) * shake * 0.4);
      }
      return false;
    },
    // (On the road there is another camera (`road/film.ts`), which looks down it.)
    forward: () =>
      onRoad ? { x: 0, z: -1 } : (aloft.forward() ?? rig.forward()),
  };
}
