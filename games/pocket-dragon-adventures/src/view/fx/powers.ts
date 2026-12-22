import { Color, Vector3 } from "three";

import { blastFull, leapStep } from "../../rules/constants.ts";
import { firstTrap, firstVine } from "../../rules/fire.ts";
import { slide } from "../../rules/move.ts";
import { flightOf, type Lock, lockOn } from "../../rules/powers.ts";
import type { PlayState } from "../../rules/types.ts";
import { solids } from "../../rules/world.ts";
import type { Hero } from "../hero.ts";
import type { Lamp } from "../lights.ts";
import type { Glows } from "./glow.ts";
import { type Particles, sprays } from "./particles.ts";
import { overGround } from "../world/relief.ts";

// The dragon's powers drawn: a ring of light turning round whatever it has locked on to (tighter and brighter as the blast charges); the
// charge gathering as a white-hot ball at its mouth with sparks spiralling in; the bolt itself, a fireball trailing flame from its mouth
// to where it bursts; the burst, a flash of flame, cinders and smoke that shakes the camera; and in dragon vision, a ring on the ground
// where a hop would land it.
export interface Powers {
  // Writes its glows from `from` (returning how many) and says how hard to shake the camera.
  update(
    state: PlayState,
    alpha: number,
    seconds: number,
    dt: number,
    hero: Hero,
    glows: Glows,
    from: number,
    fire: Particles,
    dust: Particles,
  ): { readonly glows: number; readonly shake: number };
  readonly lamp: Lamp;
}

const lockColour = new Color("#ffd27a");
const hotColour = new Color("#ffa23a");
const flameColour = new Color("#ff8a2a");
const leapColour = new Color("#9fd8ff");
const mouth = new Vector3();
const way = new Vector3();
const spot = new Vector3();
const push = new Vector3();

// How high over the floor each kind of thing is locked on to: a brazier's bowl, the middle of a vine curtain, a rune on the wall, the
// cracks of a cracked wall, a banana's middle.
function heightOf(kind: Lock["kind"], index: number): number {
  if (kind === "rock") return 0.08;
  if (kind === "banana") return 0.3;
  if (kind === "wall") return 1.2;
  return index < firstVine ? 1.05 : index < firstTrap ? 1.5 : 1.75;
}

export function createPowers(): Powers {
  const lamp = {
    at: new Vector3(),
    colour: new Color("#ff9a3a"),
    flicker: 0.6,
    power: 0,
    reach: 9,
  };
  const start = new Vector3();
  let boltKey = "";
  let launched = 0;
  const target = new Vector3();
  let shake = 0;
  let flash = 0;
  return {
    lamp,
    update(state, alpha, seconds, dt, hero, glows, from, fire, dust) {
      let count = from;
      const put = (
        at: Vector3,
        size: number,
        colour: Color,
        power: number,
        kind: 0 | 1,
      ): void => {
        glows.set(count, at, size, colour, power, kind);
        count += 1;
      };
      hero.mouth(mouth, way);
      const charge = state.charging ? state.charge / blastFull : 0;
      // What it has locked on to.
      const lock = state.ended ? null : lockOn(state);
      if (lock !== null) {
        const centre = spot.set(
          lock.where.x / 1000,
          heightOf(lock.kind, lock.index),
          lock.where.z / 1000,
        );
        const radius = 0.55 - 0.25 * charge;
        for (let k = 0; k < 10; k += 1) {
          const a = seconds * (1.5 + 3 * charge) + (k / 10) * Math.PI * 2;
          push.set(
            centre.x + Math.cos(a) * radius,
            centre.y + Math.sin(a) * radius * 0.6,
            centre.z + Math.sin(a) * radius,
          );
          put(push, 0.09, lockColour, 0.5 + charge, 0);
        }
      }
      // The charge at its mouth.
      if (charge > 0) {
        put(mouth, 0.1 + 0.22 * charge, hotColour, 0.45 + 0.5 * charge, 1);
        push
          .set(
            Math.sin(seconds * 19),
            Math.cos(seconds * 23),
            Math.sin(seconds * 17),
          )
          .multiplyScalar(-1.2);
        fire.emit(
          spot.copy(mouth).sub(push.clone().multiplyScalar(0.3)),
          push,
          sprays.spark,
          overGround,
        );
      }
      // The bolt in flight, and its burst.
      const bolt = state.bolt;
      const key =
        bolt === null
          ? ""
          : `${String(bolt.lands)}:${String(bolt.x)}:${String(bolt.z)}`;
      if (key !== boltKey) {
        if (bolt !== null) {
          start.copy(mouth);
          launched = state.tick;
          target.set(bolt.x / 1000, 0.9, bolt.z / 1000);
        } else if (boltKey !== "") {
          // The burst.
          for (let k = 0; k < 36; k += 1) {
            const a = (k / 36) * Math.PI * 2;
            push.set(Math.cos(a) * 4, 2 + (k % 5), Math.sin(a) * 4);
            fire.emit(
              target,
              push,
              k % 3 === 0 ? sprays.cinder : sprays.breath,
              0.5,
            );
          }
          for (let k = 0; k < 6; k += 1)
            dust.emit(
              target,
              push.set(Math.sin(k) * 0.6, 1, Math.cos(k) * 0.6),
              sprays.smoke,
              0.6,
            );
          shake = 0.07;
          flash = 1;
        }
        boltKey = key;
      }
      if (bolt !== null) {
        const span = Math.max(1, bolt.lands - launched);
        const k = Math.min(1, (state.tick + alpha - launched) / span);
        spot.lerpVectors(start, target, k);
        spot.y += Math.sin(k * Math.PI) * 0.6;
        put(spot, 0.32, hotColour, 0.7, 1);
        put(spot, 0.7, flameColour, 0.3, 0);
        fire.emit(spot, push.set(0, 0.6, 0), sprays.breath, 0.15);
        fire.emit(spot, push.set(0, 1.2, 0), sprays.cinder, 0.1);
        dust.emit(spot, push.set(0, 0.5, 0), sprays.smoke, 0.1);
        lamp.at.copy(spot);
      } else lamp.at.copy(target);
      lamp.power = 9 * Math.max(flash, bolt === null ? 0 : 0.5);
      flash *= Math.exp(-4 * dt);
      shake *= Math.exp(-7 * dt);
      // In dragon vision, where a hop would land it.
      if (state.vision > 0 && state.airborne === 0 && !state.ended) {
        const heading = state.way >= 0 ? state.way : state.facing;
        const blocking = solids(state);
        let point = { x: state.x, z: state.z };
        for (let tick = 0; tick < flightOf(state); tick += 1)
          point = slide(point, heading, leapStep, blocking);
        for (let k = 0; k < 12; k += 1) {
          const a = seconds * 2 + (k / 12) * Math.PI * 2;
          push.set(
            point.x / 1000 + Math.cos(a) * 0.45,
            overGround,
            point.z / 1000 + Math.sin(a) * 0.45,
          );
          put(push, 0.08, leapColour, 0.9, 0);
        }
      }
      return { glows: count - from, shake };
    },
  };
}
