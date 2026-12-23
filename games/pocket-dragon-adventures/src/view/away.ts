import { Color, Vector3 } from "three";

import { ticksPerSecond } from "../rules/constants.ts";
import { arriveMoment } from "../rules/moments.ts";
import { aloft, type Scene } from "../encore.ts";
import type { PlayState } from "../rules/types.ts";
import { spotHero } from "../spot.ts";
import type { Extras } from "./extras.ts";
import { flightAir } from "./flight/air.ts";
import type { Filming } from "./filming.ts";
import { breathe, towardCamera } from "./framing.ts";
import type { Glows } from "./fx/glow.ts";
import type { Particles } from "./fx/particles.ts";
import { novaSince, type PlasmaView } from "./fx/plasma.ts";
import type { Powers } from "./fx/powers.ts";
import type { Hero } from "./hero.ts";
import { giantAt } from "./lair/giant-beats.ts";
import { createLairView, type LairView } from "./lair/lair.ts";
import type { KeyLight, Lamp, Lighting } from "./lights.ts";
import { buildGarden, type Garden } from "./loft/garden.ts";
import { buildVault } from "./loft/vault.ts";
import { type ChaseView, createChaseView } from "./road/chase.ts";
import { createRoadCamera } from "./road/film.ts";
import { createKart } from "./road/kart.ts";
import { kartPose, skidPose, skyAt } from "./road/pose.ts";
import { lostAir } from "./lost/light.ts";
import { nights, type Place, placeOf } from "./nights.ts";
import type { Stage } from "./stage.ts";

// The places away from the Forgotten Depths: the sky garden over the Crossing, the canyon road and Defu's Lair. Each is made when it is
// first wanted, and while the dragon is in one the Depths are put away and this draws the frame instead, with the same dragon, lights and
// flying bits. In the Depths and out on the savanna it adds what belongs to them there: the broken ceiling and its vines, the hatchlings
// at play, and Defu's ship going over.
export interface AwayParts {
  readonly stage: Stage;
  readonly hero: Hero;
  readonly glows: Glows;
  readonly smoke: Glows;
  readonly fire: Particles;
  readonly dust: Particles;
  readonly lamps: Lamp[];
  readonly lighting: Lighting;
  readonly plasma: PlasmaView;
  readonly powers: Powers;
  readonly extras: Extras;
  readonly filming: Filming;
}
export interface AwayFrame {
  readonly state: PlayState;
  readonly previous: PlayState;
  readonly alpha: number;
  readonly running: boolean;
  readonly dt: number;
  readonly time: number;
  readonly scene: Scene | null;
}
export interface Away {
  // Whether the dragon is somewhere else than the Depths and the savanna.
  is(state: PlayState): boolean;
  // Draws the frame there (all but the last stroke); the lens it is seen through.
  show(frame: AwayFrame): number;
  // What it adds to the Depths and the savanna; the glows after its own, how hard the camera shakes, and where it should look.
  beside(
    frame: AwayFrame,
    from: number,
  ): {
    readonly glows: number;
    readonly shake: number;
    readonly glance: Vector3 | null;
  };
}

const still = new Vector3();
const sky = new Vector3(giantAt.x + 1.5, 8.4, giantAt.z + 2);

export function createAway(parts: AwayParts): Away {
  const { dust, extras, fire, glows, hero, lamps, lighting, stage } = parts;
  const { camera, scene, quality } = stage;
  const vault = buildVault();
  const lair: LairView = createLairView(quality.detail);
  scene.add(vault.group, lair.group);
  const kart = createKart();
  scene.add(kart.group, kart.marks);
  kart.group.visible = false;
  const roadCamera = createRoadCamera();
  let road: ChaseView | null = null;
  let garden: Garden | null = null;
  let endedAt = Number.NaN;
  const look = new Vector3();
  const air = (
    colour: Color,
    thick: number,
    sky: Color,
    bright: number,
    key: KeyLight,
    time: number,
    focus = hero.at,
  ): void => {
    stage.air(colour, thick);
    stage.sky.color.copy(sky);
    stage.sky.intensity = bright;
    lighting.update(lamps, focus, time, 0, key);
  };
  const seen = (place: Place): void => {
    lair.group.visible = place === "lair" || place === null;
    kart.group.visible = place === "road";
    kart.marks.visible = place === "road" || place === "lair";
    vault.group.visible = vault.group.visible && place === null;
    if (road !== null) road.group.visible = place === "road";
    if (garden !== null) garden.group.visible = place === "garden";
    extras.group.visible = place !== "road";
    camera.near = place === null ? 0.05 : 0.08;
    camera.far = place === null ? 120 : 420;
  };
  return {
    beside(frame, from) {
      const { alpha, dt, state, time } = frame;
      seen(null);
      const shaken = vault.update(state, alpha, time, dust, fire);
      if (vault.lamp.power > 0.01) lamps.unshift(vault.lamp);
      if (state.phase === "escape" || state.phase === "out") lair.prepare();
      const drawn = lair.update({
        alpha,
        camera,
        dt,
        dust,
        fire,
        from,
        glows,
        hero,
        lamps,
        scene: frame.scene,
        state,
        time,
      });
      return {
        glance: lair.overhead(),
        glows: drawn.glows,
        shake: shaken + drawn.shake,
      };
    },
    is: (state) => placeOf(state) !== null,
    show(frame) {
      const { alpha, dt, previous, running, state, time } = frame;
      const place = placeOf(state);
      if (place === "road" && road === null) {
        road = createChaseView(quality.amount, kart);
        scene.add(road.group);
      }
      if (place === "garden" && garden === null) {
        garden = buildGarden(quality.amount);
        scene.add(garden.group);
      }
      seen(place);
      hero.group.visible = true;
      lamps.length = 0;
      hero.update(state, previous, alpha, dt, time, {
        arrive: 1,
        charged: novaSince(state, alpha),
        live: running && !(frame.scene && aloft(frame.scene.mood)),
        toward: towardCamera(hero, camera.position),
      });
      const breath =
        state.breathing && frame.scene?.blowing !== true
          ? breathe(hero, fire, time, look, dust)
          : null;
      if (breath !== null)
        lamps.push({
          at: breath,
          colour: ember,
          flicker: 1,
          power: 22,
          reach: 9,
        });
      let glow = 0;
      let shake = 0;
      const pose = kartPose(state, previous, alpha, time);
      if (place === "road" && road !== null && pose !== null) {
        const drawn = road.update({
          alpha,
          dt,
          dust,
          eye: camera.position,
          fire,
          from: glow,
          glows,
          lamps,
          pose,
          state,
          time,
        });
        glow = drawn.glows;
        shake += drawn.shake;
      } else if (place === "lair") {
        const drawn = lair.update({
          alpha,
          camera,
          dt,
          dust,
          fire,
          from: glow,
          glows,
          hero,
          lamps,
          state,
          scene: frame.scene,
          time,
        });
        glow = drawn.glows;
        shake += drawn.shake;
        // The kart, sliding in, and then where it was left.
        const since = (state.tick - state.momentAt + alpha) / ticksPerSecond;
        const parked = state.chase !== null && state.lair?.stage === 0;
        kart.group.visible = parked;
        if (parked)
          glow = kart.update(
            state,
            skidPose(state.moment === arriveMoment ? since : 99),
            skyAt(state, 9_000),
            time,
            dt,
            glows,
            glow,
            lamps,
            fire,
            dust,
          );
      } else if (garden !== null)
        glow = garden.update(state, time, glows, glow, lamps, fire);
      glow += parts.plasma.update(
        state,
        alpha,
        time,
        hero.at,
        glows,
        glow,
        fire,
      );
      const powered = parts.powers.update(
        state,
        alpha,
        time,
        dt,
        hero,
        glows,
        glow,
        fire,
        dust,
      );
      glow += powered.glows;
      shake +=
        extras.update(state, previous, time, dt, hero, fire, dust) +
        parts.plasma.shake() +
        powered.shake;
      glow += fire.update(dt, glows, glow);
      glows.clearFrom(glow);
      glows.commit(time);
      parts.smoke.clearFrom(dust.update(dt, parts.smoke, 0));
      parts.smoke.commit(time);
      for (const lamp of [parts.plasma.lamp, parts.powers.lamp, extras.lamp])
        if (lamp.power > 0.01) lamps.unshift(lamp);
      let lens = 55;
      if (place === "road" && road !== null && pose !== null) {
        const { bright, colour, key, sky, thick } = road.air();
        air(colour, thick, sky, bright, key, time);
        lens = roadCamera.film(camera, pose, dt, time, shake);
        spotHero(camera, hero.at);
        return lens;
      }
      const night = nights[place === "garden" ? "garden" : "lair"];
      const far = lostAir(state, alpha, time) ?? flightAir(frame.scene, alpha);
      if (far !== null) {
        air(far.air, far.thick, far.sky, far.bright, far.key, time, far.focus);
        lens = far.lens;
      } else
        air(night.air, night.thick, night.sky, night.bright, night.key, time);
      // Once the run has ended there, its last film turns on behind the card.
      if (!state.ended) endedAt = Number.NaN;
      else if (Number.isNaN(endedAt)) endedAt = time;
      const reading = parts.filming.film(
        camera,
        state,
        alpha,
        running,
        hero,
        still,
        dt,
        time,
        shake,
        frame.scene?.mood === "fire" ? sky : null,
        true,
        state.ended ? time - endedAt : 0,
        frame.scene,
      );
      hero.group.visible = !reading && far?.withHero !== false;
      return lens;
    },
  };
}
const ember = new Color("#ff9a4a");
