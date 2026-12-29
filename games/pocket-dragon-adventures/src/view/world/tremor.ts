import {
  InstancedMesh,
  type Material,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";

import { countOf } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { aftershock } from "../../quakes.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { rockShape } from "../fx/rocks.ts";

// The Depths shaking as each egg is lifted: the ground shudders, the walls round the dragon crack and spill dust, and stones break from
// the vault overhead and come down about it, bouncing once and settling as rubble before they sink into the dust. It is only seen: what
// gets harder with each egg is in the rules (every hit takes more), and these stones never stand in the dragon's way. The second shock is
// longer and heavier than the first, and between them come the aftershocks (`quakes.ts`).
export interface Tremor {
  readonly mesh: InstancedMesh;
  // Moves the stones on; returns how hard the camera should shake.
  update(
    state: PlayState,
    dt: number,
    at: Vector3,
    dust: Particles,
    // Where the camera is: no stone is drawn right in front of the lens.
    eye?: Vector3,
  ): number;
}

interface Stone {
  readonly at: Vector3;
  readonly velocity: Vector3;
  readonly spin: Vector3;
  readonly turn: Quaternion;
  size: number;
  age: number;
  landed: number;
}

const count = 46;
const settle = 7;
const hidden = new Matrix4().makeScale(0, 0, 0);
const place = new Matrix4();
const scale = new Vector3();
const spin = new Quaternion();
const puff = new Vector3();
const spot = new Vector3();

export function createTremor(material: Material): Tremor {
  const mesh = new InstancedMesh(rockShape(0.15), material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  for (let i = 0; i < count; i += 1) mesh.setMatrixAt(i, hidden);
  const stones: Stone[] = [];
  let eggs = -1;
  let shaking = 0;
  let hard = 0;
  let last: PlayState | null = null;
  let seed = 1;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return {
    mesh,
    update(state, dt, at, dust, eye) {
      const held = countOf(state.eggs);
      // A fresh run starts quiet; each egg taken after that brings the vault down.
      if (state.tick === 0 || eggs < 0 || held < eggs) eggs = held;
      const shock = held > eggs;
      const after = last !== null && aftershock(last, state) !== null;
      last = state;
      if (shock || after) {
        eggs = held;
        // How long and how hard: an egg's own shock, and worse for the second; an aftershock is a third of it.
        shaking = shock ? 3.4 + held * 0.8 : 1 + held * 0.3;
        hard = (0.018 + 0.014 * held) * (shock ? 1 : 0.6);
        stones.length = 0;
        const falling = shock ? 22 + held * 12 : 6 + held * 5;
        for (let i = 0; i < Math.min(count, falling); i += 1) {
          const a = random() * Math.PI * 2;
          const r = 1.1 + random() * 3.4;
          stones.push({
            age: -random() * (shock ? 3 : 0.8),
            at: new Vector3(
              at.x + Math.cos(a) * r,
              3.4 + random() * 1.2,
              at.z + Math.sin(a) * r,
            ),
            landed: 0,
            size: 0.4 + random() * random() * (1 + held * 0.55),
            spin: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
              .normalize()
              .multiplyScalar(4 + random() * 6),
            turn: new Quaternion(),
            velocity: new Vector3(
              (random() - 0.5) * 0.6,
              0,
              (random() - 0.5) * 0.6,
            ),
          });
        }
        // Dust spilling from the cracked walls all round.
        for (let k = 0; k < 14; k += 1) {
          const a = (k / 14) * Math.PI * 2;
          spot.set(
            at.x + Math.cos(a) * 4,
            1 + random() * 1.6,
            at.z + Math.sin(a) * 4,
          );
          dust.emit(
            spot,
            puff.set(-Math.cos(a) * 0.6, 0.3, -Math.sin(a) * 0.6),
            sprays.dust,
            0.6,
          );
        }
      }
      stones.forEach((stone, i) => {
        stone.age += dt;
        if (stone.age < 0) {
          mesh.setMatrixAt(i, hidden);
          return;
        }
        if (stone.landed < 2) {
          stone.velocity.y -= 9.8 * dt;
          stone.at.addScaledVector(stone.velocity, dt);
          const floor = 0.13 * stone.size;
          if (stone.at.y <= floor) {
            stone.at.y = floor;
            stone.landed += 1;
            stone.velocity.multiplyScalar(0.35);
            stone.velocity.y = stone.landed === 1 ? 1.6 : 0;
            if (stone.landed === 1)
              dust.emit(stone.at, puff.set(0, 0.5, 0), sprays.dust, 0.25);
          }
          spin.setFromAxisAngle(
            spot.copy(stone.spin).normalize(),
            stone.spin.length() * dt,
          );
          stone.turn.premultiply(spin);
        }
        // Settled stones sink into the dust after a while.
        const sink = Math.max(0, stone.age - settle);
        const inFace =
          eye !== undefined &&
          stone.at.distanceTo(eye) < 0.75 + stone.size * 0.2;
        const size = inFace ? 0 : stone.size * Math.max(0, 1 - sink);
        mesh.setMatrixAt(
          i,
          size > 0
            ? place.compose(
                spot.copy(stone.at).setY(stone.at.y - sink * 0.2),
                stone.turn,
                scale.setScalar(size),
              )
            : hidden,
        );
      });
      mesh.instanceMatrix.needsUpdate = true;
      shaking = Math.max(0, shaking - dt);
      // Dust sifting down from the vault for as long as it shakes.
      if (shaking > 0 && random() < 0.5) {
        const a = random() * Math.PI * 2;
        const r = 0.6 + random() * 3;
        spot.set(at.x + Math.cos(a) * r, 3.2, at.z + Math.sin(a) * r);
        dust.emit(spot, puff.set(0, -1.6, 0), sprays.dust, 0.3);
      }
      return hard * Math.min(1, shaking);
    },
  };
}
