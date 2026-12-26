import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Mesh,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import { novaReach, novaSlam, novaTicks } from "../../rules/constants.ts";
import { plasmaMotes } from "../../rules/level.ts";
import { moteTaken } from "../../rules/plasma.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Lamp } from "../lights.ts";
import type { Glows } from "./glow.ts";
import { type Particles, sprays } from "./particles.ts";
import { ringFragment, shellFragment, shellVertex } from "./plasma-shaders.ts";
import { overGround } from "../world/relief.ts";

// The plasma, seen: motes hanging in the air like glowing pollen, bobbing and drifting toward the dragon as it nears, then streaking into
// its chest when gathered. And the nova: a swirl of plasma winding in around the dragon as it rears, then, as it slams down, a ring of
// light racing out across the floor to the blast's reach, a dome of light, a flash that lights the room, and a spray of sparks.
export interface PlasmaView {
  readonly group: Group;
  readonly lamp: Lamp;
  // Writes the glows from `start` and returns how many; `shake` is how hard the camera should shake this frame.
  update(
    state: PlayState,
    alpha: number,
    time: number,
    hero: Vector3,
    glows: Glows,
    start: number,
    particles: Particles,
  ): number;
  shake(): number;
}

// Seconds since the nova began (a large number when there is none).
export const novaSince = (state: PlayState, alpha: number): number =>
  state.nova > 0 ? (novaTicks - state.nova + alpha) / 30 : 99;

interface Flight {
  readonly from: Vector3;
  born: number;
}

const core = new Color("#e8feff");
const halo = new Color("#46e6ff");
const deep = new Color("#1fb8ff");
const flightSeconds = 0.32;
const burstSpray = { ...sprays.pixel, life: 0.42, rise: -1.5, size: 0.045 };
const seen = 26;
const spot = new Vector3();
const chest = new Vector3();
const push = new Vector3();

export function createPlasma(budget: number): PlasmaView {
  const group = new Group();
  const ringAge = { value: 1 };
  const shellAge = { value: 1 };
  const clock = { value: 0 };
  const ringMaterial = new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: ringFragment,
    side: DoubleSide,
    transparent: true,
    uniforms: { age: ringAge, time: clock },
    vertexShader: shellVertex,
  });
  const ring = new Mesh(new RingGeometry(0.02, 1, 96, 1), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  const shellMaterial = new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: shellFragment,
    transparent: true,
    uniforms: { age: shellAge, time: clock },
    vertexShader: shellVertex,
  });
  const shell = new Mesh(
    new SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    shellMaterial,
  );
  shell.visible = false;
  group.add(ring, shell);
  const lamp = {
    at: new Vector3(),
    colour: new Color("#7ff4ff"),
    flicker: 0,
    power: 0,
    reach: 12,
  };
  const flights: Flight[] = [];
  let lastMotes: readonly number[] | null = null;
  let lastNova = 0;
  let slamAt = -99;
  let shaking = 0;
  return {
    group,
    lamp,
    shake: () => shaking,
    update(state, alpha, time, hero, glows, start, particles) {
      let glow = start;
      const put = (at: Vector3, size: number, colour: Color, power: number) => {
        if (glow - start >= budget) return;
        glows.set(glow, at, size, colour, power, 0);
        glow += 1;
      };
      chest.copy(hero).setY(hero.y + 0.62);
      // A new run starts with no mote taken: forget the old one's.
      const fresh =
        lastMotes === null || state.motes.every((word) => word === 0);
      plasmaMotes.forEach((mote, index) => {
        const taken = moteTaken(state.motes, index);
        spot.set(
          mote.x / 1000 + Math.sin(time * 0.9 + index * 1.7) * 0.05,
          0.52 + Math.sin(time * 2.1 + index) * 0.07,
          mote.z / 1000 + Math.cos(time * 0.8 + index * 2.3) * 0.05,
        );
        if (taken) {
          if (!fresh && lastMotes !== null && !moteTaken(lastMotes, index)) {
            flights.push({ born: time, from: spot.clone() });
            // It pops: a shell of droplets thrown out all round.
            for (let k = 0; k < 14; k += 1) {
              const up = 1 - ((k + 0.5) / 14) * 2;
              const out = Math.sqrt(1 - up * up);
              particles.emit(
                spot,
                push
                  .set(Math.cos(k * 2.4) * out, up, Math.sin(k * 2.4) * out)
                  .multiplyScalar(2.3),
                burstSpray,
                0.02,
              );
            }
          }
          return;
        }
        const away = spot.distanceTo(hero);
        if (away > seen) return;
        // Within two metres they lean toward the dragon, as if it draws them.
        const pull = Math.max(0, 1 - away / 2) * 0.35;
        spot.lerp(chest, pull);
        const twinkle = 0.8 + Math.sin(time * 7 + index * 3.1) * 0.2;
        put(spot, 0.065, core, 1.5 * twinkle);
        put(spot, 0.22, halo, 0.3 + pull * 0.5);
      });
      lastMotes = state.motes;
      // Gathered motes streak into the dragon's chest and burst there.
      for (let i = flights.length - 1; i >= 0; i -= 1) {
        const flight = flights[i];
        if (flight === undefined) continue;
        const t = (time - flight.born) / flightSeconds;
        if (t >= 1 || t < 0) {
          flights.splice(i, 1);
          if (t >= 1)
            for (let k = 0; k < 5; k += 1)
              particles.emit(
                chest,
                push.set(Math.sin(k * 2.4), 0.8, Math.cos(k * 2.4)),
                sprays.pixel,
                0.1,
              );
          continue;
        }
        const e = t * t * (3 - 2 * t);
        spot.lerpVectors(flight.from, chest, e);
        spot.y += Math.sin(t * Math.PI) * 0.35;
        put(spot, 0.075, core, 1.4);
        put(spot, 0.2, halo, 0.5 * (1 - t));
        // The flash and the ring of it going out where it popped.
        const pop = (time - flight.born) / 0.2;
        if (pop < 1) {
          put(flight.from, 0.2 + 0.75 * pop, core, 0.85 * (1 - pop) ** 2);
          for (let k = 0; k < 6; k += 1) {
            const round = k * 1.047 + 0.4;
            spot
              .set(Math.cos(round), Math.sin(round), Math.sin(round * 2) * 0.4)
              .multiplyScalar(0.34 * Math.sqrt(pop))
              .add(flight.from);
            put(spot, 0.06, halo, 1.2 * (1 - pop));
          }
        }
      }
      // The nova: plasma winding in while the dragon rears, then the slam.
      const since = novaSince(state, alpha);
      const charging = state.nova > novaSlam;
      if (state.nova > 0 && state.nova <= novaSlam && lastNova > novaSlam) {
        slamAt = time;
        for (let k = 0; k < 32; k += 1) {
          const a = (k / 32) * Math.PI * 2;
          push.set(Math.cos(a) * 7, 1.2 + (k % 3) * 0.8, Math.sin(a) * 7);
          spot.set(
            hero.x + Math.cos(a) * 0.8,
            0.25,
            hero.z + Math.sin(a) * 0.8,
          );
          particles.emit(spot, push, sprays.pixel, 0.2);
        }
      }
      lastNova = state.nova;
      if (charging) {
        const t = Math.min(1, since / ((novaTicks - novaSlam) / 30));
        for (let k = 0; k < 18; k += 1) {
          const a = time * 6 + (k / 18) * Math.PI * 2;
          const r = 1.7 - t * 1.1 + Math.sin(k * 1.3) * 0.12;
          spot.set(
            hero.x + Math.cos(a) * r,
            0.2 + t * 0.9 + ((k * 7) % 5) * 0.08,
            hero.z + Math.sin(a) * r,
          );
          put(spot, 0.12, core, 0.6 + t);
          if (k % 3 === 0) put(spot, 0.4, deep, 0.25 * t);
        }
        put(chest, 1 + t * 0.4, halo, 0.08 + t * 0.14);
      }
      const age = time - slamAt;
      const blasting = age >= 0 && age < 0.9;
      ring.visible = blasting;
      shell.visible = blasting && age < 0.5;
      shaking = blasting ? 0.09 * Math.exp(-age * 7) : 0;
      if (blasting) {
        const reach =
          (novaReach / 1000) * (1 - (1 - Math.min(1, age / 0.55)) ** 3);
        ring.position.set(hero.x, overGround, hero.z);
        ring.scale.setScalar(Math.max(0.01, reach));
        shell.position.set(hero.x, 0, hero.z);
        shell.scale.set(reach * 0.8, reach * 0.45, reach * 0.8);
        ringAge.value = age / 0.9;
        shellAge.value = age / 0.5;
        clock.value = time;
      }
      lamp.at.copy(hero).setY(hero.y + 1.8);
      lamp.power = charging
        ? 2 + 5 * Math.min(1, since / 0.77)
        : blasting
          ? 16 * Math.exp(-age * 6)
          : 0;
      return glow - start;
    },
  };
}
