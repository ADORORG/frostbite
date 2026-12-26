import {
  AdditiveBlending,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";

import { blastFull } from "../../rules/constants.ts";
import { firstTrap, firstVine } from "../../rules/fire.ts";
import { type Lock, lockOn } from "../../rules/powers.ts";
import { inMoment } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import {
  arcFragment,
  arcVertex,
  sigilFragment,
  sigilVertex,
} from "./lock-shaders.ts";
import { type Particles, sprays } from "./particles.ts";

// What the dragon has locked on to, so there is no mistaking it. At rest, three claws of light stand round the thing, whatever its size,
// and show through whatever is in front of it. As the blast charges they close on it, turning, and the ring between them boils up from
// amber to white; lightning jumps from the dragon's jaws to it and crawls over it, thicker and quicker the fuller the charge; and at the
// full they snap shut on it and hold there, shaking, until it is let go.
export interface LockView {
  readonly group: Group;
  update(
    state: PlayState,
    mouth: Vector3,
    seconds: number,
    dt: number,
    fire: Particles,
  ): void;
}

// How high over the floor each kind of thing is locked on to, and how big it is there (metres).
export function boundsOf(lock: Lock): {
  readonly high: number;
  readonly size: number;
} {
  const wide = (lock.wide ?? 0) / 1000;
  if (wide > 2) return { high: 2.6, size: 2.4 };
  if (wide > 1) return { high: 1.35, size: 1.55 };
  if (wide > 0) return { high: 1.3, size: 0.95 };
  switch (lock.kind) {
    case "rock":
      return { high: 0.3, size: 0.75 };
    case "banana":
      return { high: 0.35, size: 0.5 };
    case "guard":
      return { high: 0.8, size: 0.8 };
    case "wall":
      return { high: 1.3, size: 1.25 };
    case "gate":
      return { high: 1.6, size: 1.4 };
    case "burnable":
      return lock.index < firstVine
        ? { high: 0.95, size: 0.62 }
        : lock.index < firstTrap
          ? { high: 1.5, size: 1.1 }
          : { high: 1.75, size: 0.5 };
  }
}

const cool = new Color("#ffb347");
const hot = new Color("#ffd08a");
// Bolts from its jaws to the thing, and bolts crawling over it.
const leaps = 5;
const crawls = 9;
const joints = 14;

function boltShape(count: number): InstancedBufferGeometry {
  const strip = new InstancedBufferGeometry();
  const flat = new PlaneGeometry(1, 1, joints, 1);
  strip.setAttribute("position", flat.getAttribute("position"));
  strip.setIndex(flat.index);
  strip.instanceCount = count;
  strip.setAttribute(
    "kind",
    new InstancedBufferAttribute(
      Float32Array.from({ length: count }, (_, k) => k),
      1,
    ),
  );
  return strip;
}

export function createLock(): LockView {
  const group = new Group();
  group.name = "lock";
  group.visible = false;
  const shared = {
    charge: { value: 0 },
    clock: { value: 0 },
    colour: { value: new Color() },
    middle: { value: new Vector3() },
    mouth: { value: new Vector3() },
    shown: { value: 0 },
    size: { value: 1 },
    snap: { value: 0 },
  };
  const made = (vertexShader: string, fragmentShader: string) =>
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      fragmentShader,
      transparent: true,
      uniforms: { ...shared, leaps: { value: leaps } },
      vertexShader,
    });
  const sigil = new Mesh(
    new PlaneGeometry(2, 2),
    made(sigilVertex, sigilFragment),
  );
  const bolts = new Mesh(
    boltShape(leaps + crawls),
    made(arcVertex, arcFragment),
  );
  for (const mesh of [sigil, bolts]) {
    mesh.frustumCulled = false;
    mesh.renderOrder = 20;
    group.add(mesh);
  }
  const at = new Vector3();
  const push = new Vector3();
  let key = "";
  let full = false;
  let struck = 0;
  return {
    group,
    update(state, mouth, seconds, dt, fire) {
      const lock = state.ended || inMoment(state) ? null : lockOn(state);
      struck = Math.max(0, struck - dt * 2.6);
      if (lock === null) {
        shared.shown.value = Math.max(0, shared.shown.value - dt * 6);
        group.visible = shared.shown.value > 0;
        key = "";
        return;
      }
      const { high, size } = boundsOf(lock);
      at.set(lock.where.x / 1000, high, lock.where.z / 1000);
      const now = `${lock.kind}${String(lock.index)}`;
      if (now !== key) {
        // Caught: the claws come in from wide.
        shared.middle.value.copy(at);
        shared.shown.value = 0.15;
        shared.size.value = size * 1.8;
        struck = 0.6;
      }
      key = now;
      const charge = state.charging ? state.charge / blastFull : 0;
      if (charge >= 1 && !full) struck = 1;
      full = charge >= 1;
      const ease = 1 - Math.exp(-14 * dt);
      shared.middle.value.lerp(at, ease);
      shared.size.value += (size - shared.size.value) * ease;
      shared.shown.value = Math.min(1, shared.shown.value + dt * 7);
      shared.charge.value +=
        (charge - shared.charge.value) * (1 - Math.exp(-20 * dt));
      shared.clock.value = seconds;
      shared.mouth.value.copy(mouth);
      shared.snap.value = struck;
      shared.colour.value.copy(cool).lerp(hot, charge * charge);
      group.visible = true;
      bolts.visible = charge > 0;
      if (charge <= 0) return;
      // Fire torn off it toward the dragon.
      for (let k = 0; k < 1 + Math.round(3 * charge); k += 1) {
        const a = seconds * 31 + k * 2.4;
        push
          .set(Math.cos(a), Math.sin(a * 1.3) * 0.7, Math.sin(a))
          .multiplyScalar(size * 0.8);
        fire.emit(
          push.add(at),
          at
            .clone()
            .sub(mouth)
            .multiplyScalar(-1.1 - charge),
          k % 2 === 0 ? sprays.spark : sprays.ember,
          0.2,
        );
      }
    },
  };
}
