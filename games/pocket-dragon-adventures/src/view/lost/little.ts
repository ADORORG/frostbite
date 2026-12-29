import { Euler, Group, Quaternion, Vector3 } from "three";

import { sitStance } from "../beast/acts.ts";
import { neutral, pawFL, pawFR, type Stance } from "../beast/stance.ts";
import { createRunner, type Over, type Runner } from "../cast/runner.ts";
import { loadDragon } from "../dragons/load.ts";
import { brood } from "../lair/brood.ts";
import { between, ease, lostAt, lostBeats as b } from "./beats.ts";
import type { Hold } from "./hold.ts";

// The three little ones: each up out of its egg, blinking; then all of them afraid, with the sun coming; in Glitchy's arms; hanging on to it
// as it drifts; and out on the man's palms, looking about them.
export interface Little {
  readonly group: Group;
  prepare(): void;
  ready(): boolean;
  // `by` is Glitchy, whose arms they are in for some of it.
  update(s: number, time: number, dt: number, by: Group, hold: Hold): void;
}

const small = 0.56;
// Where each is held, against Glitchy (its own size), and which way it looks.
const held = [
  { at: new Vector3(0, 0.24, 0.17), way: 0 },
  { at: new Vector3(0.17, 0.2, 0.13), way: 0.5 },
  { at: new Vector3(-0.17, 0.2, 0.13), way: -0.5 },
] as const;
// And where each ends up on his palms, and what it looks at.
const down = [
  { at: new Vector3(0.1, 0.43, 0.5), way: 0.5 },
  { at: new Vector3(-0.42, 0.2, 0.78), way: 1.0 },
  { at: new Vector3(0.44, 0.18, 0.76), way: -0.75 },
] as const;

const hanging = (time: number, k: number): Stance => {
  const s = neutral();
  s.rear = 0.7;
  s.head = 0.1 + 0.12 * Math.sin(time * 1.3 + k * 2);
  s.headYaw = 0.5 * Math.sin(time * 0.8 + k * 2.4);
  s.tailCurl = 0.6;
  for (const index of [pawFL, pawFR]) {
    const paw = s.paws[index];
    if (paw === undefined) continue;
    paw.free = 1;
    paw.y = 0.05;
    paw.z = 0.08;
    paw.pitch = 0.4;
  }
  return s;
};

export function createLittle(detail: number): Little {
  const group = new Group();
  group.name = "little";
  const runners: (Runner | undefined)[] = [];
  let asked = false;
  const at = new Vector3();
  const other = new Vector3();
  const still = new Vector3();
  const turn = new Euler(0, 0, 0, "YXZ");
  const round = new Quaternion();
  const own = new Quaternion();
  return {
    group,
    prepare() {
      if (asked) return;
      asked = true;
      brood.forEach((id, k) => {
        void loadDragon(id).then((model) => {
          const runner = createRunner(model, id, detail, small);
          group.add(runner.rig.root);
          runners[k] = runner;
        });
      });
    },
    ready: () => runners.filter((one) => one !== undefined).length === 3,
    update(s, time, dt, by, hold) {
      runners.forEach((runner, k) => {
        const egg = hold.eggs[k];
        const arm = held[k];
        const palm = down[k];
        if (
          runner === undefined ||
          egg === undefined ||
          arm === undefined ||
          palm === undefined
        )
          return;
        const root = runner.rig.root;
        const out = s - egg.cracks;
        root.visible = out > 0;
        if (!root.visible) return;
        const taken = between(s, b.grabs, b.held);
        const landed = between(
          s,
          b.lands - 0.4 + 0.25 * k,
          b.lands + 1 + 0.3 * k,
        );
        const afraid =
          between(s, b.afraid, b.afraid + 0.5) *
          (1 - between(s, b.drifts, b.drifts + 2));
        const over: { -readonly [K in keyof Over]: Over[K] } = {
          fright: afraid * (1 - 0.6 * taken),
        };
        // In the egg: it looks at whoever is looking, then at the sun, then up at what has come.
        const seeing =
          0.35 * Math.sin(time * 0.9 + k * 2) * (1 - afraid) +
          1.45 *
            between(s, b.afraid, b.afraid + 0.5) *
            (k === 2 ? -1 : 1) *
            (1 - between(s, b.whole, b.grabs));
        at.copy(egg.at).add(lostAt);
        at.y +=
          0.2 +
          (k === 0 ? 0 : 0.07) +
          0.24 * Math.sin(ease(out / 0.4) * Math.PI) * (out < 0.4 ? 1 : 0);
        let heading = seeing;
        let pose = sitStance();
        pose.head += 0.22;
        if (taken > 0) {
          other
            .copy(arm.at)
            .multiply(by.scale)
            .applyQuaternion(by.quaternion)
            .add(by.position);
          at.lerp(other, taken);
          at.y += 0.25 * Math.sin(taken * Math.PI);
          heading *= 1 - taken;
          pose = hanging(time, k);
        }
        if (landed > 0) {
          other.copy(palm.at).add(lostAt);
          at.lerp(other, landed);
          at.y += 0.12 * Math.sin(landed * Math.PI);
          pose = sitStance();
          // One looks up at him, one about, one at Glitchy; later they lie down where they are.
          const sleepy = between(
            s,
            b.holds + 1.6 + 0.7 * k,
            b.holds + 3.4 + 0.7 * k,
          );
          pose.head += 0.3 - 0.5 * sleepy + 0.08 * Math.sin(time * 0.9 + k);
          pose.headYaw = 0.45 * Math.sin(time * 0.6 + k * 2.1) * (1 - sleepy);
          pose.sink += 0.05 * sleepy;
          pose.jaw =
            0.75 * Math.max(0, Math.sin(Math.min(1, sleepy * 1.4) * Math.PI));
          pose.lids = -0.2 + 1.1 * sleepy;
        }
        over.pose = { stance: pose, weight: 1 };
        // Each stands still as far as its legs know: it is moved, it does not walk.
        runner.step(still, 0, dt, time + k * 1.7, over);
        const pop = Math.min(1, out / 0.35);
        root.scale.setScalar(
          small * (1 + 1.4 * (pop - 1) ** 3 + 0.4 * (pop - 1) ** 2),
        );
        runner.rig.bones.head.scale.setScalar(1.22);
        turn.set(0, heading, 0);
        round.setFromEuler(turn);
        if (taken > 0) {
          turn.set(0, arm.way, 0);
          own.setFromEuler(turn).premultiply(by.quaternion);
          round.slerp(own, taken);
        }
        if (landed > 0) {
          turn.set(0, palm.way, 0);
          round.slerp(own.setFromEuler(turn), landed);
        }
        root.position.copy(at);
        root.quaternion.copy(round);
      });
    },
  };
}
