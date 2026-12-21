import {
  BufferAttribute,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";

import { bananaCount } from "../../rules/bananas.ts";
import { ticksPerSecond } from "../../rules/constants.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Hero } from "../hero.ts";
import { heightAt } from "../world/relief.ts";
import { type Particles, sprays } from "./particles.ts";

// The banana bunch drawn: sixteen little creatures shaped like bananas (an original design), each a curved, tapering body, yellow with a
// green stalk on top and a brown tip, big eyes that look at the dragon, stubby arms and two little legs. They wait jittering behind the
// gate, scamper out with their legs whirring and their arms flailing, and lean into their running. Caught by fire, a banana is flung up
// spinning, scorched dark, and goes up in a puff of smoke and cinders. Those that run off as the Depths fall shrink away. Instanced, so the
// whole bunch is five draws.
export interface BananaBunch {
  readonly group: Group;
  update(
    state: PlayState,
    time: number,
    dt: number,
    hero: Hero,
    fire: Particles,
    dust: Particles,
  ): void;
}

const scale = 1.75;
const yellow = new Color("#ffd83a");
const charred = new Color("#2a1a10");

// The body: a capsule bent back and tapered toward its ends, coloured by height.
function bodyShape(): CapsuleGeometry {
  const shape = new CapsuleGeometry(0.075, 0.3, 6, 14);
  const position = shape.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  const stalk = new Color("#6e7a2a");
  const tip = new Color("#4a3216");
  const paint = new Color();
  for (let i = 0; i < position.count; i += 1) {
    const t = position.getY(i) / 0.225;
    const taper = 1 - 0.38 * t * t;
    position.setX(i, position.getX(i) * taper);
    position.setZ(i, position.getZ(i) * taper - 0.11 * t * t);
    paint.copy(yellow);
    if (t > 0.82) paint.lerp(stalk, Math.min(1, (t - 0.82) / 0.12));
    if (t < -0.86) paint.lerp(tip, Math.min(1, (-t - 0.86) / 0.1));
    paint.toArray(colours, i * 3);
  }
  shape.setAttribute("color", new BufferAttribute(colours, 3));
  shape.computeVertexNormals();
  return shape;
}

const part = (
  geometry: CylinderGeometry | SphereGeometry | CapsuleGeometry,
  colour: string,
  count: number,
  vertexColors = false,
) => {
  const mesh = new InstancedMesh(
    geometry,
    new MeshStandardMaterial({ color: colour, roughness: 0.55, vertexColors }),
    count,
  );
  mesh.frustumCulled = false;
  return mesh;
};

export function createBananaBunch(): BananaBunch {
  const group = new Group();
  group.name = "bananas";
  const bodies = part(bodyShape(), "#ffffff", bananaCount, true);
  const eyes = part(
    new SphereGeometry(0.04, 10, 8),
    "#ffffff",
    bananaCount * 2,
  );
  const pupils = part(
    new SphereGeometry(0.022, 8, 6),
    "#141414",
    bananaCount * 2,
  );
  const legs = part(
    new CylinderGeometry(0.014, 0.012, 0.13, 6).translate(0, -0.065, 0),
    "#3a2a16",
    bananaCount * 2,
  );
  const arms = part(
    new CylinderGeometry(0.011, 0.01, 0.1, 6).translate(0, -0.05, 0),
    "#3a2a16",
    bananaCount * 2,
  );
  group.add(bodies, eyes, pupils, legs, arms);
  for (let i = 0; i < bananaCount; i += 1) bodies.setColorAt(i, yellow);
  const shown = Array.from({ length: bananaCount }, () => ({
    at: new Vector3(),
    blastedAt: -1,
    placed: false,
    puffed: false,
    stride: 0,
    yaw: 0,
  }));
  const base = new Matrix4();
  const local = new Matrix4();
  const out = new Matrix4();
  const turn = new Quaternion();
  const tilt = new Euler();
  const spot = new Vector3();
  const push = new Vector3();
  const size = new Vector3();
  const tint = new Color();
  const hidden = new Matrix4().makeScale(0, 0, 0);
  const hide = (index: number): void => {
    bodies.setMatrixAt(index, hidden);
    for (const pair of [eyes, pupils, legs, arms]) {
      pair.setMatrixAt(index * 2, hidden);
      pair.setMatrixAt(index * 2 + 1, hidden);
    }
  };
  const put = (
    mesh: InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
  ): void => {
    local.makeRotationX(rx).setPosition(x, y, z);
    mesh.setMatrixAt(index, out.multiplyMatrices(base, local));
  };
  let lastTick = -1;
  return {
    group,
    update(state, time, dt, hero, fire, dust) {
      const restarted = state.tick < lastTick;
      lastTick = state.tick;
      for (let index = 0; index < bananaCount; index += 1) {
        const banana = state.bananas[index];
        const own = shown[index];
        if (banana === undefined || own === undefined) {
          hide(index);
          if (own !== undefined)
            [own.placed, own.blastedAt, own.puffed] = [false, -1, false];
          continue;
        }
        if (restarted)
          [own.placed, own.blastedAt, own.puffed] = [false, -1, false];
        const x = banana.x / 1000;
        const z = banana.z / 1000;
        if (!own.placed) own.at.set(x, 0, z);
        own.placed = true;
        const dx = x - own.at.x;
        const dz = z - own.at.z;
        own.at.x += dx * (1 - Math.exp(-12 * dt));
        own.at.z += dz * (1 - Math.exp(-12 * dt));
        const speed = Math.hypot(dx, dz) / Math.max(dt, 0.001);
        const running =
          banana.gone < 0 && banana.out <= state.tick && speed > 0.3;
        const wantYaw = running
          ? Math.atan2(dx, -dz)
          : Math.atan2(hero.at.x - own.at.x, -(hero.at.z - own.at.z));
        let turnBy = wantYaw - own.yaw;
        turnBy = Math.atan2(Math.sin(turnBy), Math.cos(turnBy));
        own.yaw += turnBy * (1 - Math.exp(-10 * dt));
        own.stride += dt * (running ? 22 : 9);
        let lift = 0;
        let spin = 0;
        let shrink = 1;
        tint.copy(yellow);
        if (banana.gone >= 0) {
          if (own.blastedAt < 0)
            own.blastedAt = time - (state.tick - banana.gone) / ticksPerSecond;
          const t = time - own.blastedAt;
          if (banana.fled) shrink = Math.max(0, 1 - t / 0.4);
          else {
            lift = Math.max(0, 3.2 * t - 4.9 * t * t);
            spin = t * 14;
            tint.lerp(charred, Math.min(1, t / 0.35));
            if (t > 0.45 && !own.puffed) {
              own.puffed = true;
              spot.set(own.at.x, own.at.y + lift + 0.4, own.at.z);
              for (let k = 0; k < 8; k += 1) {
                push.set(
                  Math.sin(k * 0.8) * 1.4,
                  1 + (k % 3) * 0.5,
                  Math.cos(k * 0.8) * 1.4,
                );
                dust.emit(spot, push, sprays.smoke, 0.45);
                fire.emit(spot, push, sprays.cinder, 0.3);
              }
            }
            if (t > 0.55) shrink = 0;
          }
        }
        if (shrink <= 0) {
          hide(index);
          continue;
        }
        bodies.setColorAt(index, tint);
        own.at.y = heightAt(own.at.x, own.at.z);
        const bob = running
          ? Math.abs(Math.sin(own.stride)) * 0.05
          : Math.abs(Math.sin(time * 7 + index)) * 0.02;
        turn.setFromEuler(tilt.set(running ? 0.18 : 0, own.yaw, spin, "YXZ"));
        base.compose(
          spot.set(
            own.at.x,
            own.at.y + lift + bob + 0.32 * scale * shrink,
            own.at.z,
          ),
          turn,
          size.setScalar(scale * shrink),
        );
        // Its body, then its eyes, pupils, legs and arms about it.
        bodies.setMatrixAt(index, base);
        for (const side of [-1, 1]) {
          const pair = index * 2 + (side > 0 ? 1 : 0);
          put(eyes, pair, side * 0.034, 0.075, 0.052);
          put(pupils, pair, side * 0.034, 0.075, 0.078);
          put(
            legs,
            pair,
            side * 0.032,
            -0.21,
            0.0,
            Math.sin(own.stride + (side > 0 ? Math.PI : 0)) *
              (running ? 0.8 : 0.15),
          );
          put(
            arms,
            pair,
            side * 0.07,
            -0.01,
            0.01,
            Math.sin(own.stride * 1.3 + (side > 0 ? 0 : Math.PI)) *
              (running ? 1.2 : 0.3) -
              0.3,
          );
        }
      }
      for (const mesh of [bodies, eyes, pupils, legs, arms])
        mesh.instanceMatrix.needsUpdate = true;
      if (bodies.instanceColor !== null)
        bodies.instanceColor.needsUpdate = true;
    },
  };
}
