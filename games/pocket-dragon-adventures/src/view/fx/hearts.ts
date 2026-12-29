import {
  Color,
  ExtrudeGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  Vector3,
} from "three";

import { ease } from "../beast/stance.ts";
import type { Hero } from "../hero.ts";
import { type Particles, sprays } from "./particles.ts";

// Little plump hearts of light, going up all round the dragon one after another and out like bubbles.
export interface Hearts {
  readonly mesh: InstancedMesh;
  // `s` seconds since the first of them, from `high` up.
  rise(
    s: number,
    high: number,
    time: number,
    dt: number,
    hero: Hero,
    fire: Particles,
  ): void;
}

const dusting = {
  ...sprays.pixel,
  from: new Color("#ffd0a0"),
  size: 0.03,
  to: new Color("#ff4a7a"),
};
const count = 22;
const lives = 1.15;

// A plump little heart, facing +z.
function heartShape(): ExtrudeGeometry {
  const line = new Shape();
  line.moveTo(0, -0.5);
  line.bezierCurveTo(-0.62, -0.06, -0.58, 0.5, -0.26, 0.5);
  line.bezierCurveTo(-0.1, 0.5, 0, 0.4, 0, 0.26);
  line.bezierCurveTo(0, 0.4, 0.1, 0.5, 0.26, 0.5);
  line.bezierCurveTo(0.58, 0.5, 0.62, -0.06, 0, -0.5);
  return new ExtrudeGeometry(line, {
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.09,
    bevelThickness: 0.12,
    curveSegments: 8,
    depth: 0.1,
  });
}

export function createHearts(): Hearts {
  const mesh = new InstancedMesh(
    heartShape(),
    new MeshStandardMaterial({
      color: "#ff2a5a",
      emissive: "#ff1f55",
      emissiveIntensity: 0.9,
      roughness: 0.25,
    }),
    count,
  );
  mesh.frustumCulled = false;
  const up = new Vector3(0, 1, 0);
  const front = new Vector3(0, 0, 1);
  const spot = new Vector3();
  const push = new Vector3(0, 0.2, 0);
  const wide = new Vector3();
  const turn = new Quaternion();
  const tilt = new Quaternion();
  const matrix = new Matrix4();
  return {
    mesh,
    rise(s, high, time, dt, hero, fire) {
      for (let k = 0; k < count; k += 1) {
        const age = s - 0.035 * k;
        const a = k * 2.4 + age * 1.5;
        const out =
          0.3 + 0.42 * ease(age / 0.5) * (0.7 + 0.3 * Math.sin(k * 5.1));
        spot.set(
          hero.at.x + Math.cos(a) * out,
          high - 0.15 + (0.95 + 0.25 * Math.sin(k * 3.3)) * ease(age / lives),
          hero.at.z + Math.sin(a) * out,
        );
        turn
          .setFromAxisAngle(
            up,
            Math.PI - hero.yaw() + 0.7 * Math.sin(time * 3 + k),
          )
          .multiply(
            tilt.setFromAxisAngle(front, 0.25 * Math.sin(time * 4 + k * 2)),
          );
        const big =
          age > 0 && age < lives
            ? (0.055 + 0.01 * ((k * 7) % 5)) *
              ease(age / 0.14) *
              (1 - ease((age - lives + 0.3) / 0.3))
            : 0;
        mesh.setMatrixAt(k, matrix.compose(spot, turn, wide.setScalar(big)));
        if (
          big > 0 &&
          Math.floor(time * 11 + k) !== Math.floor((time - dt) * 11 + k)
        )
          fire.emit(spot, push, dusting, 0.07);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
