import { Color, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";

import { about, guardNeed, solidNow } from "../../rules/guards.ts";
import type { Guard, Lair, PlayState } from "../../rules/types.ts";
import { createRunner, type Runner } from "../cast/runner.ts";
import { neutral } from "../beast/stance.ts";
import type { DragonId } from "../dragons/catalog.ts";
import { loadDragon } from "../dragons/load.ts";
import { createBananaBunch } from "../fx/bananas.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Hero } from "../hero.ts";
import { metres } from "./build.ts";
import { createGlobs } from "./globs.ts";

// Defu's guards as they are seen: the official ghost and acid dragons under her spell (a red light in it), the ghosts paling to nothing and
// back, the acid ones spitting globs that arc over and lie smoking where they land; and her bananas. Toasted, a guard shakes the spell off
// in a burst of sparks, loops once for joy and flies away home.
export interface GuardsView {
  readonly group: Group;
  // Reads the models ahead of time.
  prepare(): void;
  // How far above the ground they still are, coming down out of Defu's ship (metres).
  descend(high: number): void;
  update(
    state: PlayState,
    lair: Lair,
    alpha: number,
    time: number,
    dt: number,
    hero: Hero,
    glows: Glows,
    from: number,
    fire: Particles,
    dust: Particles,
  ): number;
}

interface Seen {
  readonly runner: Runner;
  readonly materials: readonly MeshStandardMaterial[];
  readonly at: Vector3;
  heading: number;
  shown: number;
  spat: number;
  freed: number;
}

const size = 1.7;
const spell = new Color("#ff2a4a");
const freedom = new Color("#fff0a0");
const pale = new Color("#cfe4ff");
const green = new Color("#8dff3a");
const spot = new Vector3();
const push = new Vector3();
const homeSeconds = 2.6;

const materialsOf = (runner: Runner): MeshStandardMaterial[] => {
  const found: MeshStandardMaterial[] = [];
  runner.rig.root.traverse((part) => {
    if (part instanceof Mesh && part.material instanceof MeshStandardMaterial)
      found.push(part.material);
  });
  return found;
};

export function createGuards(detail: number): GuardsView {
  const group = new Group();
  group.name = "guards";
  const seen: Seen[] = [];
  let asked = false;
  const prepare = (): void => {
    if (asked) return;
    asked = true;
    // The first six guards are its three ghosts and its three acid dragons.
    (["ghost", "ghost", "ghost", "acid", "acid", "acid"] as DragonId[]).forEach(
      (id, k) =>
        void loadDragon(id).then((model) => {
          const runner = createRunner(model, id, detail, size);
          runner.rig.root.visible = false;
          group.add(runner.rig.root);
          seen[k] = {
            at: new Vector3(Number.NaN, 0, 0),
            freed: Number.NaN,
            heading: 0,
            materials: materialsOf(runner),
            runner,
            shown: 1,
            spat: -9,
          };
        }),
    );
  };
  let above = 0;
  let floor = -1;
  const bananas = createBananaBunch();
  const globs = createGlobs();
  group.add(globs.group);
  group.add(bananas.group);

  const drawGuard = (
    state: PlayState,
    guard: Guard,
    index: number,
    one: Seen,
    time: number,
    dt: number,
    hero: Hero,
    glows: Glows,
    from: number,
    fire: Particles,
  ): number => {
    const { runner } = one;
    if (Number.isNaN(one.at.x)) one.at.set(metres(guard.x), 0, metres(guard.z));
    const ghost = guard.kind === "ghost";
    if (about(guard)) {
      one.freed = Number.NaN;
      const close = 1 - Math.exp(-9 * dt);
      const dx = metres(guard.x) - one.at.x;
      const dz = metres(guard.z) - one.at.z;
      one.at.x += dx * close;
      one.at.z += dz * close;
      const want = Math.atan2(hero.at.x - one.at.x, hero.at.z - one.at.z);
      one.heading +=
        Math.atan2(Math.sin(want - one.heading), Math.cos(want - one.heading)) *
        (1 - Math.exp(-6 * dt));
      const there = solidNow(state, guard, index);
      one.shown += ((there ? 1 : 0.1) - one.shown) * (1 - Math.exp(-5 * dt));
      const heat = Math.min(1, guard.heat / guardNeed[guard.kind]);
      const hover = ghost
        ? 0.55 + 0.16 * Math.sin(time * 2.1 + index * 2)
        : 0.02;
      const spitting = 1 - Math.min(1, (time - one.spat) / 0.45);
      const pose = neutral();
      pose.jaw = ghost
        ? 0.25 + 0.2 * Math.sin(time * 3 + index)
        : 0.9 * spitting;
      pose.neck = 0.35 * spitting;
      pose.lids = -0.2;
      spot.copy(one.at).setY(hover + above * (1 + 0.12 * index));
      runner.step(spot, one.heading, dt, time, {
        ...(ghost || above > 0.05 ? { fly: 0.85 } : {}),
        ...(heat > 0.4 ? { fright: heat } : {}),
        pose: { stance: pose, weight: 0.55 },
      });
      runner.rig.root.visible = true;
      for (const material of one.materials) {
        material.transparent = ghost;
        material.opacity = ghost ? Math.max(0.05, 0.82 * one.shown) : 1;
        material.emissive.copy(ghost ? pale : green).lerp(freedom, heat);
        material.emissiveIntensity = (ghost ? 0.22 : 0.05) + 0.9 * heat;
      }
      // The spell she has on them.
      glows.set(
        from,
        spot.setY(spot.y + 0.75),
        1.1 * one.shown,
        spell,
        0.22 * one.shown * (1 - heat) + 0.02,
        0,
      );
      return from + 1;
    }
    if (Number.isNaN(one.freed)) {
      one.freed = time;
      for (let k = 0; k < 26; k += 1)
        fire.emit(
          spot.copy(one.at).setY(0.8),
          push.set(
            Math.cos(k * 2.4) * 3,
            2 + (k % 5) * 0.7,
            Math.sin(k * 2.4) * 3,
          ),
          k % 2 === 0 ? sprays.spark : sprays.pixel,
          0.3,
        );
    }
    // Free: up in a loop, and away over the wall.
    const t = time - one.freed;
    runner.rig.root.visible = t < homeSeconds;
    if (!runner.rig.root.visible) return from;
    const loop = Math.min(1, t / 1.1) * Math.PI * 2;
    const away = Math.max(0, t - 1.1);
    spot.set(
      one.at.x +
        Math.sin(loop) * 1.1 +
        Math.sign(one.at.x || 1) * away * away * 7,
      0.8 + (1 - Math.cos(loop)) * 1.2 + away * 5,
      one.at.z + away * 5,
    );
    for (const material of one.materials) {
      material.transparent = ghost;
      material.opacity = 1;
      material.emissive.copy(freedom);
      material.emissiveIntensity = 0.5 * Math.max(0, 1 - t);
    }
    runner.step(spot, one.heading + loop, dt, time, { fly: 1, pitch: 0.4 });
    glows.set(from, spot, 1.6, freedom, 0.5 * Math.max(0, 1 - t * 0.6), 0);
    return from + 1;
  };

  return {
    group,
    descend(high) {
      above = high;
    },
    prepare,
    update(state, lair, alpha, time, dt, hero, glows, from, fire, dust) {
      let glow = from;
      group.visible = lair.stage < 3;
      if (!group.visible) return glow;
      // On a floor of their own they start afresh.
      if (lair.stage !== floor)
        for (const one of seen) {
          one.at.x = Number.NaN;
          one.freed = Number.NaN;
        }
      floor = lair.stage;
      const ghosts = lair.guards.filter((guard) => guard.kind === "ghost");
      const acids = lair.guards.filter((guard) => guard.kind === "acid");
      for (let k = 0; k < 6; k += 1) {
        const one = seen[k];
        const guard = k < 3 ? ghosts[k] : acids[k - 3];
        if (one === undefined) continue;
        if (guard === undefined) {
          one.runner.rig.root.visible = false;
          continue;
        }
        // It spat: a new glob is in the air for the place it is looking at.
        if (
          guard.kind === "acid" &&
          guard.rest - state.world > 125 &&
          time - one.spat > 2
        )
          one.spat = time;
        glow = drawGuard(
          state,
          guard,
          lair.guards.indexOf(guard),
          one,
          time,
          dt,
          hero,
          glows,
          glow,
          fire,
        );
      }
      glow = globs.update(state, lair, alpha, glows, glow, dust);
      // Her bananas are drawn as the bunch in the Depths is.
      const loose = lair.guards
        .filter((guard) => guard.kind === "banana")
        .slice(-16)
        .map((guard) => ({
          fled: false,
          gone: guard.gone,
          out: 0,
          rest: guard.rest,
          x: guard.x,
          z: guard.z,
        }));
      bananas.update({ ...state, bananas: loose }, time, dt, hero, fire, dust);
      return glow;
    },
  };
}
