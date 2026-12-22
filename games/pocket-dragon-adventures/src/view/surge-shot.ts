import { type PerspectiveCamera, Vector3 } from "three";

import type { Box } from "../rules/geometry.ts";
import type { PlayState } from "../rules/types.ts";
import { surgeBeats, surgeLift } from "./beast/surge.ts";
import { ease } from "./beast/stance.ts";
import { propBetween, pulledIn } from "./camera.ts";
import { surgeHeld } from "./fx/surge.ts";

// How a skill's growing is filmed: before the dragon, coming in low as it gathers itself; thrown back and down as it goes up, looking up at
// it and swinging round; there on the floor as it lands; and in close on its face. All from whichever side of it has the room.
const anchor = new Vector3();
const want = new Vector3();
const look = new Vector3();
// Round from the way it faces (radians), in the order they are liked.
const sides = [0.5, -0.5, 0.85, -0.85, 1.3, -1.3, 1.9, -1.9, 2.6] as const;
const reach = 2.25;

export interface SurgeShot {
  // Takes the camera while one plays; false when none does.
  film(
    camera: PerspectiveCamera,
    state: PlayState,
    alpha: number,
    hero: Vector3,
    yaw: number,
    shut: readonly Box[],
  ): boolean;
}

export function createSurgeShot(): SurgeShot {
  let began = -1;
  let side = 0.5;
  const stand = (hero: Vector3, round: number, out: number, up: number) =>
    want.set(
      hero.x + Math.sin(round) * out,
      hero.y + up,
      hero.z - Math.cos(round) * out,
    );
  return {
    film(camera, state, alpha, hero, yaw, shut) {
      const now = surgeHeld(state, alpha);
      if (now === null) return false;
      const { held, t } = now;
      anchor.copy(hero).setY(hero.y + 0.6);
      if (state.momentAt !== began) {
        began = state.momentAt;
        let most = -1;
        side = sides[0];
        for (const [k, one] of sides.entries()) {
          stand(hero, yaw + one, reach, 0.6);
          const seen = pulledIn(anchor, want, undefined, shut);
          const room =
            seen.distanceTo(anchor) -
            (propBetween(seen, anchor) ? 1.5 : 0) -
            k * 0.05;
          if (room <= most) continue;
          most = room;
          side = one;
        }
      }
      const { burst, gather, slam, stand: stands } = surgeBeats;
      const near = ease((t - gather * 0.5) / (burst - gather * 0.5));
      const back = ease((t - burst + 0.005) / 0.06);
      const face = ease((t - stands + 0.02) / 0.12);
      const lift = 0.95 * surgeLift(t);
      // It leans round to its other side as the dragon hangs there.
      const swing =
        -Math.sign(side) * 0.75 * ease((t - burst) / (slam - burst)) -
        Math.sign(side) * 0.1 * face +
        // And while its words are read, slowly back round to its face.
        Math.sign(side) * 0.62 * ease(held / 7);
      const mix = (a: number, b: number, c: number, d: number): number => {
        const one = a + (b - a) * near;
        const two = one + (c - one) * back;
        return two + (d - two) * face;
      };
      const out = mix(2.1, 1.5, reach, 1.5);
      const up = mix(0.8, 0.34, 0.5, 0.6);
      stand(hero, yaw + side + swing, out, up);
      camera.position.copy(pulledIn(anchor, want, undefined, shut));
      camera.position.y = Math.max(camera.position.y, hero.y + 0.16);
      look.copy(hero).setY(hero.y + mix(0.62, 0.5, 0.62, 0.68) + lift * 0.8);
      camera.lookAt(look);
      return true;
    },
  };
}
