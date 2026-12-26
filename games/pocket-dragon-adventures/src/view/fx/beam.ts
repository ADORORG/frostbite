import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";

import type { Lamp } from "../lights.ts";
import {
  beamFragment,
  beamVertex,
  columnFragment,
  discFragment,
  moteFragment,
  moteVertex,
  plainVertex,
} from "./beam-shaders.ts";
import { overGround } from "../world/relief.ts";

// The dragon beams in like a shower of light: a rain of thin cyan streaks pours down from far above onto a glowing disc ringed with
// dashes, a soft column of light stands round it, and hundreds of little square motes of light gather about where the dragon will be,
// then (once it has turned from hologram into itself, see beast/holo.ts) spiral up and away and fade. Before a run, the column stands
// faintly with the hologram dragon in it, ready. Everything is drawn on the GPU from one clock.
export const landSeconds = 2.2;

export interface Beam {
  readonly group: Group;
  readonly lamp: Lamp;
  // Seconds since the beam-in began (null before a run: the waiting glow), where, and the time for the shimmer.
  update(since: number | null, at: Vector3, time: number): void;
}

export interface HoloState {
  readonly on: number;
  readonly fade: number;
  readonly reveal: number;
}

const clamp = (x: number): number => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// The hologram over the beam-in: unseen at first, then a see-through cyan dragon, then turning into itself from the head down.
export function holoAt(since: number | null): HoloState {
  if (since === null) return { fade: 0.85, on: 1, reveal: 4 };
  if (since >= 1.85) return { fade: 0, on: 0, reveal: -1 };
  return {
    fade: smooth(0.3, 0.9, since),
    on: 1,
    reveal: 1.9 - 1.95 * smooth(0.95, 1.8, since),
  };
}

const motes = 260;
const streaks = 16;

export function createBeam(detail: number): Beam {
  const group = new Group();
  group.name = "beam";
  const uniforms = {
    beamCol: { value: new Color(0.35, 0.92, 1) },
    beamFall: { value: 0 },
    beamGlow: { value: 0 },
    beamMotes: { value: 0 },
    beamTime: { value: 0 },
  };
  const additive = {
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
  };
  // The streaks: thin upright strips, each turned to face the eye about the vertical.
  const strip = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const rain = new InstancedMesh(
    strip,
    new ShaderMaterial({
      ...additive,
      fragmentShader: beamFragment,
      side: DoubleSide,
      uniforms,
      vertexShader: beamVertex,
    }),
    streaks,
  );
  const lane = new Float32Array(streaks * 4);
  for (let i = 0; i < streaks; i += 1) {
    const a = i * 2.399;
    const r = 0.05 + ((i * 37) % 11) * 0.028;
    lane.set(
      [
        Math.cos(a) * r,
        Math.sin(a) * r,
        0.005 + ((i * 13) % 7) * 0.0045,
        ((i * 29) % 17) / 17,
      ],
      i * 4,
    );
  }
  strip.setAttribute("lane", new InstancedBufferAttribute(lane, 4));
  rain.frustumCulled = false;
  const column = new Mesh(
    new CylinderGeometry(0.42, 0.5, 7, 32, 1, true).translate(0, 3.5, 0),
    new ShaderMaterial({
      ...additive,
      fragmentShader: columnFragment,
      side: DoubleSide,
      uniforms,
      vertexShader: plainVertex,
    }),
  );
  const disc = new Mesh(
    new PlaneGeometry(2.2, 2.2)
      .rotateX(-Math.PI / 2)
      .translate(0, overGround, 0),
    new ShaderMaterial({
      ...additive,
      fragmentShader: discFragment,
      uniforms,
      vertexShader: plainVertex,
    }),
  );
  // The motes: little squares of light, each with its own place, size and speed.
  const square = new PlaneGeometry(1, 1);
  const seeds = new Float32Array(motes * 4);
  for (let i = 0; i < motes; i += 1) {
    const r = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const q = (Math.sin(i * 78.233) * 12543.2341) % 1;
    seeds.set([i * 2.39996, Math.abs(r), Math.abs(q), (i % 7) / 7], i * 4);
  }
  square.setAttribute("seed", new InstancedBufferAttribute(seeds, 4));
  const shower = new InstancedMesh(
    square,
    new ShaderMaterial({
      ...additive,
      fragmentShader: moteFragment,
      uniforms,
      vertexShader: moteVertex,
    }),
    detail > 0 ? motes : Math.round(motes * 0.45),
  );
  shower.frustumCulled = false;
  column.visible = false;
  group.add(column, disc, rain, shower);
  const lamp: {
    at: Vector3;
    colour: Color;
    flicker: number;
    power: number;
    reach: number;
  } = {
    at: new Vector3(),
    colour: new Color(0.4, 0.95, 1),
    flicker: 0.1,
    power: 0,
    reach: 6,
  };
  return {
    group,
    lamp,
    update(since, at, time) {
      group.position.copy(at).setY(0);
      uniforms.beamTime.value = since ?? time % 4;
      const waiting = since === null;
      const glow = waiting
        ? 0.3
        : smooth(0, 0.35, since) * (1 - smooth(1.9, 2.9, since));
      uniforms.beamGlow.value = glow;
      uniforms.beamFall.value = waiting ? 1 : smooth(0, 0.5, since);
      uniforms.beamMotes.value = waiting ? 0.35 : 1;
      group.visible = glow > 0.002 || (!waiting && since < 4);
      lamp.at.copy(at).setY(0.9);
      lamp.power = glow * 4;
    },
  };
}
