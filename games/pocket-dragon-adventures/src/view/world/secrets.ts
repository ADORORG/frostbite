import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { type RoomId, roomIds } from "../../rules/level.ts";
import { scrolls } from "../../rules/secrets.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { smooth } from "../paint.ts";
import { createDebris } from "./debris.ts";
import { faultThrough } from "./fault.ts";
import { heights, type Stretch, stretchesOf } from "./halls.ts";
import { ivyOver } from "./ivy.ts";
import { surfacing } from "./stone.ts";
import { reliefWall } from "./walling.ts";

// The Depths' secrets drawn: each weak wall is the hall's own rock with a fault through it, light of every colour running in its cracks,
// and when it breaks it comes down as heavy pieces of rock, in a burst of dust, that can be pushed about (`debris.ts`); each clue
// scroll is a rolled parchment on wooden rollers, floating and turning in a warm light until it is picked up, when it shrinks away in a
// spray of sparks.
export interface Secrets {
  readonly group: Group;
  // Moves everything on; returns how hard the ground shakes.
  update(
    state: PlayState,
    time: number,
    dt: number,
    fire: Particles,
    dust: Particles,
  ): number;
}

const metres = (mm: number): number => mm / 1000;
// The stretch of hall wall each weak wall fills: the way into its nook, as seen from the hall.
const nooks: readonly RoomId[] = ["beamNook", "cryptNook", "shrineNook"];
export function weakWalls(): readonly (Stretch & { height: number })[] {
  return nooks.map((nook) => {
    const found = roomIds
      .flatMap((id) => (id === nook ? [] : stretchesOf(id)))
      .find((stretch) => stretch.opening === nook);
    if (found === undefined) throw new Error(`no way into ${nook}`);
    return { ...found, height: heights[nook] };
  });
}

// How near the dragon is to a wall's middle: 0 far off, 1 at its foot.
const closeTo = (state: PlayState, at: Vector3): number =>
  1 - smooth(1.8, 11, Math.hypot(state.x / 1000 - at.x, state.z / 1000 - at.z));

export function buildSecrets(stone: MeshStandardMaterial): Secrets {
  const group = new Group();
  group.name = "secrets";
  const debris = createDebris(stone);
  group.add(debris.mesh);
  // Whole, each is the hall's own wall run through by a fault, with ivy hanging over its edges.
  const hall = new MeshStandardMaterial({ ...surfacing("wall") });
  const leaves = new MeshStandardMaterial({
    roughness: 0.72,
    side: DoubleSide,
    vertexColors: true,
  });
  const whole = weakWalls().map(({ a, b, height, out }, wall) => {
    const from = new Vector3(metres(a[0]), 0, metres(a[1]));
    const to = new Vector3(metres(b[0]), 0, metres(b[1]));
    const at = from.clone().lerp(to, 0.5).setY(1.3);
    const fault = faultThrough(hall, at, out[0] === 0);
    const face = new Mesh(
      reliefWall({ a, b, bottom: 0, out, top: height }, 0.125),
      fault.material,
    );
    face.receiveShadow = true;
    const ivy = new Mesh(
      ivyOver(from, to, new Vector3(-out[0], 0, -out[1]), height, wall + 1),
      leaves,
    );
    ivy.castShadow = true;
    const standing = new Group();
    standing.add(face, ivy);
    group.add(standing);
    return { at, fault, standing };
  });
  // The scrolls: parchment on two wooden rollers.
  const parchment = new MeshStandardMaterial({
    color: "#efe2bf",
    emissive: new Color("#ffcf7a"),
    emissiveIntensity: 0.35,
    roughness: 0.85,
  });
  const wood = new MeshStandardMaterial({ color: "#6b4424", roughness: 0.7 });
  const scrollMeshes = scrolls.map((spot) => {
    const roll = new Group();
    const paper = new Mesh(
      new CylinderGeometry(0.06, 0.06, 0.34, 14).rotateZ(Math.PI / 2),
      parchment,
    );
    const knobs = new Mesh(
      mergeGeometries([
        new SphereGeometry(0.035, 8, 6).translate(0.2, 0, 0),
        new SphereGeometry(0.035, 8, 6).translate(-0.2, 0, 0),
        new CylinderGeometry(0.015, 0.015, 0.44, 6).rotateZ(Math.PI / 2),
      ]) ?? new BufferGeometry(),
      wood,
    );
    roll.add(paper, knobs);
    roll.position.set(metres(spot.x), 0.6, metres(spot.z));
    group.add(roll);
    return roll;
  });
  const takenAt = scrolls.map(() => Number.NaN);
  let first = true;
  const scale = new Vector3();
  return {
    group,
    update(state, time, dt, fire, dust) {
      for (const [wall, { at, fault }] of whole.entries()) {
        if (has(state.broken, wall)) continue;
        const close = closeTo(state, at);
        fault.time.value += dt * (0.7 + 1.1 * close);
        fault.power.value = state.vision > 0 ? 1.6 : 0.3 + 0.95 * close;
      }
      whole.forEach(({ standing }, wall) => {
        standing.visible = !has(state.broken, wall);
      });
      const shake = debris.update(state, time, dt, dust, first);
      // The scrolls float and turn, and go when picked up.
      scrollMeshes.forEach((roll, index) => {
        const taken = has(state.scrolls, index);
        if (!taken) {
          takenAt[index] = Number.NaN;
          roll.visible = true;
          roll.scale.setScalar(1);
          roll.position.y = 0.6 + 0.08 * Math.sin(time * 1.8 + index);
          roll.rotation.set(0, time * 0.9 + index, 0.15);
          return;
        }
        if (Number.isNaN(takenAt[index] ?? 0)) {
          takenAt[index] = first ? time - 9 : time;
          if (!first)
            for (let k = 0; k < 10; k += 1)
              fire.emit(
                roll.position,
                scale.set(Math.sin(k) * 1.2, 1.5, Math.cos(k) * 1.2),
                sprays.spark,
                0.1,
              );
        }
        const gone = Math.min(1, (time - (takenAt[index] ?? 0)) / 0.4);
        roll.scale.setScalar(Math.max(0.001, 1 - gone));
        roll.visible = gone < 1;
      });
      first = false;
      return shake;
    },
  };
}
