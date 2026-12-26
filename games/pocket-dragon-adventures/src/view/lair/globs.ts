import {
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import { poolReach, poolTicks, spitFlight } from "../../rules/constants.ts";
import type { Lair, PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { dressed } from "../treasures/looks.ts";
import { groundNoise, metres } from "./build.ts";

// The acid Defu's dragons spit: a mark on the ground where each glob will land, the glob arcing over to it, and the pool it leaves there.
export interface Globs {
  readonly group: Group;
  update(
    state: PlayState,
    lair: Lair,
    alpha: number,
    glows: Glows,
    from: number,
    dust: Particles,
  ): number;
}

const green = new Color("#8dff3a");
const spot = new Vector3();
const push = new Vector3();

export function createGlobs(): Globs {
  const group = new Group();
  const acid = dressed(
    new MeshStandardMaterial({
      color: "#3a8a14",
      roughness: 0.1,
      transparent: true,
    }),
    `
  float roll_ = wave_(vOwn.xz * 3.0 + treasureTime * 0.4) * 0.6 + wave_(vOwn.xz * 8.0 - treasureTime * 0.6) * 0.4;
  totalEmissiveRadiance += mix(vec3(0.06, 0.4, 0.02), vec3(0.62, 1.0, 0.2), smoothstep(0.3, 0.8, roll_)) * 0.9;`,
    {},
    groundNoise,
  );
  const globs = Array.from({ length: 8 }, () => {
    const ball = new Mesh(new SphereGeometry(0.2, 14, 10), acid);
    const pool = new Mesh(
      new CircleGeometry(metres(poolReach), 28).rotateX(-Math.PI / 2),
      acid,
    );
    const mark = new Mesh(
      new CircleGeometry(metres(poolReach), 28).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({
        color: "#8dff3a",
        depthWrite: false,
        emissive: "#5aff1a",
        emissiveIntensity: 0.7,
        opacity: 0.2,
        transparent: true,
      }),
    );
    group.add(ball, pool, mark);
    return { ball, mark, pool };
  });
  return {
    group,
    update(state, lair, alpha, glows, from, dust) {
      let glow = from;
      globs.forEach(({ ball, mark, pool }, k) => {
        const glob = lair.globs[k];
        const since = glob === undefined ? 0 : state.world + alpha - glob.lands;
        mark.visible = glob !== undefined && since < 0;
        ball.visible = mark.visible;
        pool.visible = glob !== undefined && since >= 0;
        if (glob === undefined) return;
        const [x, z] = [metres(glob.x), metres(glob.z)];
        const flown = Math.max(0, Math.min(1, 1 + since / spitFlight));
        mark.position.set(x, 0.05, z);
        mark.scale.setScalar(0.3 + 0.7 * flown);
        ball.position.set(
          x,
          0.1 + 4.2 * (1 - flown) * (0.4 + flown),
          z - 3.5 * (1 - flown),
        );
        ball.scale.set(1, 1.25, 1);
        const lies = Math.max(0, since / poolTicks);
        pool.position.set(x, 0.045, z);
        pool.scale.setScalar(
          Math.min(1, 0.4 + since * 0.15) * (1 - 0.35 * lies * lies),
        );
        if (since >= 0 && since < 2)
          for (let j = 0; j < 6; j += 1)
            dust.emit(
              spot.set(x, 0.1, z),
              push.set(Math.cos(j) * 2, 2, Math.sin(j) * 2),
              sprays.splash,
              0.3,
            );
        glows.set(
          glow,
          spot.set(x, 0.3, z),
          1.5,
          green,
          since < 0 ? 0.25 : 0.3 * (1 - lies),
          0,
        );
        glow += 1;
      });
      return glow;
    },
  };
}
