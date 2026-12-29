import { Color, Group, Mesh, Vector3 } from "three";

import { ease } from "../beast/stance.ts";
import type { Lamp } from "../lights.ts";
import { machineLook, machineShape } from "../world/works.ts";
import { createChain } from "./chains.ts";
import { balconyAt, giantBeats } from "./giant-beats.ts";

// Defu's chariot (modelled in Blender): teal and gold, her sun on its front and a gold dragon for its prow, let down out of the night on four
// chains to hang beside her balcony, its back open to her. She scrambles in; it is snatched up, swinging, and carried off over the wall.
export interface Chariot {
  readonly group: Group;
  prepare(): void;
  // `held` is where each of the four chains is held: its near front, near back, far front and far back.
  update(
    s: number,
    time: number,
    held: readonly Vector3[],
    lamps: Lamp[],
  ): void;
}

export const chariotBig = 1.16;
// The rings the chains go through, in its own frame: front, then back, on its right; then on its left.
export const rings = [
  [-0.42, 1.3, 0.73],
  [-0.81, 0.58, -0.36],
  [0.42, 1.3, 0.73],
  [0.81, 0.58, -0.36],
] as const;

// Where it is (the middle of its floor), which way its front is, and how it swings.
export interface Hung {
  readonly at: Vector3;
  yaw: number;
  pitch: number;
  roll: number;
}
export const createHung = (): Hung => ({
  at: new Vector3(),
  pitch: 0,
  roll: 0,
  yaw: 0,
});
const beside = 3.02;
export function hangs(s: number, time: number, into: Hung): Hung {
  const { boards, low, swoop, taken } = giantBeats;
  const down = ease((s - swoop + 0.3) / (low - swoop + 0.3));
  const left = 1 - down;
  // It comes down in jerks, and swings to a stop.
  const settling = Math.exp(-Math.max(0, s - low + 0.6) * 1.1);
  into.at.set(
    balconyAt.x + beside + 1.4 * left * left,
    balconyAt.y +
      12.5 * left +
      0.14 * settling * Math.sin(s * 7) +
      0.03 * Math.sin(time * 1.7),
    balconyAt.z + 0.35 - 7.5 * left * left,
  );
  into.yaw = Math.PI / 2 + 0.5 * left + 0.05 * Math.sin(time * 1.1);
  into.pitch = 0.09 * settling * Math.sin(s * 3.1) * ease((s - swoop) / 0.5);
  into.roll = 0.05 * Math.sin(time * 1.4) + 0.12 * settling * Math.sin(s * 2.6);
  // Her weight, as she lands in it.
  const landed = s - boards - 1;
  if (landed > 0) {
    const dip = Math.exp(-landed * 3.2);
    into.at.y -= 0.24 * Math.sin(landed * 9) * dip;
    into.pitch += 0.16 * Math.sin(landed * 7) * dip;
  }
  const u = s - taken;
  if (u > 0) {
    // Snatched up, dropped a little with the weight of it, and away round over the wall.
    const swing = Math.exp(-u * 0.32);
    into.at.x += 0.5 * u - 0.32 * u * u;
    into.at.y +=
      0.95 * u + 0.4 * u * u - 0.62 * Math.sin(u * 4.2) * Math.exp(-u * 0.9);
    into.at.z -= 0.36 * u * u;
    into.yaw += 1.75 * ease((u - 0.4) / 2.6);
    into.pitch -= 0.3 * Math.sin(u * 3.4) * swing;
    into.roll += 0.34 * Math.sin(u * 4.1) * swing;
  }
  return into;
}

const teal = new Color("#54ffd6");
const spot = new Vector3();

export function createChariot(): Chariot {
  const group = new Group();
  group.name = "chariot";
  const body = new Mesh();
  body.scale.setScalar(chariotBig);
  body.castShadow = true;
  body.receiveShadow = true;
  body.frustumCulled = false;
  body.visible = false;
  const chains = rings.map(() => createChain(0.2, 60));
  group.add(body, ...chains.map((chain) => chain.links));
  const now = createHung();
  const lamp: Lamp = {
    at: new Vector3(),
    colour: teal,
    flicker: 0.1,
    power: 5,
    reach: 6,
  };
  let asked = false;
  return {
    group,
    prepare() {
      if (asked) return;
      asked = true;
      body.material = machineLook("chariot");
      void machineShape("chariot").then((shape) => {
        if (shape === null) return;
        body.geometry = shape;
        body.visible = true;
      });
    },
    update(s, time, held, lamps) {
      hangs(s, time, now);
      body.position.copy(now.at);
      body.rotation.set(now.pitch, now.yaw, now.roll, "YXZ");
      body.updateMatrixWorld(true);
      rings.forEach(([x, y, z], k) => {
        const by = held[k];
        const chain = chains[k];
        if (by === undefined || chain === undefined) return;
        chain.hang(by, body.localToWorld(spot.set(x, y, z)), 0.05);
      });
      body.localToWorld(lamp.at.set(0, 1.2, -0.6));
      lamps.push(lamp);
    },
  };
}
