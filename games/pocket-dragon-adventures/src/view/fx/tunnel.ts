import {
  AdditiveBlending,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import { inScene } from "../../rules/guide.ts";
import { exitLine, rooms, runMiddle } from "../../rules/level.ts";
import type { PlayState } from "../../rules/types.ts";
import { heightAt } from "../world/relief.ts";
import { chevron } from "./arrows.ts";

// The way out of the falling Depths, so nobody is turned round in the smoke: great arrows of light on the floor from the dragon's feet away
// down the tunnel, and more hung along either wall, all pointing the same way, a wave of light running through them toward the way out. When
// the dragon faces the wrong way they burn brighter and beat.
export interface Tunnel {
  readonly group: Group;
  update(state: PlayState, seconds: number, dt: number): void;
}

const onFloor = 14;
const spacing = 1.45;
const wallEvery = 2.6;
const wallHigh = 1.5;
const wallOff = 1.34;

const up = new Vector3(0, 1, 0);
const spot = new Vector3();
const size = new Vector3();
const matrix = new Matrix4();
// On the floor, pointing west; and stood up against a wall, pointing the same way.
const west = new Quaternion().setFromAxisAngle(up, Math.PI / 2);
const stood = new Quaternion()
  .setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)
  .premultiply(
    new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2),
  );

const look = (uniforms: Record<string, { value: number }>): ShaderMaterial =>
  new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    fragmentShader: `
varying vec2 vAt; varying float vAlong; varying float vFar; uniform float clock; uniform float lit; uniform float wrong;
void main() {
  float arm = abs(vAt.y + abs(vAt.x) * 1.05 - 0.21) / 0.13;
  float rim = smoothstep(0.35, 1.0, arm);
  float wave = pow(max(0.5 + 0.5 * cos((vAlong * 0.5 - clock * 1.9) * 3.14159), 0.0), 4.0);
  float beat = 1.0 + wrong * (0.7 + 0.7 * sin(clock * 9.0));
  vec3 colour = mix(vec3(1.0, 0.45, 0.05), vec3(1.0, 0.86, 0.42), wave);
  gl_FragColor = vec4(colour * (0.14 + 0.36 * rim + 0.62 * wave) * beat * lit * vFar, 1.0);
}`,
    side: DoubleSide,
    transparent: true,
    uniforms,
    vertexShader: `
attribute float along;
varying vec2 vAt; varying float vAlong; varying float vFar;
void main() {
  vAt = vec2(position.x, -position.z);
  vAlong = along;
  vec4 eye = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vFar = smoothstep(0.7, 1.8, -eye.z) * (1.0 - 0.75 * smoothstep(9.0, 26.0, -eye.z));
  gl_Position = projectionMatrix * eye;
}`,
  });

export function createTunnel(): Tunnel {
  const group = new Group();
  group.name = "tunnel";
  group.visible = false;
  const uniforms = {
    clock: { value: 0 },
    lit: { value: 0 },
    wrong: { value: 0 },
  };
  const material = look(uniforms);
  const row = (count: number, order: (k: number) => number): InstancedMesh => {
    const shape = chevron();
    shape.setAttribute(
      "along",
      new InstancedBufferAttribute(
        Float32Array.from({ length: count }, (_, k) => order(k)),
        1,
      ),
    );
    const mesh = new InstancedMesh(shape, material, count);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    group.add(mesh);
    return mesh;
  };
  const floor = row(onFloor, (k) => k + 1);
  const from = rooms.fireRun.x1 / 1_000 - 2;
  const each = Math.floor((from - exitLine / 1_000 - 1) / wallEvery);
  const walls = row(each * 2, (k) => (k % each) * 2);
  for (let k = 0; k < each * 2; k += 1) {
    const side = k < each ? 1 : -1;
    walls.setMatrixAt(
      k,
      matrix.compose(
        spot.set(
          from - (k % each) * wallEvery,
          wallHigh,
          runMiddle / 1_000 + side * wallOff,
        ),
        stood,
        size.setScalar(0.9),
      ),
    );
  }
  return {
    group,
    update(state, seconds, dt) {
      const on = state.phase === "escape" && !inScene(state) && !state.ended;
      const { clock, lit, wrong } = uniforms;
      lit.value += ((on ? 1 : 0) - lit.value) * (1 - Math.exp(-3 * dt));
      group.visible = lit.value > 0.01;
      if (!group.visible) return;
      clock.value = seconds;
      // Between north-west and south-west is right enough.
      const lost = state.facing < 9 || state.facing > 15 ? 1 : 0;
      wrong.value += (lost - wrong.value) * (1 - Math.exp(-6 * dt));
      const [x0, z0] = [state.x / 1_000, state.z / 1_000];
      for (let k = 0; k < onFloor; k += 1) {
        const x = x0 - (k + 1) * spacing;
        const z = z0 + (runMiddle / 1_000 - z0) * Math.min(1, (k + 1) / 4);
        const left = x > exitLine / 1_000 ? 1 : 0;
        floor.setMatrixAt(
          k,
          matrix.compose(
            spot.set(x, heightAt(x, z) + 0.09, z),
            west,
            size.setScalar(left * (1.5 + 0.08 * Math.sin(seconds * 6 - k))),
          ),
        );
      }
      floor.instanceMatrix.needsUpdate = true;
    },
  };
}
