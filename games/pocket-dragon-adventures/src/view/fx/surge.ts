import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  type MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import { inMoment, powerMoment, surgeTicks } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import { ask } from "../../heard.ts";
import { surgeBeats } from "../beast/surge.ts";
import { ease } from "../beast/stance.ts";
import type { Hero } from "../hero.ts";
import { arcs } from "../lair/arcs.ts";
import type { Lamp } from "../lights.ts";
import { heightAt } from "../world/relief.ts";
import { type Particles, sprays } from "./particles.ts";
import { rockShape } from "./rocks.ts";
import { createGifts } from "./surge-gifts.ts";
import { splitFloor, streams, type SurgeUniforms } from "./surge-ground.ts";

// A skill grown: the power going through the dragon, seen. The floor splits and lights up under it, streams of light wind in to it, loose
// stones shake and lift and hang; its hide lights along its veins from the paws up; lightning runs off it; then all of it goes up at once
// with its roar; and it lands, and the ring of that goes out over the floor, and every stone comes down.
export interface Surge {
  readonly group: Group;
  readonly lamp: Lamp;
  // Returns how hard the camera should shake.
  update(
    state: PlayState,
    time: number,
    dt: number,
    hero: Hero,
    fire: Particles,
    dust: Particles,
  ): number;
}

export const surgeSeconds = surgeTicks / ticksPerSecond;
// How far through it is (0 to 1), or null when none plays.
export function surgeAt(state: PlayState, alpha = 0): number | null {
  if (state.moment !== powerMoment) return null;
  const t = (state.tick - state.momentAt + alpha) / ticksPerSecond;
  return t < surgeSeconds ? t / surgeSeconds : null;
}
// The same, but kept at its end for as long as its words are still up; and for how many seconds they have been since.
export function surgeHeld(
  state: PlayState,
  alpha = 0,
): { readonly t: number; readonly held: number } | null {
  if (state.moment !== powerMoment || !inMoment(state)) return null;
  const t = (state.tick - state.momentAt + alpha) / ticksPerSecond;
  return {
    held: Math.max(0, t - surgeSeconds),
    t: Math.min(1, t / surgeSeconds),
  };
}

// Its colour: its wings gold, its speed the blue of lightning, its eyes violet.
const tints = [
  new Color("#ff9d2a"),
  new Color("#2f9bff"),
  new Color("#a04dff"),
] as const;
const stones = 34;
const chance = (n: number): number => {
  const s = Math.sin(n * 57.31 + 4.7) * 43758.5453;
  return s - Math.floor(s);
};

export function createSurge(stone: MeshStandardMaterial): Surge {
  const group = new Group();
  group.name = "surge";
  group.visible = false;
  const uniforms: SurgeUniforms = {
    clock: { value: 0 },
    heat: { value: 0 },
    inward: { value: 0 },
    ring: { value: 0 },
    ringing: { value: 0 },
    rising: { value: 0 },
    split: { value: 0 },
    tint: { value: new Color() },
  };
  const floor = splitFloor(uniforms);
  const material = stone.clone();
  material.color = new Color("#8a857b");
  const lumps = new InstancedMesh(rockShape(1, 3, 0.2), material, stones);
  lumps.castShadow = true;
  lumps.frustumCulled = false;
  const bolts = arcs(
    Array.from({ length: 11 }, (_, k) => {
      const a = k * 2.399;
      const r = 0.9 + 1.2 * chance(k);
      return {
        from: new Vector3(
          Math.cos(a) * 0.22,
          0.55 + 0.4 * chance(k + 9),
          Math.sin(a) * 0.22,
        ),
        often: 0.42,
        to: new Vector3(Math.cos(a) * r, 0.02, Math.sin(a) * r),
        wild: 0.16,
      };
    }),
    "0.16, 0.44, 1.0",
    0.42,
  );
  bolts.scale.setScalar(0.8);
  const gifts = createGifts(uniforms);
  group.add(floor.mesh, streams(uniforms), lumps, bolts, gifts.group);
  const lamp = {
    at: new Vector3(),
    colour: new Color(),
    flicker: 0.25,
    power: 0,
    reach: 9,
  };
  const spot = new Vector3();
  const push = new Vector3();
  const size = new Vector3();
  const axis = new Vector3();
  const turn = new Quaternion();
  const matrix = new Matrix4();
  let began = -1;
  let slammed = false;
  let after = 9;
  const rest = (hero: Hero): void => {
    const rig = hero.rig();
    if (rig !== null) rig.holo.powerOn.value = 0;
    lamp.power = 0;
    group.visible = false;
  };
  const strew = (t: number, time: number): void => {
    const { burst, gather, slam } = surgeBeats;
    for (let k = 0; k < stones; k += 1) {
      const a = k * 2.399 + chance(k);
      const r = 0.6 + 2 * Math.sqrt(chance(k + 40));
      const big = 0.025 + 0.055 * chance(k + 80) ** 2;
      // It rattles where it lies, comes up, turns over slowly, and drops when the dragon does.
      const lifts = gather + (burst - gather) * (0.35 + 0.6 * chance(k + 7));
      const up = ease((t - lifts) / 0.17) * (0.3 + 1.3 * chance(k + 21));
      const drop = Math.max(0, (t - slam + 0.01) / 0.05);
      const high = Math.max(0, up * (1 - drop * drop));
      const rattle =
        t > gather && high < 0.02
          ? 0.012 * Math.abs(Math.sin(time * 40 + k)) * (1 - ease(drop))
          : 0;
      const flung = 0.35 * ease((t - slam) / 0.06);
      spot.set(
        group.position.x + Math.cos(a) * (r + flung),
        0,
        group.position.z + Math.sin(a) * (r + flung),
      );
      const low = heightAt(spot.x, spot.z) + big * 0.5;
      spot.sub(group.position).setY(low + high + rattle);
      spot.y += 0.05 * Math.sin(time * 1.8 + k) * Math.min(1, high * 3);
      axis.set(chance(k + 2) - 0.5, chance(k + 3) - 0.5, 1).normalize();
      turn.setFromAxisAngle(axis, k + high * 4 + flung * 5);
      // They come out of the splitting floor, and are gone with it.
      const shown = ease((t - gather) / 0.06) * (1 - ease((t - 0.93) / 0.07));
      lumps.setMatrixAt(
        k,
        matrix.compose(spot, turn, size.setScalar(big * shown)),
      );
    }
    lumps.instanceMatrix.needsUpdate = true;
  };
  return {
    group,
    lamp,
    update(state, time, dt, hero, fire, dust) {
      const t = surgeAt(state);
      if (t === null) {
        if (group.visible) rest(hero);
        return 0;
      }
      const { burst, gather, slam } = surgeBeats;
      const tint = tints[state.grew] ?? tints[0];
      if (state.momentAt !== began) {
        began = state.momentAt;
        slammed = false;
        after = 9;
        group.position.copy(hero.at);
        floor.lay(hero.at);
        uniforms.tint.value.copy(tint);
        lamp.colour.copy(tint);
      }
      group.visible = true;
      const building = ease((t - gather) / (burst - gather));
      const out = ease((t - burst) / 0.03);
      const going = 1 - ease((t - 0.86) / 0.13);
      if (t >= slam && !slammed) {
        slammed = true;
        after = 0;
        ask("slam");
        for (let k = 0; k < 22; k += 1) {
          const a = (k / 22) * Math.PI * 2;
          push.set(Math.cos(a), 0.12, Math.sin(a));
          spot.copy(group.position).addScaledVector(push, 0.4).setY(0.1);
          dust.emit(spot, push.multiplyScalar(3.4), sprays.dust, 0.3);
          if (k % 2 === 0)
            fire.emit(
              spot,
              push.multiplyScalar(1.3).setY(2.2),
              sprays.ember,
              1,
            );
        }
      }
      after += dt;
      const landed = slammed ? Math.exp(-after * 3.2) : 0;
      uniforms.clock.value = time;
      uniforms.split.value = 0.62 * building + 0.38 * out;
      uniforms.heat.value =
        (0.3 * building + 0.25 * out + 0.5 * landed) * going +
        0.5 * Math.exp(-Math.abs(t - burst) * 60);
      uniforms.inward.value = building * (1 - out) * 0.9;
      uniforms.rising.value = 0.62 * out * (1 - ease((t - slam + 0.05) / 0.05));
      uniforms.ring.value = slammed ? 0.2 + 5.2 * after : 0;
      uniforms.ringing.value = landed * 0.9;
      strew(t, time);
      // Each skill has its own: lightning for its speed, wings of flame, blazing eyes.
      bolts.visible = state.grew === 1 && t > gather + 0.05 && t < slam + 0.07;
      const held = out * (1 - ease((t - slam - 0.02) / 0.1));
      gifts.update(
        hero,
        state.grew === 0 ? held : 0,
        0.5 + 0.5 * Math.sin((t - burst) * 38),
        state.grew === 2 ? held : 0,
      );
      const rig = hero.rig();
      if (rig !== null) {
        rig.holo.powerTint.value.copy(tint);
        rig.holo.powerOn.value =
          (0.2 * building + 0.1 * out + 0.22 * landed) * going;
        rig.holo.powerUp.value =
          1.5 * ease((t - gather) / (burst - gather)) ** 1.4 + 3 * out;
      }
      lamp.at.copy(hero.at).setY(0.12);
      lamp.power = (4 * building + 2 * out + 9 * landed) * going;
      // Sparks and flame going up with it.
      if (t > burst && t < slam)
        for (let k = 0; k < 3; k += 1) {
          const a = time * 9 + k * 2.1;
          spot
            .copy(group.position)
            .add(push.set(Math.cos(a) * 0.55, 0.05, Math.sin(a) * 0.55));
          fire.emit(
            spot,
            push.set(-Math.sin(a) * 1.1, 3.4, Math.cos(a) * 1.1),
            sprays.ember,
            0.8,
          );
        }
      return (
        0.02 * building * (1 - out) +
        0.028 * uniforms.rising.value +
        0.13 * landed
      );
    },
  };
}
