import { Color, Vector3 } from "three";

import { jetPhase, laserPhase } from "../../rules/hazards.ts";
import { cracks, runMiddle, spawn, traps } from "../../rules/level.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { eggColours } from "../bubble.ts";
import type { Glows } from "../fx/glow.ts";
import type { Lamp } from "../lights.ts";
import { beamHeight } from "./gates.ts";
import type { Depths } from "./depths.ts";

// Everything that gives light, each frame: the flames and soft glows drawn on the glow pool, and the lamps (real lights) the nearest of
// which the lighting picks to light the stone. Torches and lit braziers burn orange; the eggs glow their own neon; read glyphs gold; the
// laser runes red as they fire; the Fire Run's jets and molten floor once it wakes; the dragon's own breath; the incubator's tube green.
interface Source {
  at: Vector3;
  colour: Color;
  power: number;
  reach: number;
  flicker: number;
}

export interface Sources {
  // Writes the glows from the pool's start and fills `lamps`; returns how many glows it wrote.
  gather(
    state: PlayState,
    time: number,
    hero: Vector3,
    breath: Vector3 | null,
    glows: Glows,
    lamps: Lamp[],
  ): number;
}

const torch = new Color("#ff9440");
const blaze = new Color("#ffa244");
const goldLight = new Color("#ffbe4a");
const red = new Color("#ff2a1e");
const jetColour = new Color("#ff7224");
const molten = new Color("#ff5a1a");
const green = new Color("#3cff7a");
const daylight = new Color("#bdeff2");
const beamColour = new Color("#7ff6ff");
const neonOf = (index: number): Color => {
  const rgb = eggColours[index] ?? [1, 1, 1];
  return new Color().setRGB(rgb[0], rgb[1], rgb[2]);
};

const source = (
  at: Vector3,
  colour: Color,
  reach: number,
  flicker: number,
): Source => ({ at, colour, flicker, power: 0, reach });

export function createSources(depths: Depths): Sources {
  const { fireRun, outside, props, shrine, torches } = depths;
  const torchLamps = torches.flames.map((flame) =>
    source(flame.clone().setY(flame.y + 0.25), torch, 7.5, 1),
  );
  const brazierLamps = props.fireAt.map((at) =>
    source(at.clone().setY(at.y + 0.5), blaze, 10, 0.8),
  );
  const eggLamps = props.pedestalEggs.map((egg, index) =>
    source(egg.position.clone().setY(1.3), neonOf(index), 4.5, 0),
  );
  const nestLamp = source(shrine.glowAt.clone(), neonOf(2), 7, 0.1);
  const glyphLamps = props.glyphs.map((glyphs) =>
    source(glyphs.getWorldPosition(new Vector3()), goldLight, 4, 0),
  );
  const laserLamps = traps.map((x) =>
    source(new Vector3(x / 1000, beamHeight, -20), red, 5, 0.3),
  );
  const jetLamps = fireRun.mouths.map((mouth, index) =>
    source(
      mouth.clone().setZ(mouth.z + (fireRun.breathe[index] ?? 1) * 1.2),
      jetColour,
      6,
      1,
    ),
  );
  const lavaLamps = cracks.map(([from, to]) =>
    source(
      new Vector3((from + to) / 2000, 0.4, runMiddle / 1000),
      molten,
      6,
      0.6,
    ),
  );
  const breathLamp = source(new Vector3(), blaze, 7, 1);
  const tubeLamp = source(outside.tubeGlow.clone(), green, 1.6, 0.2);
  const all = [
    ...torchLamps,
    ...brazierLamps,
    ...eggLamps,
    nestLamp,
    ...glyphLamps,
    ...laserLamps,
    ...jetLamps,
    ...lavaLamps,
    breathLamp,
    tubeLamp,
  ];
  const at = new Vector3();
  const mote = new Vector3();
  return {
    gather(state, time, hero, breath, glows, lamps) {
      let glow = 0;
      const put = (
        where: Vector3,
        size: number,
        colour: Color,
        strength: number,
        kind: 0 | 1,
      ): void => {
        glows.set(glow, where, size, colour, strength, kind);
        glow += 1;
      };
      torchLamps.forEach((lamp) => {
        lamp.power = 4.2;
        put(at.copy(lamp.at).setY(lamp.at.y - 0.12), 0.5, torch, 1.1, 1);
        put(lamp.at, 1.3, torch, 0.22, 0);
      });
      brazierLamps.forEach((lamp, index) => {
        const lit = has(state.lit, index);
        lamp.power = lit ? 11 : 0;
        if (!lit) return;
        put(at.copy(lamp.at).setY(lamp.at.y - 0.15), 1.1, blaze, 1.3, 1);
        put(lamp.at, 2.4, blaze, 0.3, 0);
      });
      eggLamps.forEach((lamp, index) => {
        const there = !has(state.eggs, index);
        lamp.power = there ? 2.6 : 0;
        if (there)
          put(
            lamp.at,
            1.5,
            lamp.colour,
            0.45 + Math.sin(time * 2 + index) * 0.1,
            0,
          );
      });
      nestLamp.power = 4 + (has(state.eggs, 2) ? 0 : 2);
      put(nestLamp.at, 2.6, nestLamp.colour, 0.35, 0);
      glyphLamps.forEach((lamp, index) => {
        const read = has(state.read, index);
        lamp.power = read ? 2.2 : 0;
        if (read) put(lamp.at, 1.2, goldLight, 0.3, 0);
      });
      laserLamps.forEach((lamp, index) => {
        const firing =
          state.phase === "explore" &&
          !has(state.dark, index) &&
          laserPhase(index, state.world) === "firing";
        lamp.power = firing ? 7 : 0;
        if (firing) put(at.set(lamp.at.x, beamHeight, -21.9), 0.9, red, 0.9, 0);
      });
      const escaping = state.phase === "escape";
      jetLamps.forEach((lamp, index) => {
        const burning = escaping && jetPhase(index, state.world) === "burning";
        lamp.power = burning ? 6 : 0;
        const mouth = fireRun.mouths[index];
        if (mouth !== undefined && escaping)
          put(mouth, 0.5, burning ? jetColour : red, burning ? 1 : 0.35, 0);
      });
      lavaLamps.forEach((lamp) => {
        lamp.power = escaping || state.phase === "out" ? 4.5 : 0;
      });
      breathLamp.power = breath === null ? 0 : 4.5 + Math.sin(time * 31) * 1.2;
      if (breath !== null) breathLamp.at.copy(breath);
      tubeLamp.power = hero.x < -55 ? 1.1 : 0;
      if (hero.x < -55) put(outside.tubeGlow, 1.5, green, 0.13, 0);
      // Dust turning in the daylight shafts, and the arrival beam's sparkle.
      depths.shafts.forEach((shaft, index) => {
        const top = shaft.mesh.position;
        for (let k = 0; k < 9; k += 1) {
          const drift = time * 0.07 + k * 0.37 + index;
          mote.set(
            top.x + Math.sin(drift * 3.1 + k) * 0.9,
            ((k * 0.61 + time * 0.05) % 1) * 5.5 + 0.3,
            top.z + Math.cos(drift * 2.3 + k) * 0.9,
          );
          put(mote, 0.05, daylight, 0.55, 0);
        }
      });
      if (state.tick < 60)
        put(
          at.set(spawn.x / 1000, 0.2, spawn.z / 1000),
          1.8,
          beamColour,
          0.15 + (1 - state.tick / 60) * 0.35,
          0,
        );
      for (const lamp of all) if (lamp.power > 0) lamps.push(lamp);
      return glow;
    },
  };
}
