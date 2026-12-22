import { Group, Vector3 } from "three";

import { incubator } from "../../rules/level.ts";
import type { PlayState } from "../../rules/types.ts";
import { createRunner, type Over, type Runner } from "../cast/runner.ts";
import type { DragonId } from "../dragons/catalog.ts";
import { loadDragon } from "../dragons/load.ts";
import type { Hero } from "../hero.ts";
import { heightAt } from "../world/relief.ts";
import { metres } from "./build.ts";

// The three hatchlings once they are out and about (the dragons that hatched: Space, Water and Pinky, small, with big heads). On the
// savanna they play: chasing each other round the incubator, tumbling, hopping, stopping to look up at the dragon. Then they follow it, a
// little string of them running along behind wherever it goes, bunching up round it when it stops.
export interface Brood {
  readonly group: Group;
  prepare(): void;
  // `playing` is how much they play rather than follow (0 to 1); `at` puts them somewhere else altogether (in a film).
  update(
    state: PlayState,
    hero: Hero,
    time: number,
    dt: number,
    playing: number,
    at?: readonly Vector3[],
  ): void;
  hide(): void;
  places(): readonly Vector3[];
}

export const brood: readonly DragonId[] = ["space", "water", "pinky"];
const small = 0.92;
const headed = 1.24;

export function createBrood(detail: number): Brood {
  const group = new Group();
  group.name = "brood";
  const runners: (Runner | undefined)[] = [];
  let asked = false;
  // Where the dragon has been, a step at a time, for them to run along.
  const trail: Vector3[] = [];
  const places = brood.map(() => new Vector3(Number.NaN, 0, 0));
  const headings = [0, 0, 0];
  const want = new Vector3();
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
      brood.forEach(
        (id, k) =>
          void loadDragon(id).then((model) => {
            const runner = createRunner(model, id, detail, small);
            group.add(runner.rig.root);
            runners[k] = runner;
          }),
      );
    },
    update(state, hero, time, dt, playing, at) {
      group.visible = true;
      const head = trail[0];
      const jumped = head !== undefined && head.distanceTo(hero.at) > 6;
      if (jumped) trail.length = 0;
      if (trail[0] === undefined || trail[0].distanceTo(hero.at) > 0.14) {
        trail.unshift(hero.at.clone());
        if (trail.length > 60) trail.pop();
      }
      const yaw = hero.yaw();
      places.forEach((place, k) => {
        const runner = runners[k];
        const back = trail[Math.min(trail.length - 1, 7 + k * 6)] ?? hero.at;
        want.copy(back);
        // Side by side a little; and when the dragon stands, round it.
        const wide = (k - 1) * 0.55;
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
        const given = at?.[k];
        if (given !== undefined) want.copy(given);
        if (Number.isNaN(place.x) || jumped || place.distanceTo(want) > 9)
          place.copy(want);
        const dx = want.x - place.x;
        const dz = want.z - place.z;
        const far = Math.hypot(dx, dz);
        const step = Math.min(far, dt * Math.min(6.5, 0.6 + far * 3.2));
        if (far > 0.05) {
          place.x += (dx / far) * step;
          place.z += (dz / far) * step;
        }
        place.y =
          given !== undefined
            ? given.y
            : heightAt(place.x, place.z) +
              (over.hop === undefined ? 0 : 0.5 * Math.sin(over.hop * Math.PI));
        const facing =
          far > 0.12
            ? Math.atan2(dx, dz)
            : Math.atan2(hero.at.x - place.x, hero.at.z - place.z);
        headings[k] =
          (headings[k] ?? 0) +
          wrap(facing - (headings[k] ?? 0)) * (1 - Math.exp(-9 * dt));
        if (runner === undefined) return;
        runner.step(place, headings[k] ?? 0, dt, time + k * 1.7, over);
        runner.rig.bones.head.scale.setScalar(headed);
      });
      void state;
    },
  };
}
