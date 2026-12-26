import {
  AdditiveBlending,
  BackSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import { flutePieces, helperTicks } from "../../rules/relics.ts";
import { countOf } from "../../rules/state.ts";
import { ticksPerSecond } from "../../rules/constants.ts";
import type { PlayState } from "../../rules/types.ts";
import { borneNow } from "../beast/borne.ts";
import { ease } from "../beast/stance.ts";
import { createRunner, type Runner } from "../cast/runner.ts";
import { dragons, type DragonId } from "../dragons/catalog.ts";
import { loadDragon } from "../dragons/load.ts";
import type { Hero } from "../hero.ts";
import { type Particles, sprays } from "./particles.ts";

// The dragon the flute calls: one of the strongest fliers among the Pocket Dragons (never the one being played), a new one each call, and
// grown (bigger than the dragon). It dives in from high behind it, breathes a ring of fire round the dragon (the rules' burst), circles
// it while a shield of light holds round it, then climbs away the way it came. Called while the Depths come down it picks the dragon up and
// flies it over the next few traps. Its model is read once the flute is nearly whole, so it never stalls the call.
export interface Helper {
  readonly group: Group;
  update(
    state: PlayState,
    time: number,
    dt: number,
    hero: Hero,
    fire: Particles,
  ): void;
}

export const helperSeconds = helperTicks / ticksPerSecond;
const fliers: readonly DragonId[] = [...dragons]
  .sort((a, b) => b.flight - a.flight)
  .map((dragon) => dragon.id);

// Who answers the `call`th call (from 1) when `playing` is being played.
export function helperFor(call: number, playing: DragonId): DragonId {
  const others = fliers.filter((id) => id !== playing);
  return others[(call - 1) % others.length] ?? playing;
}

// Where the helper is `s` seconds into its stay, round a dragon at `hero` facing `yaw`, and whether it breathes.
export function helperPath(
  s: number,
  hero: Vector3,
  yaw: number,
  at: Vector3,
): boolean {
  // Behind the dragon (whence it comes), and to its side.
  const behind = { x: -Math.sin(yaw), z: Math.cos(yaw) };
  const side = { x: -behind.z, z: behind.x };
  if (s < 0.8) {
    // Diving in from high behind the dragon.
    const k = s / 0.8;
    const reach = 7 - 5.2 * k;
    at.set(
      hero.x + behind.x * reach + side.x * 1.2 * k,
      hero.y + 5 - 3 * k,
      hero.z + behind.z * reach + side.z * 1.2 * k,
    );
    return false;
  }
  if (s < helperSeconds - 0.8) {
    const start = Math.atan2(
      behind.x * 1.8 + side.x * 1.2,
      behind.z * 1.8 + side.z * 1.2,
    );
    const round = start + (s - 0.8) * 2.1;
    at.set(
      hero.x + Math.sin(round) * 2.2,
      hero.y + 2 + Math.sin(s * 3) * 0.15,
      hero.z + Math.cos(round) * 2.2,
    );
    return s < 1.7;
  }
  const k = (s - (helperSeconds - 0.8)) / 0.8;
  at.set(
    hero.x + behind.x * 5 * k,
    hero.y + 2 + 5 * k,
    hero.z + behind.z * 5 * k,
  );
  return false;
}

export function createHelper(detail: number): Helper {
  const group = new Group();
  group.name = "helper";
  const shield = new Mesh(
    new SphereGeometry(0.8, 24, 16),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: "#9ff8ff",
      depthWrite: false,
      opacity: 0,
      side: BackSide,
      transparent: true,
    }),
  );
  group.add(shield);
  const runners = new Map<DragonId, Runner>();
  const asked = new Set<DragonId>();
  const at = new Vector3();
  const last = new Vector3();
  const held = new Vector3();
  const mouth = new Vector3();
  const push = new Vector3();
  let flying: Runner | null = null;
  let calls = 0;
  let since = Number.POSITIVE_INFINITY;
  const fetch = (id: DragonId): void => {
    if (asked.has(id)) return;
    asked.add(id);
    void loadDragon(id).then((model) => {
      const runner = createRunner(model, id, detail, 2.4);
      runner.rig.root.visible = false;
      group.add(runner.rig.root);
      runners.set(id, runner);
    });
  };
  return {
    group,
    update(state, time, dt, hero, fire) {
      const playing = hero.choice().dragon;
      // Read the next helper's model once the flute is nearly whole.
      if (countOf(state.relics & flutePieces) >= 3)
        fetch(helperFor(state.calls + 1, playing));
      if (state.calls < calls) calls = state.calls;
      if (state.calls > calls) {
        calls = state.calls;
        since = 0;
        if (flying !== null) flying.rig.root.visible = false;
        flying = runners.get(helperFor(calls, playing)) ?? null;
      } else since += dt;
      const staying = since < helperSeconds && state.helper > 0;
      const material = shield.material;
      material.opacity = staying
        ? 0.1 * Math.min(1, since * 3) * (0.8 + 0.2 * Math.sin(time * 8))
        : Math.max(0, material.opacity - dt);
      shield.position.set(hero.at.x, hero.at.y + 0.5, hero.at.z);
      shield.visible = material.opacity > 0.005;
      if (flying === null) return;
      flying.rig.root.visible = since < helperSeconds || borneNow(state) > 0;
      if (!flying.rig.root.visible) return;
      last.copy(at);
      const holds = borneNow(state);
      const breathes =
        helperPath(since, hero.at, hero.yaw(), at) && holds === 0;
      // On the way out it does not circle: it takes hold, and flies ahead with the dragon in its claws.
      if (holds > 0)
        at.lerp(
          held.set(hero.at.x - 0.05, hero.at.y + 1.28 * holds + 0.7, hero.at.z),
          ease(holds),
        );
      const heading =
        holds > 0.5
          ? -Math.PI / 2
          : Math.atan2(at.x - last.x, -(at.z - last.z));
      flying.step(at, Number.isFinite(heading) ? heading : 0, dt, time, {
        fly: 1,
      });
      if (!breathes) return;
      // A ring of fire round the dragon, breathed down from above.
      mouth.copy(at).setY(at.y - 0.2);
      for (let k = 0; k < 6; k += 1) {
        const round = time * 9 + k;
        push.set(
          hero.at.x + Math.sin(round) * 1.4 - mouth.x,
          hero.at.y - mouth.y,
          hero.at.z + Math.cos(round) * 1.4 - mouth.z,
        );
        fire.emit(mouth, push.multiplyScalar(3), sprays.breath, 0.08);
      }
      fire.emit(mouth, push.set(0, -6, 0), sprays.core, 0.05);
    },
  };
}
