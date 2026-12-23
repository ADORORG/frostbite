import { Group, Vector3 } from "three";

import { toHose } from "../../rules/hoses.ts";
import { incubator } from "../../rules/level.ts";
import type { PlayState } from "../../rules/types.ts";
import { ease } from "../beast/stance.ts";
import { createRunner, type Over, type Runner } from "../cast/runner.ts";
import type { DragonId } from "../dragons/catalog.ts";
import { loadDragon } from "../dragons/load.ts";
import type { Hero } from "../hero.ts";
import { heightAt } from "../world/relief.ts";
import { metres } from "./build.ts";
import { newborn } from "./newborn.ts";

// The three hatchlings once they are out and about (the dragons that hatched: Space, Water and Pinky, small, with big heads). On the
// savanna they play: chasing each other round the incubator, tumbling, hopping, stopping to look up at the dragon. Then they follow it, a
// little string of them running along behind wherever it goes, bunching up round it when it stops. Three more (Two-Face, Ice and Blinky) join
// them out of the coloured stones on the Lair's loading floor.
export interface Brood {
  readonly group: Group;
  prepare(): void;
  // `playing` is how much they play rather than follow (0 to 1). Up on the wing (`flying`) they keep about the dragon wherever it is, on the
  // ancient one's brow, to either side of the horns.
  update(
    state: PlayState,
    hero: Hero,
    time: number,
    dt: number,
    playing: number,
    flying?: boolean,
    alpha?: number,
  ): void;
  hide(): void;
  places(): readonly Vector3[];
}

export const brood: readonly DragonId[] = ["space", "water", "pinky"];
// Those out of the stones, by the stone: rose, blue and gold.
export const newcomers: readonly DragonId[] = ["twoFace", "ice", "blinky"];
const everyone = [...brood, ...newcomers];
const small = 0.92;
// Up and over the hoses on the engine floor, those being as high as they are.
const overHose = (state: PlayState, { x, z }: Vector3): number => {
  if (state.lair?.stage !== 1) return 0;
  const off = Math.sqrt(toHose({ x: x * 1_000, z: z * 1_000 })) / 1_000;
  return 0.36 * ease((0.75 - off) / 0.55);
};
const up = new Vector3(0, 1, 0);
// Where each flies: to its left, over it, ahead of it.
const flock = [
  [3.5, 0.7, -1.3],
  [-3.4, 1, -1.8],
  [-1.9, 2.7, -2.6],
  [4.6, 2.4, -2.9],
  [-4.7, 2.7, -3.3],
  [2.1, 3.5, -3.6],
] as const;
const headed = 1.24;

export function createBrood(detail: number): Brood {
  const group = new Group();
  group.name = "brood";
  const runners: (Runner | undefined)[] = [];
  let asked = false;
  // Where the dragon has been, a step at a time, for them to run along.
  const trail: Vector3[] = [];
  const places = everyone.map(() => new Vector3(Number.NaN, 0, 0));
  const headings = everyone.map(() => 0);
  const want = new Vector3();
  const nose = new Vector3();
  const airborne = everyone.map(() => 0);
  const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
  return {
    group,
    hide: () => {
      group.visible = false;
    },
    places: () => places,
    prepare() {
      if (asked) return;
      asked = true;
      everyone.forEach(
        (id, k) =>
          void loadDragon(id).then((model) => {
            const runner = createRunner(model, id, detail, small);
            group.add(runner.rig.root);
            runners[k] = runner;
          }),
      );
    },
    update(state, hero, time, dt, playing, flying = false, alpha = 1) {
      group.visible = true;
      const head = trail[0];
      const jumped = head !== undefined && head.distanceTo(hero.at) > 6;
      if (jumped) trail.length = 0;
      if (trail[0] === undefined || trail[0].distanceTo(hero.at) > 0.14) {
        trail.unshift(hero.at.clone());
        if (trail.length > 60) trail.pop();
      }
      const yaw = hero.yaw();
      nose.set(0, 0, 1).applyQuaternion(hero.group.quaternion);
      const heading = Math.atan2(nose.x, nose.z);
      places.forEach((place, k) => {
        const runner = runners[k];
        const born =
          k < brood.length ? "off" : newborn(state, alpha, k - 3, time);
        if (runner !== undefined) runner.rig.root.visible = born !== "gone";
        if (born === "gone") return;
        if (born !== "off") {
          place.set(born.x, born.y, born.z);
          headings[k] = born.facing;
          runner?.step(place, born.facing, dt, time + k * 1.7, born.over);
          runner?.rig.bones.head.scale.setScalar(headed);
          return;
        }
        const back = trail[Math.min(trail.length - 1, 7 + k * 6)] ?? hero.at;
        want.copy(back);
        // Side by side a little; and when the dragon stands, round it.
        const wide = ((k % 3) - 1) * 0.55 + (k > 2 ? 0.2 : 0);
        want.x += Math.cos(yaw) * wide;
        want.z += Math.sin(yaw) * wide;
        let over: Over = {};
        if (playing > 0) {
          const round = time * (0.95 + 0.13 * k) + (k * Math.PI * 2) / 3;
          const reach = 2.5 + 0.9 * Math.sin(time * 0.6 + k * 2) + 0.3 * k;
          const game = (time * 0.21 + k * 0.37) % 1;
          const px = metres(incubator.x) + Math.cos(round) * reach;
          const pz = metres(incubator.z) + Math.sin(round) * reach;
          want.x += (px - want.x) * playing;
          want.z += (pz - want.z) * playing;
          if (game > 0.7 && game < 0.8) over = { hop: (game - 0.7) / 0.1 };
          else if (game > 0.3 && game < 0.38)
            over = { roll: (game - 0.3) / 0.08 };
        } else if (hero.speed() < 0.3 && (time + k * 1.7) % 5 < 0.6)
          over = { hop: ((time + k * 1.7) % 5) / 0.6 };
        if (flying) {
          const [x, y, z] = flock[k] ?? [0, 0, 0];
          want
            .set(
              x + 0.3 * Math.sin(time * 1.3 + k * 2),
              y + 0.35 * Math.sin(time * 1.9 + k * 2.4),
              z + 0.4 * Math.sin(time * 0.9 + k),
            )
            .applyAxisAngle(up, heading)
            .add(hero.at);
          over = { fly: 1 };
        }
        if (Number.isNaN(place.x) || jumped || place.distanceTo(want) > 9)
          place.copy(want);
        const was = place.y;
        const dx = want.x - place.x;
        const dz = want.z - place.z;
        const far = Math.hypot(dx, dz);
        const step = Math.min(far, dt * Math.min(6.5, 0.6 + far * 3.2));
        if (flying) {
          place.lerp(want, 1 - Math.exp(-9 * dt));
          airborne[k] = 1;
        } else if (far > 0.05) {
          place.x += (dx / far) * step;
          place.z += (dz / far) * step;
        }
        // Down again a little at a time.
        airborne[k] = Math.max(0, (airborne[k] ?? 0) - dt * 0.8);
        const floor =
          heightAt(place.x, place.z) +
          overHose(state, place) +
          (over.hop === undefined ? 0 : 0.5 * Math.sin(over.hop * Math.PI));
        if (!flying) {
          const down = airborne[k] ?? 0;
          place.y = down > 0 ? Math.max(floor, was - dt * 6) : floor;
          if (place.y > floor + 0.1) over = { fly: 1 };
        }
        const facing = flying
          ? heading
          : far > 0.12
            ? Math.atan2(dx, dz)
            : Math.atan2(hero.at.x - place.x, hero.at.z - place.z);
        headings[k] =
          (headings[k] ?? 0) +
          wrap(facing - (headings[k] ?? 0)) * (1 - Math.exp(-9 * dt));
        if (runner === undefined) return;
        runner.step(place, headings[k] ?? 0, dt, time + k * 1.7, over);
        runner.rig.bones.head.scale.setScalar(headed);
      });
    },
  };
}
