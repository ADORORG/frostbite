import {
  CircleGeometry,
  Color,
  type BufferGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  RingGeometry,
  Vector3,
} from "three";

import { gateOpensAt, ticksPerSecond } from "../../rules/constants.ts";
import { countOf, has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { sealMoment } from "../../rules/world.ts";
import { ease } from "../beast/stance.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { paintSeal, ringEdges, traced } from "./seal-art.ts";

// The shrine's seal on the gate's face, where a ring of runes used to glow: a stone disc in three rings (outer, middle and centre), each
// carrying its share of one carved picture and each turned askew. The first egg found turns the outer ring true, with a click of light; the
// second, the middle. When the dragon comes near with the shrine ready, the seal's moment plays: the centre turns true and the picture is
// whole (a dragon clutching an egg), it glows neon, flashes and spins once, fire runs along every line of the drawing, and as the gate sinks
// flames burn along its top. The timings follow the rules' moment.
export interface Seal {
  readonly group: Group;
  update(state: PlayState, time: number, dt: number, fire: Particles): void;
}

export const sealRadius = 1.1;
// Where each ring starts askew (outer, middle, centre), in turns of a radian.
const askew = [2.2, -2.6, 1.7];
// When in the seal's moment (seconds) the centre is true, the glow is full, the flash is over, and the fire has run the whole drawing.
export const sealBeats = {
  flash: 2.1,
  glow: 1.8,
  trace: 3.9,
  turn: 1,
} as const;

const neonA = new Color("#3ff4ff");
const neonB = new Color("#ff4ad8");
const blaze = new Color("#ff7a1a");
const white = new Color("#ffffff");
const restColour = new Color("#58c8d8");
const neon = new Color();

// The fire's run: texels the fire has passed (by the order painted in the light's green) burn in the blaze's colour, the rest stay neon.
const traceUniforms = {
  sealBlaze: { value: new Color() },
  sealTrace: { value: -1 },
};
const traceChunk = `
#ifdef USE_EMISSIVEMAP
  vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
  float behind = step( emissiveColor.g, sealTrace );
  totalEmissiveRadiance = mix( totalEmissiveRadiance, sealBlaze, behind ) * emissiveColor.r;
#endif
`;

// A ring's faces, mapped so the three together show one picture.
function faceOf(geometry: BufferGeometry): BufferGeometry {
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < position.count; i += 1)
    uv.setXY(
      i,
      (position.getX(i) / sealRadius + 1) / 2,
      (position.getY(i) / sealRadius + 1) / 2,
    );
  uv.needsUpdate = true;
  return geometry;
}

export function buildSeal(): Seal {
  const group = new Group();
  group.name = "seal";
  const { glow, map } = paintSeal(384);
  const [inner, middle] = ringEdges;
  const shapes = [
    new RingGeometry(middle * sealRadius, sealRadius, 72, 1),
    new RingGeometry(inner * sealRadius, middle * sealRadius, 64, 1),
    new CircleGeometry(inner * sealRadius, 48),
  ];
  const rings = shapes.map((shape, index) => {
    const material = new MeshStandardMaterial({
      emissive: restColour,
      emissiveIntensity: 0.3,
      emissiveMap: glow,
      map,
      metalness: 0.35,
      roughness: 0.62,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, traceUniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "void main() {",
          "uniform float sealTrace;\nuniform vec3 sealBlaze;\nvoid main() {",
        )
        .replace("#include <emissivemap_fragment>", traceChunk);
    };
    const ring = new Mesh(faceOf(shape), material);
    ring.position.z = index * 0.004;
    ring.rotation.z = askew[index] ?? 0;
    group.add(ring);
    return { angle: askew[index] ?? 0, flash: 0, material, ring, true: false };
  });
  const { along, points } = traced();
  const spot = new Vector3();
  const push = new Vector3();
  let lastTick = -1;
  // Where along the drawing the fire has reached, as an index into its points.
  const pointAt = (share: number): number => {
    const index = along.findIndex((value) => value >= share);
    return index < 0 ? points.length - 1 : index;
  };
  const emitAt = (index: number, fire: Particles, size: number): void => {
    const point = points[index];
    if (point === undefined) return;
    spot.set(point[0] * sealRadius * 0.98, point[1] * sealRadius * 0.98, 0.05);
    group.localToWorld(spot);
    fire.emit(
      spot,
      push.set(0, 0.6 + Math.random() * 0.6, 0.4),
      sprays.breath,
      size,
    );
  };
  return {
    group,
    update(state, time, dt, fire) {
      const restarted = state.tick < lastTick;
      lastTick = state.tick;
      const eggs = countOf(state.eggs);
      const sealed = has(state.played, sealMoment);
      const inSeal = state.moment === sealMoment;
      const s = inSeal
        ? (state.tick - state.momentAt) / ticksPerSecond
        : sealed
          ? 99
          : -1;
      const wants = [eggs >= 1 || sealed, eggs >= 2 || sealed, sealed];
      group.updateMatrixWorld();
      rings.forEach((entry, index) => {
        const target = wants[index] === true ? 0 : (askew[index] ?? 0);
        // The centre turns on the moment's own clock, true from its first second on.
        if (index === 2 && inSeal)
          entry.angle =
            (askew[2] ?? 0) * (1 - ease(Math.min(1, s / sealBeats.turn)));
        else if (restarted) entry.angle = target;
        else entry.angle += (target - entry.angle) * (1 - Math.exp(-3.2 * dt));
        if (Math.abs(entry.angle - target) < 0.002) entry.angle = target;
        const nowTrue = entry.angle === 0;
        if (nowTrue && !entry.true && !restarted) entry.flash = 1;
        entry.true = nowTrue;
        entry.flash = Math.max(0, entry.flash - dt * 1.6);
        entry.ring.rotation.z = entry.angle;
      });
      // The seal's moment: glow, flash and a spin, the fire's run, then a blaze until the gate is down.
      let colour = restColour;
      let strength = 0;
      if (s >= sealBeats.turn && s < sealBeats.glow) {
        const k = (s - sealBeats.turn) / (sealBeats.glow - sealBeats.turn);
        colour = neon.copy(neonA).lerp(neonB, 0.5 + 0.5 * Math.sin(time * 9));
        strength = 0.8 + 2.4 * k;
      } else if (s >= sealBeats.glow && s < sealBeats.flash) {
        colour = white;
        strength = 7;
      } else if (s >= sealBeats.flash && s < sealBeats.trace) {
        colour = neonB;
        strength = 2.6;
      } else if (s >= sealBeats.trace && s < 6) {
        colour = blaze;
        strength = 3 + 0.6 * Math.sin(time * 23);
      }
      traceUniforms.sealTrace.value =
        s < sealBeats.flash
          ? -1
          : s < sealBeats.trace
            ? (s - sealBeats.flash) / (sealBeats.trace - sealBeats.flash)
            : 1.01;
      traceUniforms.sealBlaze.value
        .copy(blaze)
        .multiplyScalar(3.4 + 0.6 * Math.sin(time * 23));
      const spin =
        s >= sealBeats.glow && s < sealBeats.glow + 0.6
          ? ease((s - sealBeats.glow) / 0.6)
          : 0;
      group.rotation.z = spin * Math.PI * 2;
      rings.forEach((entry) => {
        entry.material.emissive.copy(strength > 0 ? colour : restColour);
        entry.material.emissiveIntensity =
          strength > 0
            ? strength
            : (entry.true ? 0.75 : 0.3) + entry.flash * 2.5;
      });
      if (s >= sealBeats.flash && s < sealBeats.trace) {
        const head = pointAt(
          (s - sealBeats.flash) / (sealBeats.trace - sealBeats.flash),
        );
        for (let k = 0; k < 5; k += 1)
          emitAt(Math.max(0, head - k * 2), fire, 0.12);
        emitAt(Math.floor(Math.random() * Math.max(1, head)), fire, 0.06);
      }
      // As the gate sinks, flames burn along its top.
      const opening =
        inSeal &&
        s * ticksPerSecond >= gateOpensAt &&
        s < gateOpensAt / ticksPerSecond + 1.2;
      if (opening)
        for (let k = 0; k < 4; k += 1) {
          spot.set((Math.random() - 0.5) * 3.8, 2.05, 0.1);
          group.localToWorld(spot);
          fire.emit(
            spot,
            push.set(0, 1.4, 0.3),
            k % 2 === 0 ? sprays.breath : sprays.cinder,
            0.12,
          );
        }
    },
  };
}
