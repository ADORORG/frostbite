import {
  AdditiveBlending,
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { PlayState } from "../../rules/types.ts";
import { blowing, pipeBeats, pipingAt, swinging } from "../beast/piping.ts";
import { ease } from "../beast/stance.ts";
import type { Hero } from "../hero.ts";
import type { Lamp } from "../lights.ts";
import { fluteLong, loadTreasures, wholeFlute } from "../treasures/load.ts";
import { fluteLight } from "../treasures/looks.ts";
import { type Particles, sprays } from "./particles.ts";

// The Dragon Flute as the dragon plays it: no paws hold it. It turns over once as it floats up to the dragon's lips, a ribbon of light wound
// about it, and swings in the air as it is played, its writing lighting from the mouthpiece to the bell with every breath; rings of sound go
// out of the bronze dragon's jaws; and notes of light wander up out of them to the ceiling.
export interface Piper {
  readonly group: Group;
  readonly lamp: Lamp;
  update(
    state: PlayState,
    alpha: number,
    time: number,
    dt: number,
    hero: Hero,
    fire: Particles,
  ): void;
}

const size = 0.56;
const noteCount = 16;
const ringCount = 4;
const gold = new Color("#ffcf6a");
const tints = ["#ffcf6a", "#7df0ff", "#ff9ae0", "#a8ffb0"].map(
  (one) => new Color(one),
);

// A quaver: its head, its stem and its tail.
const quaver = () =>
  mergeGeometries([
    new SphereGeometry(0.05, 14, 10)
      .scale(1.25, 0.85, 0.7)
      .rotateZ(0.35)
      .toNonIndexed(),
    new CylinderGeometry(0.009, 0.009, 0.19, 6)
      .translate(0.052, 0.1, 0)
      .toNonIndexed(),
    new BoxGeometry(0.07, 0.03, 0.012)
      .rotateZ(-0.6)
      .translate(0.082, 0.17, 0)
      .toNonIndexed(),
  ]);

export function createPiper(): Piper {
  const group = new Group();
  group.name = "piper";
  group.visible = false;
  const flute = new Group();
  void loadTreasures().then((treasures) => {
    const whole = wholeFlute(treasures);
    // Its mouthpiece at the group's own place, its bell away along +y.
    whole.position.y = fluteLong / 2;
    flute.add(whole);
  });
  flute.scale.setScalar(size);
  const notes = new InstancedMesh(
    quaver(),
    new MeshBasicMaterial({ toneMapped: false }),
    noteCount,
  );
  notes.frustumCulled = false;
  for (let k = 0; k < noteCount; k += 1)
    notes.setColorAt(k, tints[k % tints.length] ?? gold);
  // The ribbon of light that carries it.
  const ribbonLight = { strong: { value: 0 }, time: { value: 0 } };
  const ribbon = new Mesh(
    new TubeGeometry(
      new CatmullRomCurve3(
        Array.from({ length: 41 }, (_, k) => {
          const a = (k / 40) * Math.PI * 7;
          const wide = 0.085 + 0.05 * Math.sin((k / 40) * Math.PI);
          return new Vector3(
            Math.cos(a) * wide,
            (k / 40) * fluteLong,
            Math.sin(a) * wide,
          );
        }),
      ),
      160,
      0.006,
      5,
    ),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `
varying vec2 vAlong; uniform float time; uniform float strong;
void main() {
  float run = pow(max(0.5 + 0.5 * sin(vAlong.x * 22.0 - time * 7.0), 0.0), 3.0) + 0.7 * pow(max(0.5 + 0.5 * sin(vAlong.x * 151.0 - time * 19.0), 0.0), 9.0);
  gl_FragColor = vec4(mix(vec3(1.0, 0.78, 0.35), vec3(0.35, 0.9, 1.0), vAlong.x) * run * strong * smoothstep(0.0, 0.12, vAlong.x) * smoothstep(1.0, 0.8, vAlong.x), 1.0);
}`,
      transparent: true,
      uniforms: ribbonLight,
      vertexShader: `
varying vec2 vAlong;
void main() { vAlong = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    }),
  );
  flute.add(ribbon);
  const rings = Array.from({ length: ringCount }, () => {
    const ring = new Mesh(
      new TorusGeometry(1, 0.018, 6, 48).rotateX(Math.PI / 2),
      new MeshBasicMaterial({
        blending: AdditiveBlending,
        color: gold,
        depthWrite: false,
        transparent: true,
      }),
    );
    group.add(ring);
    return ring;
  });
  group.add(flute, notes);
  const lamp = {
    at: new Vector3(),
    colour: gold,
    flicker: 0.15,
    power: 0,
    reach: 4,
  };
  const lips = new Vector3();
  const way = new Vector3();
  const along = new Vector3(0, 0, 1);
  const bell = new Vector3();
  const push = new Vector3();
  const spot = new Vector3();
  const aside = new Vector3();
  const up = new Vector3(0, 1, 0);
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const wide = new Vector3();
  return {
    group,
    lamp,
    update(state, alpha, time, dt, hero, fire) {
      const s = pipingAt(state, alpha);
      const rig = hero.rig();
      group.visible = s !== null && rig !== null;
      lamp.power = 0;
      if (s === null || rig === null) return;
      const b = pipeBeats;
      const raised = ease((s - b.lifts) / 0.8);
      const blow = blowing(s);
      hero.mouth(lips, way);
      // Out from its lips the way it faces, swinging from side to side and up and down as it plays.
      const yaw = hero.yaw();
      aside.set(Math.cos(yaw), 0, Math.sin(yaw));
      const [round, lifted] = swinging(s, time);
      along
        .set(Math.sin(yaw + round), lifted, -Math.cos(yaw + round))
        .normalize();
      flute.position
        .copy(lips)
        .addScaledVector(way, 0.035 + 0.3 * (1 - raised))
        .addScaledVector(up, -0.4 * (1 - raised) + 0.01 * Math.sin(time * 2.7));
      flute.quaternion
        .setFromAxisAngle(aside, (1 - raised) * Math.PI * 2)
        .multiply(turn.setFromUnitVectors(up, along));
      flute.scale.setScalar(size * (0.3 + 0.7 * raised));
      ribbon.rotation.y = -time * 4;
      ribbonLight.strong.value = raised * (0.45 + 0.4 * blow);
      ribbonLight.time.value = time;
      flute.visible = raised > 0.02;
      bell.copy(flute.position).addScaledVector(along, fluteLong * size);
      // Its writing lights as the breath goes down it.
      fluteLight.value =
        s < b.plays
          ? 0.25 * raised
          : Math.min(1, 0.25 + (s - b.plays) * 0.7) * (0.75 + 0.25 * blow);
      lamp.at.copy(lips).addScaledVector(along, 0.42).addScaledVector(up, 0.1);
      lamp.power = 0.1 * raised + 0.17 * blow;
      rings.forEach((ring, k) => {
        const age = ((s - b.plays) * 0.85 + k / ringCount) % 1;
        const on = s > b.plays + (1 - k / ringCount) * 0.3 && blow > 0;
        ring.visible = on;
        ring.position.copy(bell).addScaledVector(along, 0.9 * age);
        ring.quaternion.copy(flute.quaternion);
        ring.scale.setScalar(0.05 + 0.34 * age);
        ring.material.opacity = 0.55 * (1 - age) ** 1.5;
      });
      for (let k = 0; k < noteCount; k += 1) {
        // One after another out of its jaws, winding up over the flute and back past the dragon's face, swinging as they go.
        const age = s - b.plays - 0.1 - k * 0.27;
        const here = age > 0 && age < 3;
        const a = age * 2.3 + k * 2.4;
        const out = Math.cos(a) * (0.1 + 0.15 * age);
        spot
          .copy(bell)
          .addScaledVector(aside, out)
          .addScaledVector(way, 0.1 - 0.12 * age)
          .addScaledVector(
            up,
            0.04 + 0.22 * age + 0.07 * Math.sin(age * 4 + k),
          );
        turn.setFromAxisAngle(up, Math.PI - hero.yaw() + 0.5 * Math.sin(a));
        const big = here
          ? (0.5 + 0.13 * (k % 3)) *
            ease(age / 0.3) *
            (1 - ease((age - 2.2) / 0.8))
          : 0;
        notes.setMatrixAt(k, matrix.compose(spot, turn, wide.setScalar(big)));
        if (
          here &&
          Math.floor(time * 4 + k) !== Math.floor((time - dt) * 4 + k)
        )
          fire.emit(spot, push.set(0, -0.1, 0), sprays.pixel, 0.05);
      }
      notes.instanceMatrix.needsUpdate = true;
    },
  };
}
