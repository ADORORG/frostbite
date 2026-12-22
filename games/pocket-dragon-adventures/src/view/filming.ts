import { type PerspectiveCamera, Vector3 } from "three";

import { exitRubble } from "../rules/level.ts";
import type { PlayState } from "../rules/types.ts";
import { createCameraRig, gates } from "./camera.ts";
import { aimCutscene } from "./cutscene.ts";
import { readThroughEyes } from "./eyes.ts";
import type { Page } from "./fx/page.ts";
import type { Hero } from "./hero.ts";
import { shotFor } from "./shots.ts";

// The camera on each frame: the rig that follows the dragon, then whatever takes over from it (the dragon's own eyes as it reads, the
// Depths' moments, the escape's opening), shaken by everything that shakes.
export interface Filming {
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
  ): boolean;
}

export function createFilming(page: Page): Filming {
  const rig = createCameraRig();
  const centre = new Vector3();
  return {
    film(camera, state, alpha, running, hero, pad, dt, time, shake) {
      const shot = shotFor(state, running, hero.still() > 2.2);
      const focus =
        shot === "hatch"
          ? centre.copy(pad).setY(0).lerp(hero.at, 0.4)
          : hero.at;
      // The camera stays west of the collapse's front in the escape, and of the rubble sealing the way back once out.
      const fence =
        state.phase === "escape"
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
      if (
        running &&
        readThroughEyes(camera, page, state, alpha, hero.at, hero.yaw(), time)
      )
        return true;
      if (aimCutscene(camera, state, alpha, hero.at)) {
        // A scene is shaken like everything else.
        camera.position.x += Math.sin(time * 61) * shake * 0.6;
        camera.position.y += Math.sin(time * 47) * shake;
        camera.rotateZ(Math.sin(time * 39) * shake * 0.4);
      }
      return false;
    },
    forward: () => rig.forward(),
  };
}
