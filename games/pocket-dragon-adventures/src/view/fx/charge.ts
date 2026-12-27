import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";

import { blastFull } from "../../rules/constants.ts";
import type { PlayState } from "../../rules/types.ts";
import { halo } from "../world/relics.ts";
import { type Particles, sprays } from "./particles.ts";
import { overGround } from "../world/relief.ts";

// The charged blast as it gathers, so it reads as power being pulled in rather than sparks circling: a white-hot core at the dragon's
// mouth that swells and stutters; a bubble round it whose rim bends the light (bright at its edge, clear in its middle) and shrinks as
// though space were being drawn in; rings of energy closing in on it, faster the fuller the charge; sparks and dust streaming in from all
// round; and arcs of lightning crackling off the core. At full charge it all flashes and holds trembling. Let go, a flash at the mouth;
// where the bolt bursts, a shock ring races out over the floor. It also says how hard the camera should tremble.
export interface Charge {
  readonly group: Group;
  update(
    state: PlayState,
    mouth: Vector3,
    seconds: number,
    dt: number,
    fire: Particles,
    dust: Particles,
  ): number;
}

const rimVertex = `
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const rimFragment = `
uniform vec3 colour;
uniform float strength;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float rim = pow(max(1.0 - facing, 0.0), 3.0);
  // A bright rim round a darkened middle: light bent away round a well.
  vec3 tint = colour * rim * strength * 2.0;
  float alpha = clamp(rim * strength + facing * 0.35 * min(strength, 1.0), 0.0, 1.0);
  gl_FragColor = vec4(tint, alpha);
}`;

const arcCount = 5;
const arcJoints = 6;
const ringCount = 3;
const hot = new Color("#ffd9a0");
const white = new Color("#ffffff");

export function createCharge(): Charge {
  const group = new Group();
  group.name = "charge";
  const core = new Mesh(
    new IcosahedronGeometry(0.12, 2),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: "#fff3d8",
      depthWrite: false,
      transparent: true,
    }),
  );
  const bubble = new Mesh(
    new SphereGeometry(0.5, 32, 20),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: rimFragment,
      transparent: true,
      uniforms: {
        colour: { value: new Color("#ff9a3a") },
        strength: { value: 0 },
      },
      vertexShader: rimVertex,
    }),
  );
  const rings = Array.from({ length: ringCount }, (_, index) => {
    const ring = new Mesh(
      new TorusGeometry(1, 0.035, 8, 48),
      new MeshBasicMaterial({
        blending: AdditiveBlending,
        color: index === 1 ? "#ffe6b0" : "#ff8a2a",
        depthWrite: false,
        transparent: true,
      }),
    );
    ring.rotation.set(index * 1.1, index * 0.7, 0);
    return ring;
  });
  const arcs = new InstancedMesh(
    new BoxGeometry(0.018, 0.018, 1).translate(0, 0, 0.5),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: "#e8f4ff",
      depthWrite: false,
      transparent: true,
    }),
    arcCount * (arcJoints - 1),
  );
  arcs.frustumCulled = false;
  const glow = halo("#ff9a3a");
  const shock = new Mesh(
    new RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: "#ffb04a",
      depthWrite: false,
      side: DoubleSide,
      transparent: true,
    }),
  );
  const charging = new Group();
  charging.add(core, glow, bubble, ...rings, arcs);
  group.add(charging, shock);
  charging.visible = false;
  shock.visible = false;
  const from = new Vector3();
  const joint = new Vector3();
  const next = new Vector3();
  const bar = new Object3D();
  const push = new Vector3();
  let boltKey = "";
  let shockAt = -1;
  let flash = 0;
  let full = false;
  let flicker = 0;
  return {
    group,
    update(state, mouth, seconds, dt, fire, dust) {
      const charge = state.charging ? state.charge / blastFull : 0;
      charging.visible = charge > 0 && !state.ended;
      // The bolt let go, and where it bursts.
      const bolt = state.bolt;
      const key =
        bolt === null ? "" : `${String(bolt.lands)}:${String(bolt.x)}`;
      if (key !== boltKey) {
        if (bolt === null && boltKey !== "") {
          shockAt = seconds;
          shock.position.y = overGround;
        } else if (bolt !== null) {
          flash = 1;
          shock.position.set(bolt.x / 1000, overGround, bolt.z / 1000);
        }
        boltKey = key;
      }
      const since = shockAt < 0 ? 1 : (seconds - shockAt) / 0.55;
      shock.visible = since < 1;
      if (shock.visible) {
        shock.scale.setScalar(0.4 + 6 * since);
        shock.material.opacity = 0.9 * (1 - since);
      }
      flash = Math.max(0, flash - dt * 3);
      if (!charging.visible) {
        full = false;
        return flash * 0.03;
      }
      if (charge >= 1 && !full) flash = 1;
      full = charge >= 1;
      charging.position.copy(mouth);
      flicker = (flicker + 1) % 3;
      const pulse = 0.85 + 0.15 * Math.sin(seconds * (30 + 30 * charge));
      core.scale.setScalar((0.6 + 2.4 * charge) * pulse * (1 + flash));
      glow.scale.setScalar((0.5 + 1.6 * charge) * pulse * (1 + flash));
      core.material.color.copy(hot).lerp(white, charge);
      const bubbleUniforms = bubble.material.uniforms;
      const strength = bubbleUniforms.strength;
      if (strength !== undefined)
        strength.value = (0.5 + 1.2 * charge) * (1 + flash);
      // The bubble draws in as it fills, as if the space round the mouth were being pulled tight.
      bubble.scale.setScalar(
        1.6 - 0.9 * charge + 0.05 * Math.sin(seconds * 40),
      );
      rings.forEach((ring, index) => {
        const period = 0.7 - 0.45 * charge;
        const k = ((seconds + (index * period) / ringCount) % period) / period;
        ring.scale.setScalar(1.1 * (1 - k) * (1 - k) + 0.1);
        ring.material.opacity = (0.15 + 0.85 * k) * (0.4 + 0.6 * charge);
        ring.rotation.z += dt * (2 + index);
      });
      // Arcs of lightning, struck afresh every few frames.
      if (flicker === 0) {
        let at = 0;
        for (let arc = 0; arc < arcCount; arc += 1) {
          const a = Math.sin(seconds * 13.1 + arc * 7.3) * Math.PI;
          const b = Math.cos(seconds * 9.7 + arc * 3.1) * Math.PI;
          const reach = 0.25 + 0.6 * charge;
          joint.set(0, 0, 0);
          for (let step = 1; step < arcJoints; step += 1) {
            const k = step / (arcJoints - 1);
            const jitter = 0.08 * (1 - k * 0.5);
            next.set(
              Math.cos(a) * Math.cos(b) * reach * k +
                Math.sin(seconds * 71 + step * 5 + arc) * jitter,
              Math.sin(b) * reach * k +
                Math.cos(seconds * 83 + step * 3 + arc) * jitter,
              Math.sin(a) * Math.cos(b) * reach * k +
                Math.sin(seconds * 67 + step * 11 + arc) * jitter,
            );
            bar.lookAt(next.x - joint.x, next.y - joint.y, next.z - joint.z);
            bar.position.copy(joint);
            bar.scale.set(1, 1, joint.distanceTo(next));
            bar.updateMatrix();
            arcs.setMatrixAt(at, bar.matrix);
            at += 1;
            joint.copy(next);
          }
        }
        arcs.instanceMatrix.needsUpdate = true;
      }
      arcs.material.opacity = 0.35 + 0.65 * charge * (flicker === 1 ? 0.4 : 1);
      // Sparks and dust drawn in from all round.
      for (let k = 0; k < 2 + Math.round(4 * charge); k += 1) {
        const a = seconds * 37 + k * 2.4;
        const b = Math.sin(seconds * 23 + k * 1.7);
        push.set(
          Math.cos(a) * Math.cos(b),
          Math.sin(b),
          Math.sin(a) * Math.cos(b),
        );
        from.copy(mouth).addScaledVector(push, 1.4 + 0.4 * Math.sin(k));
        push.multiplyScalar(-(3 + 3 * charge));
        fire.emit(from, push, sprays.spark, 0.25);
        if (k % 3 === 0)
          dust.emit(from, push.multiplyScalar(0.5), sprays.smoke, 0.15);
      }
      return 0.004 + 0.014 * charge + (full ? 0.006 : 0) + flash * 0.03;
    },
  };
}
