import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { PlayState } from "../../rules/types.ts";
import { blowing, pipeBeats, pipingAt } from "../beast/piping.ts";
import { ease } from "../beast/stance.ts";
import type { Hero } from "../hero.ts";
import type { Lamp } from "../lights.ts";
import { fluteLong, loadTreasures, wholeFlute } from "../treasures/load.ts";
import { fluteLight } from "../treasures/looks.ts";
import { type Particles, sprays } from "./particles.ts";

// The Dragon Flute in the dragon's own paws as it plays it: from its lips along through both of them, its writing lighting from the
// mouthpiece to the bell with every breath; rings of sound going out of the bronze dragon's jaws; and notes of light wandering up out of
// them to the ceiling.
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
  const left = new Vector3();
  const right = new Vector3();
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
      rig.bones.frontLowL.getWorldPosition(left);
      rig.bones.frontLowR.getWorldPosition(right);
      // From its lips through the middle of its two paws; before they are up, straight ahead and down.
      along.copy(left).add(right).multiplyScalar(0.5).sub(lips).normalize();
      along.lerp(way, 0.2).normalize();
      flute.position
        .copy(lips)
        .addScaledVector(way, 0.02)
        .addScaledVector(up, -0.35 * (1 - raised));
      flute.quaternion.setFromUnitVectors(up, along);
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
        // One after another out of its jaws, winding up either side of the dragon and away behind it, clear of the picture's middle.
        const age = s - b.plays - 0.1 - k * 0.27;
        const here = age > 0 && age < 3;
        const a = age * 2.3 + k * 2.4;
        const out = Math.cos(a) * (0.16 + 0.17 * age);
        aside.set(Math.cos(hero.yaw()), 0, Math.sin(hero.yaw()));
        spot
          .copy(bell)
          .addScaledVector(aside, out)
          .addScaledVector(way, 0.1 - 0.16 * age)
          .addScaledVector(up, 0.4 * age);
        turn.setFromAxisAngle(up, Math.PI - hero.yaw() + 0.5 * Math.sin(a));
        const big = here
          ? 0.62 * ease(age / 0.3) * (1 - ease((age - 2.2) / 0.8))
          : 0;
        notes.setMatrixAt(k, matrix.compose(spot, turn, wide.setScalar(big)));
        if (
          here &&
          Math.floor(time * 9 + k) !== Math.floor((time - dt) * 9 + k)
        )
          fire.emit(spot, push.set(0, -0.1, 0), sprays.pixel, 0.12);
      }
      notes.instanceMatrix.needsUpdate = true;
    },
  };
}
