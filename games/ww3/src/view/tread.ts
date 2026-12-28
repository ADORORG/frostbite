import {
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import type { Seen } from "../world/folk-types.ts";
import { depthAt, floorAt, heightAt, seaLevel } from "../world/land.ts";
import { createAir } from "./air.ts";

// What the player's going does to the ground: a puff of dust at each step on a dry road or track, prints left in the sand that fade, a splash
// in the shallows, and a wake of spray behind the board on the water.

const prints = 70;
const lasts = 14;
const up = new Vector3(0, 1, 0);

export interface Tread {
  readonly group: Group;
  update(dt: number, time: number, player: Seen): void;
}

export function createTread(): Tread {
  const group = new Group();
  const air = createAir(180, false);
  const born = new InstancedBufferAttribute(
    new Float32Array(prints).fill(-99),
    1,
  );
  born.setUsage(DynamicDrawUsage);
  const shape = new PlaneGeometry(0.15, 0.32).rotateX(-Math.PI / 2);
  shape.setAttribute("born", born);
  const time = { value: 0 };
  const marks = new InstancedMesh(
    shape,
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `varying vec2 at; varying float left;
        void main() {
          vec2 p = (at - 0.5) * 2.0;
          float ball = 1.0 - smoothstep(0.7, 1.0, length(vec2(p.x * 1.1, (p.y - 0.42) * 1.8)));
          float heel = 1.0 - smoothstep(0.7, 1.0, length(vec2(p.x * 1.4, (p.y + 0.58) * 2.5)));
          gl_FragColor = vec4(0.16, 0.1, 0.05, max(ball, heel) * left * 0.55);
          #include <colorspace_fragment>
        }`,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      transparent: true,
      uniforms: { time },
      vertexShader: `attribute float born; uniform float time; varying vec2 at; varying float left;
        void main() {
          at = uv; left = clamp(1.0 - (time - born) / ${lasts.toFixed(1)}, 0.0, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
    }),
    prints,
  );
  marks.frustumCulled = false;
  marks.renderOrder = 2;
  group.add(marks, air.points);
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const place = new Vector3();
  const one = new Vector3(1, 1, 1);
  const was = new Vector3();
  let gone = 0;
  let next = 0;
  let left = false;
  return {
    group,
    update(dt, now, player) {
      time.value = now;
      air.update(dt);
      if (!player.here || player.speed < 0.4) {
        was.set(player.x, 0, player.z);
        return;
      }
      const dx = player.x - was.x;
      const dz = player.z - was.z;
      const far = Math.hypot(dx, dz);
      was.set(player.x, 0, player.z);
      if (far > 3 || far < 1e-4) return;
      gone += far;
      const wet = depthAt(player.x, player.z);
      const step = player.board ? 0.5 : 0.38 + player.tall * 0.2;
      if (gone < step) return;
      gone = 0;
      left = !left;
      const [ux, uz] = [dx / far, dz / far];
      const side = (left ? 1 : -1) * 0.1;
      const x = player.x - uz * side;
      const z = player.z + ux * side;
      if (wet > 0.05) {
        const many = player.board ? 9 : 6;
        const much = player.board ? 2.6 : 1.5;
        air.puff(
          "spray",
          [x, seaLevel + 0.06, z],
          [-ux * 1.2, much, -uz * 1.2],
          many,
          player.board ? 1.6 : 0.9,
        );
        return;
      }
      if (player.board) return;
      const floor = floorAt(x, z);
      const sandy = floor < -0.12;
      if (!sandy && player.speed < 3) return;
      air.puff(
        "dust",
        [x, floor + 0.05, z],
        [-ux * 0.5, 0.35, -uz * 0.5],
        2,
        0.3,
      );
      if (!sandy || heightAt(x, z) < floor - 0.02) return;
      matrix.compose(
        place.set(x, floor + 0.015, z),
        turn.setFromAxisAngle(up, Math.atan2(ux, uz)),
        one,
      );
      marks.setMatrixAt(next, matrix);
      marks.instanceMatrix.needsUpdate = true;
      born.setX(next, now);
      born.needsUpdate = true;
      next = (next + 1) % prints;
    },
  };
}
