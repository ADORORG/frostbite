import { Group, Mesh, MeshStandardMaterial, Vector3 } from "three";

import { neutral, ease, pawFL, pawFR } from "../beast/stance.ts";
import { createRunner, type Runner } from "../cast/runner.ts";
import type { DragonId } from "../dragons/catalog.ts";
import { loadDragon } from "../dragons/load.ts";
import { balconyAt, giantBeats } from "./giant-beats.ts";

// Defu's way out. She calls, and two of her dragons, a ghost and an acid one, come down out of the night, one from either side, back their
// wings over her, take her by the wrists and haul her up off her balcony, dipping with the weight of her, over the wall and away.
export interface Rescue {
  readonly group: Group;
  prepare(): void;
  update(s: number, time: number, dt: number): void;
  hide(): void;
}

// Where she is, `s` seconds in: on her balcony, shaking; then hauled up, down a little, up, and away over the wall.
export function carried(s: number, time: number, into: Vector3): Vector3 {
  const u = Math.max(0, s - giantBeats.taken);
  into.copy(balconyAt);
  if (u <= 0) {
    // Afraid, she backs away from the rail, and cannot keep still.
    const fear = ease((s - giantBeats.scared + 1.2) / 0.8);
    into.x += fear * (-0.35 + 0.008 * Math.sin(time * 41));
    into.z += fear * (-0.25 + 0.007 * Math.sin(time * 37 + 1));
    return into;
  }
  into.x += -0.35 - 0.34 * u * u;
  into.z += -0.25 - 0.3 * u * u;
  into.y +=
    0.75 * u + 0.36 * u * u - 0.5 * Math.sin(u * 4.4) * Math.exp(-u * 0.9);
  return into;
}

const size = 2.8;
const over = 3.75;

export function createRescue(detail: number): Rescue {
  const group = new Group();
  group.name = "rescue";
  group.visible = false;
  const pair: (Runner | null)[] = [null, null];
  let asked = false;
  const her = new Vector3();
  const at = new Vector3();
  const was = [new Vector3(), new Vector3()] as const;
  return {
    group,
    hide() {
      group.visible = false;
    },
    prepare() {
      if (asked) return;
      asked = true;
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
    update(s, time, dt) {
      group.visible = s > giantBeats.calls && s < giantBeats.bows;
      if (!group.visible) return;
      carried(s, time, her);
      pair.forEach((runner, k) => {
        if (runner === null) return;
        const side = k === 0 ? 1 : -1;
        const come = Math.max(
          0,
          Math.min(
            1,
            (s - giantBeats.swoop + 0.25 * k) /
              (giantBeats.taken - giantBeats.swoop),
          ),
        );
        // In from high over the wall, down in a curve, and up short over her.
        const left = 1 - ease(come);
        at.set(
          her.x + side * (1.05 + 9 * left * left),
          her.y + over + 9 * left - 1.6 * Math.sin(come * Math.PI),
          her.z - 0.1 - 13 * left,
        );
        const gone = Math.max(0, s - giantBeats.taken);
        at.y += 0.1 * Math.sin(time * 7 + k * 2);
        const before = was[k];
        const heading =
          come < 1 && before !== undefined && dt > 0
            ? Math.atan2(at.x - before.x, at.z - before.z)
            : // Away, turned out over the wall.
              0.12 * side + Math.PI * 1.22 * ease((gone - 0.5) / 1.6);
        before?.copy(at);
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
        // Reaching down for her.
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
      });
    },
  };
}
