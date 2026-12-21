import { Color, type Group, type PerspectiveCamera, Vector3 } from "three";

import { createRunner, type Runner } from "../cast/runner.ts";
import { type Dragon, dragons } from "../dragons/catalog.ts";
import type { DragonModel } from "../dragons/load.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { placeAt, planCast } from "./plan.ts";
import { buildOpeningSet, portalZ } from "./set.ts";

// The opening, before the title: night, a forest on fire, and the Pocket Dragons asleep in a clearing as the flames close in. They wake
// one by one and bolt down a path of scorched earth for a portal of light, a wall of fire sweeping after them, embers streaming past: the
// fastest out in front, the flyers in the air, the rest hopping and weaving. Each leaps into the portal and is gone in a flash, and the
// title comes in. Three shots, each one moving: a low wide shot of the clearing as they wake, a tracking shot alongside the pack, and a low
// shot from behind as they leap.
export interface Opening {
  readonly group: Group;
  // Where the camera looks now (the pack, or the portal), for the light that follows the action.
  readonly focus: Vector3;
  // Plays the opening at `t` seconds: points the camera (and says its lens), writes the flames from glow 0 (returning how many), and
  // adds its lamps.
  frame(
    t: number,
    dt: number,
    camera: PerspectiveCamera,
    glows: Glows,
    fire: Particles,
    dust: Particles,
    lamps: Lamp[],
  ): { readonly glows: number; readonly lens: number };
  dispose(): void;
}

// When the title comes in, and when the opening is over.
export const titleAt = 7.2;
export const openingSeconds = 9.6;

// Far from the Depths, so the two never meet in a picture.
const base = new Vector3(400, 0, 0);
const castScale = 1.45;

const flameColour = new Color("#ff8a2a");
const haloColour = new Color("#ff5a14");
const wallColour = new Color("#ffb04a");
const portalColour = new Color("#7ff4ff");
const spot = new Vector3();
const push = new Vector3();
const eye = new Vector3();
const look = new Vector3();

const lamp = (at: Vector3, colour: string, power: number, reach: number) => ({
  at: at.clone().add(base),
  colour: new Color(colour),
  flicker: 1,
  power,
  reach,
});

export interface CastModel {
  readonly dragon: Dragon;
  readonly model: DragonModel;
}

// The cast, in the catalogue's order; on the lightest setting only the first eight run.
export const castFor = (detail: number): readonly Dragon[] =>
  detail > 0 ? dragons : dragons.slice(0, 8);

export function createOpening(
  models: readonly CastModel[],
  detail: number,
): Opening {
  const set = buildOpeningSet();
  set.group.position.copy(base);
  const plans = planCast(models.map((entry) => entry.dragon));
  const runners: Runner[] = models.map((entry) => {
    const runner = createRunner(
      entry.model,
      entry.dragon.id,
      detail,
      castScale,
    );
    set.group.add(runner.rig.root);
    return runner;
  });
  const treeLamps = set.flames
    .filter((flame) => flame.at.y < 1)
    .map((flame) => lamp(flame.at, "#ff8a3a", 6, 4.5));
  const wallLamp = lamp(new Vector3(), "#ffa044", 18, 12);
  const portalLamp = lamp(set.portal, "#7ff4ff", 9, 9);
  const focus = new Vector3();
  return {
    dispose() {
      for (const runner of runners) runner.dispose();
      set.dispose();
    },
    focus,
    frame(t, dt, camera, glows, fire, dust, lamps) {
      // The cast: each where its plan puts it.
      let pack = 0;
      let packCount = 0;
      let tail = Number.POSITIVE_INFINITY;
      let flare = 0;
      runners.forEach((runner, i) => {
        const plan = plans[i];
        if (plan === undefined) return;
        const where = placeAt(plan, t);
        runner.rig.root.visible = where.shown;
        if (!where.shown) {
          flare = Math.max(flare, where.flare);
          return;
        }
        runner.step(where.at, where.heading, dt, t, where.over);
        runner.rig.root.scale.setScalar(castScale * where.scale);
        flare = Math.max(flare, where.flare);
        pack += where.at.z;
        packCount += 1;
        tail = Math.min(tail, where.at.z);
      });
      const packZ = packCount > 0 ? pack / packCount : portalZ;
      // The camera: the clearing as they wake, alongside the pack, then behind them as they leap.
      let lens = 50;
      if (t < 2.3) {
        eye.set(2.3 - t * 0.12, 0.95 - t * 0.05, -3.4 - t * 0.2);
        look.set(0, 0.35, -7.6);
      } else if (t < 5.1) {
        const k = (t - 2.3) / 2.8;
        eye.set(3.1 - k * 0.4, 1.1 + k * 0.1, packZ - 1.2 + k * 0.4);
        look.set(0, 0.5, packZ + 1.2);
        lens = 46;
      } else {
        const k = Math.min(1, (t - 5.1) / 3);
        eye.set(-1.05 + k * 0.35, 0.55 + k * 0.35, 2.4 + k * 1.2);
        look.set(0, 1.05, portalZ);
        lens = 56;
      }
      const shake = t > 2 && t < 7 ? 0.016 : 0.004;
      eye.x += Math.sin(t * 23) * shake;
      eye.y += Math.sin(t * 31 + 1) * shake;
      camera.position.copy(eye).add(base);
      camera.lookAt(look.add(base));
      focus.copy(t < 5.1 ? spot.set(0, 0, packZ) : set.portal).add(base);
      // The flames on the trees, flickering; a wall of fire chasing the pack; the portal's pull.
      let count = 0;
      const put = (
        at: Vector3,
        size: number,
        colour: Color,
        power: number,
        kind: 0 | 1,
      ) => {
        glows.set(count, push.copy(at).add(base), size, colour, power, kind);
        count += 1;
      };
      set.flames.forEach((flame, i) => {
        const flicker = 0.8 + 0.2 * Math.sin(t * 7 + i * 1.3);
        put(flame.at, flame.size * 1.5 * flicker, flameColour, 0.8, 1);
        if (i % 3 === 0) put(flame.at, flame.size * 2.4, haloColour, 0.16, 0);
      });
      const chase = Number.isFinite(tail) ? tail : portalZ;
      const wallZ = Math.min(-12 + Math.max(0, t - 1) * 2.6, chase - 3.4);
      for (let k = 0; k < 19; k += 1) {
        const x = -7.2 + k * 0.8 + Math.sin(k * 7.1) * 0.3;
        const tall = 1.3 + 0.9 * (0.5 + 0.5 * Math.sin(t * 4.3 + k * 1.7));
        const across = wallZ + Math.sin(k * 2.3) * 0.7;
        put(spot.set(x, tall * 0.42, across), tall, wallColour, 0.85, 1);
        if (k % 3 === 0) put(spot.set(x, 1, across), 3, haloColour, 0.18, 0);
      }
      for (let k = 0; k < 22; k += 1) {
        const a = t * 1.8 + (k / 22) * Math.PI * 2;
        const r = 1.9 - ((t * 0.6 + k * 0.37) % 1) * 1.5;
        spot.set(
          set.portal.x + Math.cos(a) * r,
          set.portal.y + Math.sin(a) * r,
          portalZ - 0.05,
        );
        put(spot, 0.12, portalColour, 1.1, 0);
      }
      for (let k = 0; k < 5; k += 1) {
        const flame =
          set.flames[(Math.floor(t * 60) * 5 + k) % set.flames.length];
        if (flame === undefined) continue;
        push.set(
          Math.sin(t * 9 + k) * 0.6,
          1.4 + k * 0.2,
          Math.cos(t * 7 + k) * 0.6,
        );
        fire.emit(spot.copy(flame.at).add(base), push, sprays.ember, 0.3);
      }
      push.set(Math.sin(t * 3) * 0.8, 2.2, 1.2);
      fire.emit(
        spot.set(Math.sin(t * 40) * 5, 0.6, wallZ).add(base),
        push,
        sprays.ember,
        0.6,
      );
      if (Math.floor(t * 30) % 2 === 0) {
        const flame = set.flames[Math.floor(t * 30) % set.flames.length];
        if (flame !== undefined)
          dust.emit(
            spot.copy(flame.at).add(base),
            push.set(0, 0.7, 0),
            sprays.dust,
            0.5,
          );
      }
      // The portal flares as each goes through.
      set.portalTime.value = t;
      set.portalFlare.value = flare;
      set.crowns.emissiveIntensity = 0.05 + 0.03 * Math.sin(t * 6);
      wallLamp.at.set(0, 1.4, wallZ).add(base);
      portalLamp.power = 9 + flare * 18;
      lamps.push(wallLamp, portalLamp, ...treeLamps);
      return { glows: count, lens };
    },
    group: set.group,
  };
}
