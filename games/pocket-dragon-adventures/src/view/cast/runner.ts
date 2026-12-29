import { Vector3 } from "three";

import { antic, anticTurn } from "../beast/antics.ts";
import { acted } from "../beast/acts.ts";
import { layClip } from "../beast/clips.ts";
import { gaitStance, strideRate } from "../beast/gait.ts";
import { createIdlePlayer } from "../beast/idle.ts";
import { closeLids } from "../beast/life.ts";
import type { OutfitId } from "../beast/outfit.ts";
import { applyStance, blinkAt } from "../beast/pose.ts";
import { type BeastRig, buildBeast } from "../beast/rig.ts";
import { blendInto, type Stance } from "../beast/stance.ts";
import { stickOut } from "../beast/tongue.ts";
import { createWeight } from "../beast/weight.ts";
import type { DragonId } from "../dragons/catalog.ts";
import type { ClipName, DragonModel } from "../dragons/load.ts";
import type { IdleNow } from "../idling.ts";

// One dragon of the cast (those running in the opening and those in the carousel's ring): told where to be and which way to face each frame, it measures
// how fast it went and runs, trots or walks to match, on four legs, with the same weight and breath as the hero. On top it can play one of
// the official clips (waking, yawning, the idles), hop, fly with its wings beating, duck, tumble, bank and pitch, look frightened, or
// sleep with its lids shut.
export interface Over {
  readonly clip?: ClipName;
  readonly clipTime?: number;
  readonly clipWeight?: number;
  // How far through a hop (0 to 1).
  readonly hop?: number;
  // How much it flies (0 on the ground, 1 wings wide and beating).
  readonly fly?: number;
  // How far through a tumble, rolled up and turning over (0 to 1); and how flat to the ground it ducks (0 to 1).
  readonly roll?: number;
  readonly duck?: number;
  // Tipped nose up (+) or down, and banked over to its right (+) or left, about its middle (radians).
  readonly pitch?: number;
  readonly bank?: number;
  // How frightened it looks (0 to 1): eyes wide, ears back, mouth open.
  readonly fright?: number;
  // How far its lids are shut (in place of blinking).
  readonly asleep?: number;
  // Sitting idle: the official loop with one of the others over it (in place of a single clip).
  readonly idle?: IdleNow;
  // A stance of its own, over all of that; and its tongue: how far out (0 to 1), and which way it bends (-1 down, 1 up).
  readonly pose?: { readonly stance: Stance; readonly weight: number };
  readonly tongue?: { readonly out: number; readonly bend: number };
}

export interface Runner {
  readonly id: DragonId;
  readonly rig: BeastRig;
  // How fast it went on the last step (against its model's size: model lengths a second).
  speed(): number;
  step(
    at: Vector3,
    heading: number,
    dt: number,
    time: number,
    over?: Over,
  ): void;
  dispose(): void;
}

const tau = Math.PI * 2;
// Its middle over the ground, for turning about (against its size).
const middle = 0.23;
const lift = new Vector3();
const wrap = (angle: number): number =>
  ((((angle + Math.PI) % tau) + tau) % tau) - Math.PI;

export function createRunner(
  model: DragonModel,
  id: DragonId,
  detail: number,
  scale: number,
  dress: OutfitId = "bare",
): Runner {
  const rig = buildBeast(model, id, "cast", detail, dress);
  rig.root.scale.setScalar(scale);
  const weight = createWeight();
  // Each lives by its own clock.
  const resting = createIdlePlayer(id.length * 977 + id.charCodeAt(0) * 31);
  const last = new Vector3();
  // Each blinks in its own time.
  const offset = id.length * 1.37 + id.charCodeAt(0) * 0.11;
  let started = false;
  let stride = 0;
  let speed = 0;
  let lastHeading = 0;
  return {
    dispose: () => rig.dispose(),
    id,
    rig,
    speed: () => speed,
    step(at, heading, dt, time, over = {}) {
      const moved = started ? Math.hypot(at.x - last.x, at.z - last.z) : 0;
      const turn = started && dt > 0 ? wrap(heading - lastHeading) / dt : 0;
      started = true;
      last.copy(at);
      lastHeading = heading;
      const now = dt > 0 ? moved / dt / scale : 0;
      speed += (now - speed) * Math.min(1, dt * 8);
      stride = (stride + (moved / scale) * strideRate(speed)) % 6283;
      const stance = gaitStance(
        speed,
        stride,
        Math.max(-1, Math.min(1, turn * 0.25)),
        time,
      );
      if (over.hop !== undefined)
        blendInto(stance, acted("hop", over.hop, time).stance, 1);
      if (over.roll !== undefined) {
        const rolled = acted("roll", over.roll, time);
        blendInto(stance, rolled.stance, rolled.weight);
      }
      const duck = over.duck ?? 0;
      if (duck > 0) {
        stance.sink += 0.13 * duck;
        stance.neck -= 0.55 * duck;
        stance.head += 0.25 * duck;
        stance.tailLift -= 0.4 * duck;
      }
      const fly = over.fly ?? 0;
      if (fly > 0) {
        stance.wings = fly;
        stance.flap = 0.6 * Math.sin(time * 24 + offset) * fly;
      }
      if (over.idle?.antic)
        blendInto(
          stance,
          antic(over.idle.antic.name, over.idle.antic.t, time),
          over.idle.antic.weight,
        );
      const fright = over.fright ?? 0;
      stance.lids = Math.max(
        stance.lids,
        blinkAt(time + offset) * (1 - fright),
      );
      if (fright > 0) {
        stance.lids = Math.min(stance.lids, -0.75 * fright);
        stance.ears -= 0.9 * fright;
        stance.jaw = Math.max(
          stance.jaw,
          fright * (0.5 + 0.2 * Math.sin(time * 11 + offset)),
        );
      }
      if (over.pose !== undefined)
        blendInto(stance, over.pose.stance, over.pose.weight);
      weight.apply(
        stance,
        over.hop !== undefined || over.roll !== undefined || fly > 0
          ? 0
          : speed,
        dt,
      );
      rig.root.position.copy(at);
      const spun = over.idle?.antic
        ? anticTurn(over.idle.antic.name, over.idle.antic.t)
        : 0;
      // Nose up is a turn back about its left-to-right line; a bank to its right (its -x, facing +z) turns it clockwise seen from behind.
      rig.root.rotation.set(
        -(over.pitch ?? 0),
        heading + spun,
        over.bank ?? 0,
        "YXZ",
      );
      if (over.pitch !== undefined || over.bank !== undefined) {
        const up = middle * scale;
        lift.set(0, up, 0).applyQuaternion(rig.root.quaternion);
        rig.root.position.sub(lift).y += up;
      }
      applyStance(rig, stance, time);
      if (over.clip !== undefined)
        layClip(rig, over.clip, over.clipTime ?? 0, over.clipWeight ?? 1);
      resting.apply(rig, over.idle ?? null, dt);
      if (over.asleep !== undefined) closeLids(rig, over.asleep);
      if (over.tongue !== undefined)
        stickOut(rig, over.tongue.out, over.tongue.bend);
      rig.outfit?.update(time, Math.min(1, speed / 3));
    },
  };
}
