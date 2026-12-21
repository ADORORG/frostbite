import { Color, type Group, type PerspectiveCamera, Vector3 } from "three";

import { ease } from "../beast/stance.ts";
import { createRunner, type Runner } from "../cast/runner.ts";
import {
  type Dragon,
  dragonOf,
  type DragonId,
  dragons,
} from "../dragons/catalog.ts";
import type { DragonModel } from "../dragons/load.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { drawBlaze } from "./blaze.ts";
import { placeAt, rubbleZ, shotAt, shotStarts, vinesZ } from "./plan.ts";
import { buildIntroProps } from "./props.ts";
import { buildOpeningSet, portalZ } from "./set.ts";

// The opening, before the title: night, a forest on fire, and the Pocket Dragons running for their lives, in four cuts (see `plan.ts`):
// four asleep in a clearing, thrown awake by a burning tree crashing down; four bursting out of the blaze, flying and bounding; four
// blasting through a curtain of burning vines and a heap of rubble; and every one of them streaming into the portal. Each cut has its own
// moving camera: close and low on the sleepers, tracking alongside the four in the blaze, low behind the flyers, and wide by the portal.
export interface Opening {
  readonly group: Group;
  // Where the camera looks now, for the light that follows the action.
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
export const titleAt = 11.4;
export const openingSeconds = 14;

// Far from the Depths, so the two never meet in a picture.
const base = new Vector3(400, 0, 0);
const castScale = 1.45;
const eye = new Vector3();
const look = new Vector3();
const spot = new Vector3();
const push = new Vector3();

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

// The cast: every dragon; on the lightest setting, eight of those in the first three cuts.
const lightCast: readonly DragonId[] = [
  "tiger",
  "pinky",
  "ghost",
  "lightning",
  "speed",
  "shadow",
  "lava",
  "acid",
];
export const castFor = (detail: number): readonly Dragon[] =>
  detail > 0 ? dragons : lightCast.map((id) => dragonOf(id));

// Each cut's camera, from `k` (0 to 1 through the cut) and where the action is (`front`, the mean z of those in the picture).
// Where the camera is in each cut (k runs 0 to 1 through it), and its lens. 1: on the tiger's sleeping eyes, pulling out to the four in
// the burning clearing before the tree comes down. 2 and 3: ahead of the dragons looking back down the path (the portal behind the
// camera, out of the picture), as they charge out of the fire and then burst through the vines and rubble. 4: beside the line of
// dragons, tracking with them, then swinging round behind as they leap one by one into the portal dead ahead.
const closeEye = new Vector3(-0.72, 0.47, -8.3);
const closeLook = new Vector3(-0.75, 0.44, -8.85);
const wideEye = new Vector3();
const wideLook = new Vector3();
function aim(shot: 1 | 2 | 3 | 4, k: number, front: number): number {
  if (shot === 1) {
    const out = ease((k - 0.16) / 0.4);
    wideEye.set(1.7 - k * 0.3, 0.75 - k * 0.1, -6.9 - k * 0.4);
    wideLook.set(0, 0.3, -9.25);
    eye.lerpVectors(closeEye, wideEye, out);
    look.lerpVectors(closeLook, wideLook, out);
    return 26 + 18 * out;
  }
  if (shot === 2) {
    eye.set(0.9 - k * 0.3, 0.7, front + 2.7 - k * 0.3);
    look.set(0, 0.55, front - 1.4);
    return 50;
  }
  if (shot === 3) {
    eye.set(1.4 - k * 0.2, 0.42 + k * 0.1, 6.2);
    look.set(0, 0.95, 2.6 + k * 1.5);
    return 54;
  }
  const swing = ease((k - 0.42) / 0.38);
  const round = (swing * Math.PI) / 2;
  const reach = 1.9 + 1.4 * swing;
  eye.set(
    reach * Math.cos(round),
    0.85 + 0.45 * swing,
    front - reach * Math.sin(round),
  );
  look.set(0, 0.7 + 0.5 * swing, front + (portalZ - front) * swing);
  return 48 + 4 * swing;
}

export function createOpening(
  models: readonly CastModel[],
  detail: number,
): Opening {
  const set = buildOpeningSet();
  set.group.position.copy(base);
  const props = buildIntroProps();
  set.group.add(props.group);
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
  const flyers = models.map((entry) => entry.dragon.flight >= 8);
  const treeLamps = set.flames
    .filter((flame) => flame.at.y < 1)
    .map((flame) => lamp(flame.at, "#ff8a3a", 6, 4.5));
  const wallLamp = lamp(new Vector3(), "#ffa044", 18, 12);
  const rubbleLamp = lamp(new Vector3(0, 1.2, rubbleZ), "#ffa044", 12, 8);
  const portalLamp = lamp(set.portal, "#7ff4ff", 9, 9);
  const focus = new Vector3();
  let shake = 0;
  return {
    dispose() {
      for (const runner of runners) runner.dispose();
      props.dispose();
      set.dispose();
    },
    focus,
    frame(t, dt, camera, glows, fire, dust, lamps) {
      const shot = shotAt(t);
      let front = 0;
      let shown = 0;
      let flare = 0;
      runners.forEach((runner, i) => {
        const where = placeAt(runner.id, i, flyers[i] ?? false, t);
        runner.rig.root.visible = where.shown;
        flare = Math.max(flare, where.flare);
        if (!where.shown) return;
        runner.step(where.at, where.heading, dt, t, where.over);
        runner.rig.root.scale.setScalar(castScale * where.scale);
        front += where.at.z;
        shown += 1;
        // Breathing fire at what is in the way.
        if (!where.breathing) return;
        spot
          .copy(where.at)
          .add(push.set(0, 0.33 * castScale, 0.45 * castScale))
          .add(base);
        for (let k = 0; k < 3; k += 1)
          fire.emit(
            spot,
            push.set(Math.sin(t * 40 + k) * 0.6, 0.3, 7 + k),
            sprays.breath,
            0.06,
          );
      });
      front = shown > 0 ? front / shown : portalZ;
      const start = shotStarts[shot - 1] ?? 0;
      const end = shot === 4 ? titleAt : (shotStarts[shot] ?? titleAt);
      const lens = aim(shot, Math.min(1, (t - start) / (end - start)), front);
      shake = Math.max(shake * Math.exp(-6 * dt), props.update(t, fire, dust));
      const tremble = shake + (shot === 2 ? 0.014 : 0.004);
      eye.x += Math.sin(t * 23) * tremble;
      eye.y += Math.sin(t * 31 + 1) * tremble;
      camera.position.copy(eye).add(base);
      camera.lookAt(look.add(base));
      focus.copy(shot === 4 ? set.portal : spot.set(0, 0, front)).add(base);
      // The fire: fiercest in the second cut, the wall of flame always a few steps behind the action.
      const wallZ =
        shot === 1 ? -13 : shot === 4 ? -9 : Math.min(front - 3.2, vinesZ - 4);
      const fury = shot === 2 ? 1 : shot === 3 ? 0.6 : 0.3;
      const count = drawBlaze(set, base, t, wallZ, fury, glows, fire, dust);
      set.portalTime.value = t;
      set.portalFlare.value = flare;
      set.crowns.emissiveIntensity = 0.05 + 0.03 * Math.sin(t * 6);
      wallLamp.at.set(0, 1.4, wallZ).add(base);
      portalLamp.power = 9 + flare * 18;
      lamps.push(wallLamp, portalLamp, ...treeLamps);
      if (shot === 3) lamps.push(rubbleLamp);
      return { glows: count, lens };
    },
    group: set.group,
  };
}
