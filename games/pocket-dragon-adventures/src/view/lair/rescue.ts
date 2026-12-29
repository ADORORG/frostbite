import { Euler, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";

import { neutral, ease, pawFL, pawFR } from "../beast/stance.ts";
import { createRunner, type Runner } from "../cast/runner.ts";
import type { DragonId } from "../dragons/catalog.ts";
import { loadDragon } from "../dragons/load.ts";
import type { Lamp } from "../lights.ts";
import {
  chariotBig,
  createChariot,
  createHung,
  hangs,
  rings,
} from "./chariot.ts";
import { balconyAt, giantBeats } from "./giant-beats.ts";

// Defu's way out. She calls, and two of her dragons, a ghost and an acid one, come down out of the night with her chariot hung on chains
// between them (`chariot.ts`), back their wings while it settles by her balcony and she leaps in, and haul it up, dipping with the weight,
// over the wall and away.
export interface Rescue {
  readonly group: Group;
  prepare(): void;
  update(s: number, time: number, dt: number, lamps: Lamp[]): void;
  hide(): void;
}

// Where she is, `s` seconds in: on her balcony, shaking; in one bound over its rail into the chariot; and then wherever that goes.
const hung = createHung();
const seat = new Vector3();
const lean = new Euler();
export function carried(s: number, time: number, into: Vector3): Vector3 {
  // Afraid, she backs away from the rail, and cannot keep still.
  const fear = ease((s - giantBeats.scared + 1.2) / 0.8);
  into.copy(balconyAt);
  into.x += fear * (-0.35 + 0.008 * Math.sin(time * 41));
  into.z += fear * (-0.25 + 0.007 * Math.sin(time * 37 + 1));
  const leap = Math.max(0, Math.min(1, (s - giantBeats.boards) / 1));
  if (leap <= 0) return into;
  hangs(s, time, hung);
  seat
    .set(0, 0.02, 0.06)
    .multiplyScalar(chariotBig)
    .applyEuler(lean.set(hung.pitch, hung.yaw, hung.roll, "YXZ"))
    .add(hung.at);
  into.lerp(seat, ease(leap));
  into.y += 1.15 * Math.sin(leap * Math.PI);
  return into;
}

const up = new Vector3(0, 1, 0);
const size = 2.8;
const over = 4.6;

export function createRescue(detail: number): Rescue {
  const group = new Group();
  group.name = "rescue";
  group.visible = false;
  const pair: (Runner | null)[] = [null, null];
  const chariot = createChariot();
  group.add(chariot.group);
  let asked = false;
  const chair = createHung();
  const at = new Vector3();
  const held = rings.map(() => new Vector3());
  return {
    group,
    hide() {
      group.visible = false;
    },
    prepare() {
      if (asked) return;
      asked = true;
      chariot.prepare();
      (["ghost", "acid"] as DragonId[]).forEach((id, k) => {
        void loadDragon(id).then((model) => {
          const runner = createRunner(model, id, detail, size);
          group.add(runner.rig.root);
          pair[k] = runner;
          if (id === "ghost")
            runner.rig.root.traverse((part) => {
              if (
                !(part instanceof Mesh) ||
                !(part.material instanceof MeshStandardMaterial)
              )
                return;
              part.material.emissive.set("#5a86c8");
              part.material.emissiveIntensity = 0.35;
            });
        });
      });
    },
    update(s, time, dt, lamps) {
      group.visible = s > giantBeats.calls && s < giantBeats.bows;
      if (!group.visible) return;
      hangs(s, time, chair);
      pair.forEach((runner, k) => {
        if (runner === null) return;
        const side = k === 0 ? 1 : -1;
        const come = Math.max(
          0,
          Math.min(
            1,
            (s - giantBeats.swoop + 0.3) /
              (giantBeats.low - giantBeats.swoop + 0.3),
          ),
        );
        // One over each side of it, taking its weight.
        const left = 1 - ease(come);
        at.set(side * (1.15 + 0.5 * left), over + 0.7 * left, 0.25)
          .applyAxisAngle(up, chair.yaw)
          .add(chair.at);
        const gone = Math.max(0, s - giantBeats.taken);
        at.y += 0.1 * Math.sin(time * 7 + k * 2);
        // The way its front is, and then the way they are going.
        const heading = chair.yaw + 0.16 * side * Math.sin(time * 0.9);
        const pose = neutral();
        const beat = Math.sin(time * 15 + k * 1.4);
        pose.wings = 1.15;
        pose.flap = 0.72 * beat;
        pose.rear = 0.5 * ease((come - 0.6) / 0.3) * (1 - 0.4 * ease(gone));
        pose.neck = 0.2;
        pose.head = -0.35 * ease((come - 0.7) / 0.3);
        pose.jaw = 0.3 + 0.3 * Math.max(0, beat);
        pose.lids = -0.4;
        pose.tailLift = -0.5;
        pose.tailSwing = 0.4 * Math.sin(time * 5 + k);
        // A chain in each paw.
        for (const index of [pawFL, pawFR]) {
          const paw = pose.paws[index];
          if (paw === undefined) continue;
          paw.free = 1;
          paw.y = -0.1;
          paw.z = -0.02;
          paw.pitch = 0.5;
        }
        runner.step(at, heading, dt, time, {
          fly: 1,
          pose: { stance: pose, weight: 1 },
        });
        runner.rig.root.updateMatrixWorld(true);
        const first = k === 0 ? 2 : 0;
        const { frontLowL, frontLowR } = runner.rig.bones;
        held[first]?.setFromMatrixPosition(frontLowL.matrixWorld);
        held[first + 1]?.setFromMatrixPosition(frontLowR.matrixWorld);
      });
      if (pair.every((runner) => runner !== null))
        chariot.update(s, time, held, lamps);
    },
  };
}
