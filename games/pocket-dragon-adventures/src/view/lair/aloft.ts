import { PerspectiveCamera, Vector3 } from "three";

import { climbFor, type Scene } from "../../encore.ts";
import { ticksPerSecond } from "../../rules/constants.ts";
import { rocket } from "../../rules/places.ts";
import { ease } from "../beast/stance.ts";
import { metres } from "./build.ts";

// The camera while the little dragon is on the ancient one: behind it and above as it climbs that enormous back; and then behind the two of
// them and above, over the great horns, looking where they are going, swinging round after them as they turn.
export interface Aloft {
  // Places it; false when nobody is up there.
  aim(
    camera: PerspectiveCamera,
    scene: Scene | null,
    hero: Vector3,
    dt: number,
  ): boolean;
  // The way it looks over the floor, or null when nobody is up there.
  forward(): { readonly x: number; readonly z: number } | null;
}

const eye = new Vector3();
const look = new Vector3();
const [rx, rz] = [metres(rocket.x), metres(rocket.z)];
// Inside the walls, and under where the roof was.
const inside = 15.6;

export function createAloft(): Aloft {
  const aimer = new PerspectiveCamera();
  const at = new Vector3();
  const to = new Vector3();
  let round = 0;
  let mood = "";
  let up = false;
  let burning = 0;
  return {
    aim(camera, scene, hero, dt) {
      up = scene?.mood === "climb" || scene?.mood === "ride";
      if (scene === null || !up) {
        mood = "";
        return false;
      }
      const held = (scene.ticks - scene.since) / ticksPerSecond;
      const { stead } = scene;
      const [x, z] = [metres(stead.x), metres(stead.z)];
      const fresh = mood === "";
      if (fresh) {
        round = stead.face;
        at.copy(camera.position);
        aimer.position.copy(at);
        aimer.quaternion.copy(camera.quaternion);
      }
      mood = scene.mood;
      let quick = 3.2;
      if (scene.mood === "climb") {
        // Between its wings, going up with the little one.
        const t = ease((held * ticksPerSecond) / climbFor);
        const a = stead.face + Math.PI - 0.3 * (1 - t);
        const far = 7.4 - 0.4 * t;
        eye.set(
          x + Math.sin(a) * far,
          hero.y + 1.7 + 2.6 * Math.sin(Math.PI * Math.min(1, t * 1.3)),
          z + Math.cos(a) * far,
        );
        look.copy(hero).setY(hero.y + 0.5 - 0.3 * t);
      } else {
        const off = Math.atan2(
          Math.sin(stead.face - round),
          Math.cos(stead.face - round),
        );
        round += off * (1 - Math.exp(-1.7 * dt));
        // Out to one side and up while it burns the floor, to see past its great head.
        burning +=
          ((scene.blowing ? 1 : 0) - burning) * (1 - Math.exp(-3 * dt));
        const back = 7.4 + 2.2 * burning;
        const a = round - 0.78 * burning;
        eye.set(
          hero.x - Math.sin(a) * back,
          hero.y + 2.1 + 0.9 * burning,
          hero.z - Math.cos(a) * back,
        );
        look.set(
          hero.x + Math.sin(round) * 5,
          hero.y - 1.5 - 1.1 * burning,
          hero.z + Math.cos(round) * 5,
        );
        quick = 2.4 + 6 * ease((held - 0.6) / 2);
      }
      const wide = Math.hypot(eye.x - rx, eye.z - rz);
      if (wide > inside) {
        eye.x = rx + ((eye.x - rx) / wide) * inside;
        eye.z = rz + ((eye.z - rz) / wide) * inside;
      }
      const near = 1 - Math.exp(-quick * dt);
      at.lerp(eye, near);
      if (fresh) to.copy(look);
      else to.lerp(look, near);
      aimer.position.copy(at);
      const was = camera.quaternion.clone();
      camera.position.copy(at);
      camera.lookAt(to);
      if (held < 0.7 && scene.mood === "climb")
        camera.quaternion.slerp(was, 1 - ease(held / 0.7));
      return true;
    },
    forward: () => (up ? { x: Math.sin(round), z: Math.cos(round) } : null),
  };
}
