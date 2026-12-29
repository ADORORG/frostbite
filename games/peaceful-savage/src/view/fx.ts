import {
  CatmullRomCurve3,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Vector3,
} from "three";

import { createArrows, overGround, type Shown } from "./fx/arrows.ts";
import { energy, ray } from "./fx/energy.ts";
import { fireflies } from "./fx/fireflies.ts";
import { createShocks } from "./fx/shock.ts";
import { createTrails } from "./fx/trails.ts";
import { brushed } from "./palette.ts";

// The magic, drawn as the book draws it, in lines of light with a current in them: the ribbons a hand-key leaves behind the hands, the wave
// that runs out over the ground when something good happens, the thread Savage Vision lays to where the story goes next, and the two
// arrows that show the way when the lead has stood still. The office floor has its grey fog, and the meadow its fireflies.
export interface Effects {
  readonly group: Group;
  // A wave of light spreading from a point.
  burst(at: Vector3, size: number): void;
  // Where each hand is (for its trail), whether trails are drawn now, the way to where the story goes next (or null) and whether it is shown
  // as a thread (in Savage Vision), as arrows, or both, how thick the fog is, and the time.
  update(
    hands: readonly Vector3[],
    tracing: boolean,
    path: readonly Vector3[] | null,
    shown: {
      // Who the arrows stand beside and where they are seen from, or null for none.
      readonly arrows: Omit<Shown, "route"> | null;
      readonly thread: boolean;
    },
    fog: number,
    time: number,
    dt: number,
  ): void;
}

export function buildEffects(): Effects {
  const group = new Group();
  const trails = createTrails();
  const shocks = createShocks();
  const arrows = createArrows();
  const thread = energy({
    edge: "#ffb43a",
    far: "#ff7fc0",
    power: 0.9,
    pulses: 5,
    speed: 0.9,
  });
  let line: Mesh | null = null;
  let laid: readonly Vector3[] | null = null;
  // The grey fog over the office floor: a few drifting layers.
  const fogTexture = brushed("#8f93a0", 97, 1);
  const fogLayers = [0, 1, 2].map((index) => {
    const layer = new Mesh(
      new PlaneGeometry(8.6, 6.6),
      new MeshBasicMaterial({
        alphaMap: fogTexture,
        color: "#b4b8c4",
        depthWrite: false,
        opacity: 0.3,
        transparent: true,
      }),
    );
    layer.rotation.x = -Math.PI / 2;
    layer.position.set(7.5, 0.08 + index * 0.12, 3.5);
    group.add(layer);
    return layer;
  });
  group.add(trails.group, shocks.group, arrows.group, fireflies());
  return {
    burst(at, size) {
      shocks.burst(at, size);
    },
    group,
    update(hands, tracing, way, shown, fog, time, dt) {
      trails.update(hands, tracing);
      shocks.update(dt);
      arrows.update(
        shown.arrows === null || way === null
          ? null
          : { ...shown.arrows, route: way },
        dt,
      );
      const path = shown.thread ? way : null;
      // The thread is laid again only when its way changes.
      if (path !== laid) {
        if (line !== null) {
          group.remove(line);
          line.geometry.dispose();
          line = null;
        }
        if (path !== null && path.length > 1) {
          line = new Mesh(
            ray(
              new CatmullRomCurve3([...path]).getPoints(90).map(overGround),
              0.02,
              6,
            ),
            thread,
          );
          line.frustumCulled = false;
          group.add(line);
        }
        laid = path;
      }
      fogLayers.forEach((layer, index) => {
        layer.material.opacity = fog * (0.28 - index * 0.06);
        layer.position.x = 7.5 + Math.sin(time * 0.2 + index) * 0.3;
        layer.rotation.z = Math.sin(time * 0.05 * (index + 1)) * 0.04;
      });
    },
  };
}
