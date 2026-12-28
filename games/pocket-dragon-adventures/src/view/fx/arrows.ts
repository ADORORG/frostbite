import {
  AdditiveBlending,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";

import { onward } from "../../onward.ts";
import type { PlayState } from "../../rules/types.ts";
import { heightAt } from "../world/relief.ts";
import { type Route, routeTo } from "./route.ts";

// The way on. Nine seconds after the dragon has climbed back down from the secret garden, arrows light on the floor from its feet to where
// the quest goes next, round every pillar and through every door, a wave of light running along them the way to go.
const many = 16;
const spacing = 1_150;

export function chevron(): ShapeGeometry {
  const shape = new Shape();
  // Pointing along +y, laid flat so that is the way it points on the ground.
  shape.moveTo(0, 0.34);
  shape.lineTo(0.42, -0.1);
  shape.lineTo(0.42, -0.34);
  shape.lineTo(0, 0.08);
  shape.lineTo(-0.42, -0.34);
  shape.lineTo(-0.42, -0.1);
  shape.closePath();
  return new ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

export interface Arrows {
  readonly mesh: InstancedMesh;
  update(state: PlayState, seconds: number): void;
}

const up = new Vector3(0, 1, 0);
const turn = new Quaternion();
const spot = new Vector3();
const size = new Vector3();
const matrix = new Matrix4();

export function createArrows(): Arrows {
  const clock = { value: 0 };
  const mesh = new InstancedMesh(
    chevron(),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `
varying vec2 vAt; varying float vAlong; uniform float clock;
void main() {
  // Bright along its edges, and a wave of light running on from arrow to arrow.
  float arm = abs(vAt.y + abs(vAt.x) * 1.05 - 0.21) / 0.13;
  float rim = smoothstep(0.35, 1.0, arm);
  float wave = pow(max(0.5 + 0.5 * cos((vAlong * 0.55 - clock * 1.5) * 3.14159), 0.0), 5.0);
  float near = smoothstep(0.0, 1.2, vAlong) * (1.0 - smoothstep(11.0, 16.0, vAlong));
  vec3 colour = mix(vec3(1.0, 0.42, 0.06), vec3(1.0, 0.66, 0.20), wave);
  gl_FragColor = vec4(colour * (0.10 + 0.38 * rim + 0.75 * wave) * near, 1.0);
}`,
      side: DoubleSide,
      transparent: true,
      uniforms: { clock },
      vertexShader: `
varying vec2 vAt; varying float vAlong;
void main() {
  vAt = vec2(position.x, -position.z);
  vAlong = float(gl_InstanceID) + 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`,
    }),
    many,
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  let route: Route | null = null;
  let shown = 0;
  return {
    mesh,
    update(state, seconds) {
      const goal = onward(state);
      if (goal === null) {
        route = null;
        shown = 0;
        mesh.visible = false;
        return;
      }
      route ??= routeTo(goal, state);
      clock.value = seconds;
      shown = Math.min(1, shown + 0.02);
      const way = route.from(state, spacing, many + 1);
      mesh.count = Math.max(0, way.length - 1);
      mesh.visible = mesh.count > 0;
      for (let k = 0; k < mesh.count; k += 1) {
        const [at, next] = [way[k], way[k + 1]];
        if (at === undefined || next === undefined) continue;
        const [x, z] = [at.x / 1000, at.z / 1000];
        turn.setFromAxisAngle(up, Math.atan2(at.x - next.x, at.z - next.z));
        mesh.setMatrixAt(
          k,
          matrix.compose(
            spot.set(x, heightAt(x, z) + 0.07, z),
            turn,
            size.setScalar(shown * (1 + 0.06 * Math.sin(seconds * 5 - k))),
          ),
        );
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
