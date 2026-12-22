import {
  Color,
  type Group,
  type PerspectiveCamera,
  Vector2,
  Vector3,
} from "three";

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
import type { Burnt } from "./burnt.ts";
import { aim, eye, look } from "./camera.ts";
import { boulderAt, boulders, great } from "./hazards.ts";
import { createImpacts, impacts } from "./impacts.ts";
import { createPainter, type Painter } from "./painter.ts";
import { blinkyAt, burstAt, chargeFrom, fireFrom } from "./blinky.ts";
import { createGlass } from "./glass.ts";
import { castOf, placeAt, vinesBurstAt, vinesZ } from "./plan.ts";
import { buildOpeningSet } from "./set.ts";
import {
  finaleSeconds,
  pictureAt,
  shotAt,
  storyAt,
  titleStory,
} from "./story.ts";
import { buildWreck } from "./wreck.ts";

// The opening, before the title: night, a forest on fire, and the Pocket Dragons running for their lives, in four cuts (see `plan.ts`):
// four thrown awake as a burning tree comes down on them; four racing at the camera through a falling tree, crashing boughs and a bounding
// boulder; four fliers blasting through a burning thicket into a rockslide; every one of them streaming for the portal as a great boulder
// comes down on its very mouth, and Blinky swooping in to blow it to bits; and Blinky, left behind, with the title and the screen
// (`blinky.ts`). The picture slows for the nearest misses (`story.ts`).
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

// When the title comes in, and when the opening is over (on the picture's clock).
export const titleAt = pictureAt(titleStory);
export const openingSeconds = titleAt + finaleSeconds;

// Far from the Depths, so the two never meet in a picture.
const base = new Vector3(400, 0, 0);
const castScale = 1.45;
const spot = new Vector3();
const push = new Vector3();
const up = new Vector3(0, 1, 0);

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

// The cast: every dragon; on the lightest setting, Blinky and the twelve in the first three cuts.
const lightCast: readonly DragonId[] = [
  "blinky",
  ...castOf[1],
  ...castOf[2],
  ...castOf[3],
];
export const castFor = (detail: number): readonly Dragon[] =>
  detail > 0 ? dragons : lightCast.map((id) => dragonOf(id));

// Blinky's blast: light gathering at his mouth, then a bolt of it to the great boulder, thick and white at its heart.
const goldHot = new Color("#fff0b0");
const gold = new Color("#ffb02a");
const mouth = new Vector3();
function drawBlast(story: number, painter: Painter): void {
  if (story < chargeFrom || story > burstAt + 0.12 || great === undefined)
    return;
  const { at, heading } = blinkyAt(story);
  mouth
    .set(0, 0.36 * castScale, 0.42 * castScale)
    .applyAxisAngle(up, heading)
    .add(at);
  if (story < fireFrom) {
    const k = (story - chargeFrom) / (fireFrom - chargeFrom);
    painter.put(mouth, 0.25 + 0.75 * k, goldHot, 0.9, 0);
    painter.put(mouth, 0.9 + 1.3 * k, gold, 0.4, 0);
    // Drawn in from all round.
    for (let j = 0; j < 12; j += 1) {
      const near = 1 - ((story * 3.4 + j * 0.31) % 1);
      const a = j * 2.4 + story * 5;
      spot
        .set(Math.cos(a), Math.sin(a), 0.4 * Math.sin(a * 2))
        .multiplyScalar(1.3 * near)
        .add(mouth);
      painter.put(spot, 0.14 * (1.3 - near), goldHot, 0.9 * k, 0);
    }
    return;
  }
  const reach = Math.min(1, (story - fireFrom) / 0.07);
  const fade = 1 - Math.max(0, story - burstAt) / 0.12;
  const target = boulderAt(great, Math.min(story, burstAt));
  for (let j = 0; j < 22; j += 1) {
    const k = (j / 21) * reach;
    const wave = 0.05 * Math.sin(j * 1.9 - story * 90);
    spot.lerpVectors(mouth, target, k);
    spot.y += wave;
    painter.put(spot, 0.34 + 0.4 * k, goldHot, 0.75 * fade, 0);
    if (j % 2 === 0) painter.put(spot, 0.95 + 0.8 * k, gold, 0.32 * fade, 0);
  }
}

export function createOpening(
  models: readonly CastModel[],
  burnt: Burnt,
  detail: number,
): Opening {
  const set = buildOpeningSet(burnt, detail);
  set.group.position.copy(base);
  const wreck = buildWreck(burnt);
  set.group.add(wreck.group);
  const strikes = createImpacts();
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
    .filter((flame, i) => flame.at.y < 1.4 && i % 3 === 0)
    .map((flame) => lamp(flame.at, "#ff8a3a", 6, 4.5));
  const wallLamp = lamp(new Vector3(), "#ffa044", 18, 12);
  const dangerLamp = lamp(new Vector3(), "#ff8a34", 0, 7);
  const portalLamp = lamp(set.portal, "#ff9a4a", 7, 8);
  const glass = createGlass();
  set.group.add(glass.mesh);
  const blinky = runners.find((runner) => runner.id === "blinky") ?? null;
  // Everyone else has a place in the last run.
  const slots = runners
    .filter((runner) => runner !== blinky)
    .map((runner) => runner.id);
  const focus = new Vector3();
  let before = 0;
  let last = 0;
  // A lamp on whatever is nearest to doing harm: the flash of the last thing to land, else the boulder in the air.
  const lightDanger = (story: number): void => {
    dangerLamp.power = 0;
    for (const boulder of boulders)
      if (story > boulder.from && story < (boulder.burst ?? boulder.at + 1)) {
        dangerLamp.at.copy(boulderAt(boulder, story)).add(base);
        dangerLamp.power = boulder.radius > 1 ? 24 : 11;
      }
    for (const impact of impacts) {
      const since = story - impact.story;
      const at = impact.at[Math.floor(impact.at.length / 2)];
      if (since < 0 || since > 0.45 || at === undefined) continue;
      dangerLamp.at.copy(at).setY(Math.max(0.8, at.y)).add(base);
      dangerLamp.power = 5 + impact.flash * 5 * (1 - since / 0.45);
    }
  };
  return {
    dispose() {
      for (const runner of runners) runner.dispose();
      set.dispose();
    },
    focus,
    frame(t, dt, camera, glows, fire, dust, lamps) {
      const story = storyAt(t);
      // Everything that moves goes by the story's own step, slowing when it does.
      const step = story < before ? dt : Math.min(dt, story - before);
      before = story;
      const shot = shotAt(story);
      set.gate.visible = shot >= 4;
      const painter = createPainter(glows, base);
      let front = 0;
      let shown = 0;
      let flare = 0;
      runners.forEach((runner, i) => {
        const where = placeAt(
          runner.id,
          slots.indexOf(runner.id),
          flyers[i] ?? false,
          story,
        );
        runner.rig.root.visible = where.shown;
        flare = Math.max(flare, where.flare);
        if (!where.shown) return;
        runner.step(where.at, where.heading, step, story, where.over);
        runner.rig.root.scale.setScalar(castScale * where.scale);
        if (runner !== blinky) {
          front += where.at.z;
          shown += 1;
        }
        // Breathing fire at what is in the way.
        if (!where.breathing) return;
        spot
          .copy(where.at)
          .add(
            push
              .set(0, 0.33 * castScale, 0.45 * castScale)
              .applyAxisAngle(up, where.heading),
          )
          .add(base);
        for (let k = 0; k < 3; k += 1)
          fire.emit(
            spot,
            push
              .set(Math.sin(t * 40 + k) * 0.6, 0.3, 7 + k)
              .applyAxisAngle(up, where.heading),
            sprays.breath,
            0.06,
          );
      });
      front = shown > 0 ? front / shown : last;
      // The last run's camera hangs back from the portal's mouth.
      if (shot >= 4) front = Math.min(front, 3.6);
      last = front;
      const { lens, tip } = aim(shot, story, front, camera.aspect < 1);
      // The fire: fiercest in the second cut, the wall of flame always a few steps behind the action.
      const wallZ =
        shot === 1 ? -14.5 : shot >= 4 ? -9 : Math.min(front - 5, vinesZ - 4);
      const fury = shot === 2 ? 1 : shot === 3 ? 0.6 : 0.3;
      drawBlaze(set, painter, base, t, wallZ, fury, fire, dust);
      wreck.update(story, story, painter);
      const jolt =
        strikes.play(story, base, painter, fire, dust) +
        (shot < 4 ? 0.009 : shot === 4 ? 0.004 : 0.0012);
      drawBlast(story, painter);
      eye.x += Math.sin(t * 41) * jolt;
      eye.y += Math.sin(t * 53 + 1) * jolt;
      camera.position.copy(eye).add(base);
      camera.lookAt(look.add(base));
      camera.rotateZ(tip + Math.sin(t * 37) * jolt * 0.35);
      if (shot === 5 && blinky !== null) {
        camera.updateMatrixWorld();
        const seen = (at: Vector3): Vector2 => {
          spot.copy(at).project(camera);
          return new Vector2(spot.x, spot.y);
        };
        const { bones } = blinky.rig;
        glass.update(
          story - titleStory,
          [
            seen(bones.frontLowL.getWorldPosition(push)),
            seen(bones.frontLowR.getWorldPosition(push)),
          ],
          seen(
            (
              blinky.rig.root.getObjectByName("tong_02x") ?? bones.jaw
            ).getWorldPosition(push),
          ),
          camera.aspect,
        );
      } else glass.mesh.visible = false;
      focus.copy(shot >= 4 ? set.portal : spot.set(0, 0, front)).add(base);
      set.portalTime.value = t;
      set.portalFlare.value = flare;
      set.skyTime.value = t;
      burnt.clock.value = t;
      burnt.heat.value =
        1 + 0.5 * Math.exp(-6 * Math.abs(story - vinesBurstAt));
      wallLamp.at.set(0, 1.4, wallZ + 1).add(base);
      portalLamp.power = shot >= 4 ? 7 + flare * 9 : 0;
      lightDanger(story);
      lamps.push(wallLamp, portalLamp, dangerLamp, ...treeLamps);
      return { glows: painter.count(), lens };
    },
    group: set.group,
  };
}
