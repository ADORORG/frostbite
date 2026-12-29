import {
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import type { Walker } from "../fx/rubble.ts";
import { clock } from "../matter.ts";
import { noise } from "../palette.ts";
import { groundAt } from "./ground.ts";

// Butterflies of light, over the flowers and Zora's garden. There are none while the land is grey; they come back a few at a time as its
// colour does, sit with their wings folding and opening, and lift out of the way of whoever comes too near.
export interface Flutter {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  // `colour` is how much of its colour the meadow has back (0 to 1).
  update(
    colour: number,
    walkers: readonly Walker[],
    time: number,
    dt: number,
  ): void;
}

const homes = [
  [-14, -6],
  [13, -13],
  [6, -10.4],
  [-4.6, -5.6],
  [5.4, -5.2],
  [9.4, -8.6],
] as const;
export const butterflies = 18;
const tints = ["#ffb43a", "#7fd8ff", "#ff86cc", "#b48cff", "#6fe0b8"];

export function buildFlutter(): Flutter {
  const random = noise(433);
  const shape = new PlaneGeometry(1, 0.9, 6, 4).rotateX(-Math.PI / 2);
  const own = new Float32Array(butterflies);
  const tint = new Float32Array(butterflies * 3);
  const flies = Array.from({ length: butterflies }, (_, k) => {
    const [hx, hz] = homes[k % homes.length] ?? [0, -8];
    own[k] = random();
    new Color(tints[k % tints.length]).toArray(tint, k * 3);
    return {
      at: new Vector3(hx, 1, hz),
      home: new Vector3(
        hx + (random() - 0.5) * 1.8,
        0,
        hz + (random() - 0.5) * 1.8,
      ),
      own: own[k] ?? 0,
      scared: 0,
      size: 0,
    };
  });
  shape.setAttribute("own", new InstancedBufferAttribute(own, 1));
  shape.setAttribute("tint", new InstancedBufferAttribute(tint, 3));
  const flight = new InstancedBufferAttribute(new Float32Array(butterflies), 1);
  shape.setAttribute("flight", flight);
  const mesh = new InstancedMesh(
    shape,
    new ShaderMaterial({
      depthWrite: true,
      fragmentShader: `varying vec2 vOn; varying vec3 vTint; varying float vEdge;
void main() {
  // Two wings a side, the fore one longer; veins drawn in light, eyes on the hind ones, a dark hem.
  vec2 p = vec2(abs(vOn.x) * 2.0, vOn.y * 2.0);
  float fore = length((p - vec2(0.46, -0.34)) / vec2(0.5, 0.46)); float hind = length((p - vec2(0.36, 0.4)) / vec2(0.37, 0.44));
  float d = min(fore, hind); if (d > 1.0 && p.x > 0.05) discard;
  float vein = smoothstep(0.08, 0.0, abs(sin(atan(p.y + 0.02, p.x + 0.04) * 9.0)) * p.x);
  float eye = smoothstep(0.26, 0.2, length(p - vec2(0.42, 0.42))) - smoothstep(0.14, 0.09, length(p - vec2(0.42, 0.42)));
  float hem = smoothstep(0.72, 0.98, d);
  vec3 light = vTint * vTint * (0.3 + 0.7 * (1.0 - d)) + vec3(1.0, 0.8, 0.5) * (vein * 0.16 + eye * 0.5);
  light = mix(light, vec3(0.05, 0.02, 0.09), hem * 0.85);
  if (p.x < 0.05) light = vec3(0.06, 0.04, 0.08);
  gl_FragColor = vec4(light, 1.0);
  #include <colorspace_fragment>
}`,
      side: 2,
      uniforms: { savageClock: clock },
      vertexShader: `attribute float own; attribute vec3 tint; attribute float flight; uniform float savageClock; varying vec2 vOn; varying vec3 vTint; varying float vEdge;
void main() {
  vOn = vec2(position.x, position.z); vTint = tint; vEdge = own;
  // Beating as it flies; opening and folding slowly as it sits.
  float t = savageClock * mix(1.6, 17.0, flight) + own * 40.0; float lift = mix(0.75 + 0.6 * sin(t), 0.25 + 1.0 * sin(t), flight);
  vec3 at = position; float out_ = abs(at.x); at.y += out_ * sin(lift); at.x = sign(at.x) * out_ * cos(lift);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(at, 1.0);
}`,
    }),
    butterflies,
  );
  mesh.frustumCulled = false;
  mesh.name = "flutter";
  const [matrix, turn, size, want] = [
    new Matrix4(),
    new Quaternion(),
    new Vector3(),
    new Vector3(),
  ];
  const upright = new Vector3(0, 1, 0);
  return {
    mesh,
    update(colour, walkers, time, dt) {
      mesh.visible = colour > 0.16;
      if (!mesh.visible) return;
      flies.forEach((fly, k) => {
        const here = colour > 0.16 + (k / butterflies) * 0.5 ? 1 : 0;
        fly.size += (here - fly.size) * (1 - Math.exp(-1.4 * dt));
        const near = walkers.some(
          (walker) =>
            Math.hypot(walker.x - fly.at.x, walker.z - fly.at.z) < 1.7,
        );
        fly.scared = near ? 1 : Math.max(0, fly.scared - dt * 0.28);
        // It sits on its flower for a while, then is up and round and down again.
        const turnabout = time * 0.11 + fly.own * 7;
        const roam = Math.max(
          fly.scared,
          Math.min(1, Math.max(0, Math.sin(turnabout * 2) * 2.2)),
        );
        const a = time * (0.7 + fly.own * 0.5) + fly.own * 30;
        want.set(
          fly.home.x + Math.cos(a) * (0.12 + 1.5 * roam),
          0,
          fly.home.z + Math.sin(a * 1.3) * (0.12 + 1.3 * roam),
        );
        want.y =
          groundAt(want.x, want.z) +
          0.52 +
          fly.own * 0.25 +
          roam * (0.5 + 0.35 * Math.sin(a * 2.3)) +
          fly.scared * 1.1;
        const yaw = Math.atan2(want.x - fly.at.x, want.z - fly.at.z);
        fly.at.lerp(want, 1 - Math.exp(-(1.6 + fly.scared * 2.5) * dt));
        turn.setFromAxisAngle(upright, yaw + Math.PI);
        size.setScalar(0.25 * (0.8 + fly.own * 0.5) * fly.size);
        mesh.setMatrixAt(k, matrix.compose(fly.at, turn, size));
        flight.setX(k, roam);
      });
      flight.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
