import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  PointLight,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import { ironPaint, ironShape, type Power } from "./gate-iron.ts";
import { gateAt } from "./gate-size.ts";

// The waker: a sceptre no longer than a forearm that the player's figure holds up before the Fate Gate. The stone in its claws lights, the
// two rings round it, marked off like an old star-finder's, open and spin; and a line of light goes from it to the sun on the doors.

export interface DeviceMoment {
  // Where the hand holding it is (feet and all, in the world); how far it has woken (0 to 1); how far its light has got to the doors.
  readonly at: Vector3;
  readonly lit: number;
  readonly struck: number;
}

export interface Device {
  readonly group: Group;
  readonly light: PointLight;
  update(time: number, now: DeviceMoment | null): void;
}

// Modelled ten times its size, and held a little larger than life, to be made out in so big a place.
const small = 0.082;
const grip = 0.05;
export const stoneAbove = grip + 3 * small;
const sun = new Vector3(0, 14.3, gateAt + 1.3);

export function createDevice(): Device {
  const group = new Group();
  const power: Power = { risen: { value: -9 }, time: { value: 0 } };
  const paint = ironPaint(power);
  const held = new Group();
  const body = new Mesh(ironShape("device"), paint);
  const rings = [0, 1].map(() => {
    const ring = new Mesh(ironShape("hoop"), paint);
    ring.position.y = 3;
    return ring;
  });
  held.add(body, ...rings);
  held.scale.setScalar(small);
  const uniforms = { much: { value: 0 }, time: { value: 0 } };
  const line = new Mesh(
    new CylinderGeometry(1, 0.35, 1, 20, 1, true).translate(0, 0.5, 0),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 at; varying vec3 out3; varying vec3 eye; uniform float much; uniform float time;
        void main() {
          float facing = pow(abs(dot(normalize(out3 + 1e-5), normalize(eye))), 1.6);
          float runs = 0.7 + 0.3 * sin(at.y * 60.0 - time * 40.0);
          gl_FragColor = vec4(mix(vec3(0.3, 0.9, 1.0), vec3(1.0), pow(facing, 5.0)) * facing * runs * much * 1.6, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: DoubleSide,
      transparent: true,
      uniforms,
      vertexShader: `varying vec2 at; varying vec3 out3; varying vec3 eye;
        void main() { at = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); out3 = normalMatrix * normal; eye = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    }),
  );
  line.frustumCulled = false;
  const light = new PointLight("#8ff2ff", 0, 14, 1);
  group.add(held, line);
  const way = new Vector3();
  const up = new Vector3(0, 1, 0);
  const turn = new Quaternion();
  return {
    group,
    light,
    update(time, now) {
      group.visible = now !== null;
      light.intensity = 0;
      if (now === null) return;
      const { at, lit, struck } = now;
      held.position.copy(at);
      held.position.y += grip;
      held.rotation.y = 0.6 + lit * time * 0.5;
      power.time.value = time;
      power.risen.value = lit > 0 ? at.y + 0.4 + lit * 8 : -9;
      // (Folded flat round the stone until it wakes; then each turning its own way.)
      rings.forEach((ring, n) => {
        ring.rotation.set(
          Math.PI / 2 + lit * (time * (n === 0 ? 1.9 : -1.4) + n * 1.2),
          lit * time * (n === 0 ? 0.8 : 1.3),
          n * 0.4,
        );
        ring.scale.setScalar((n === 0 ? 0.86 : 0.68) * (0.75 + 0.25 * lit));
      });
      light.position.copy(at);
      light.position.y += stoneAbove;
      light.intensity = 1.1 * lit * (0.9 + 0.1 * Math.sin(time * 17));
      const strong = Math.sin(Math.min(1, struck) * Math.PI) ** 0.4;
      line.visible = struck > 0 && struck < 1;
      if (!line.visible) return;
      way.subVectors(sun, light.position);
      const far = way.length() * Math.min(1, struck * 6);
      line.position.copy(light.position);
      line.quaternion.copy(turn.setFromUnitVectors(up, way.normalize()));
      line.scale.set(0.16, far, 0.16);
      uniforms.much.value = strong;
      uniforms.time.value = time;
    },
  };
}
