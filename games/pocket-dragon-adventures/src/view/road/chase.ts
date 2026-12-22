import { Color, Group, Vector3, Vector4 } from "three";

import { roadLong } from "../../rules/road.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { nightSky } from "../lair/night.ts";
import { createShip } from "../lair/ship.ts";
import type { KeyLight, Lamp } from "../lights.ts";
import { createItems } from "./items.ts";
import type { Kart } from "./kart.ts";
import {
  hill,
  type KartPose,
  middleAt,
  type Sky,
  skyAt,
  slopeAt,
  worldZ,
} from "./pose.ts";
import { buildSurface } from "./surface.ts";
import { airOf, createFalling } from "./weather.ts";

// The chase in three dimensions: the canyon road and its weather, the kart and what it leaves behind, everything Defu lets go of, and her ship
// ahead of it all, drawing away as the Lair comes near.
export interface RoadDraw {
  readonly state: PlayState;
  readonly alpha: number;
  readonly pose: KartPose;
  readonly time: number;
  readonly dt: number;
  readonly glows: Glows;
  readonly from: number;
  readonly lamps: Lamp[];
  readonly fire: Particles;
  readonly dust: Particles;
  readonly eye: Vector3;
}
export interface RoadAir {
  readonly colour: Color;
  readonly thick: number;
  readonly key: KeyLight;
  readonly sky: Color;
  readonly bright: number;
}
export interface ChaseView {
  readonly group: Group;
  update(draw: RoadDraw): { readonly glows: number; readonly shake: number };
  air(): RoadAir;
}

const long = roadLong / 1000;
const dusk = new Color("#ffb27a");
const pale = new Color("#c4d2e8");
const moon = new Color("#a8bcff");

export function createChaseView(amount: number, kart: Kart): ChaseView {
  const group = new Group();
  group.name = "road";
  const surface = buildSurface(amount);
  const items = createItems();
  const falling = createFalling(amount);
  const ship = createShip();
  const cover = { value: new Vector4(0, 0, 0, 0) };
  const dome = nightSky(
    "#5a2438",
    "#8a4aff",
    new Vector3(0.34, 0.3, -0.9),
    cover,
  );
  group.add(dome, surface.group, items.group, falling.group, ship.group);
  const colour = new Color();
  const light = new Color();
  const below = new Color();
  const from = new Vector3();
  const spot = new Vector3();
  const push = new Vector3();
  let sky: Sky = { clear: 0, dry: 1, hail: 0, rain: 0, sleet: 0, snow: 0 };
  let thick = 0.012;
  let hits = 0;
  let jolt = 0;
  let flash = 0;
  return {
    air() {
      const stormy = sky.rain + sky.sleet + sky.snow + sky.hail;
      light
        .copy(dusk)
        .lerp(pale, stormy)
        .lerp(moon, sky.clear)
        .multiplyScalar(1 + flash * 2);
      from.set(4 - 7 * sky.dry, 7 - 3 * sky.dry, -5 + 3 * stormy);
      return {
        bright: 1.5 + 0.5 * sky.snow - 0.35 * sky.clear + flash * 5,
        colour,
        key: {
          colour: light,
          from,
          power: 2.3 * sky.dry + 1.15 * stormy + 1.5 * sky.clear + flash * 3,
        },
        sky: below.copy(colour).lerp(light, 0.55),
        thick,
      };
    },
    group,
    update(draw) {
      const { alpha, dt, dust, eye, fire, glows, lamps, pose, state, time } =
        draw;
      surface.lay(state);
      sky = skyAt(state, pose.s);
      thick = airOf(sky, colour);
      // Lightning, in the rain and the hail.
      const beat = Math.sin(time * 0.83) * Math.sin(time * 1.37 + 2);
      flash =
        beat > 0.86 && sky.rain + sky.hail > 0.5
          ? Math.max(0, Math.sin(time * 47)) * 0.8
          : flash * Math.exp(-9 * dt);
      const hidden = 1 - sky.clear - 0.55 * sky.dry;
      cover.value.set(
        colour.r * (1 + flash),
        colour.g * (1 + flash),
        colour.b * (1 + flash),
        Math.max(0, hidden) * 1.2,
      );
      dome.position.copy(eye);
      falling.update(sky, eye, hill(pose.s), time);
      // Her ship keeps ahead, weaving, and gets away at the last.
      const away = pose.s + 46 + 9 * Math.sin(time * 0.43);
      const leaves = Math.max(0, pose.s - (long - 190)) * 1.1;
      const late = pose.scene < 6 ? (6 - pose.scene) * 5 : 0;
      const on = Math.min(long + 60, away + leaves + late);
      const slope = slopeAt(on);
      spot.set(
        middleAt(on) + 2.6 * Math.sin(time * 0.7),
        hill(on) + 7.4 + 0.8 * Math.sin(time * 0.9) + leaves * 0.12,
        worldZ(on),
      );
      let glow = ship.fly(
        spot,
        Math.PI + Math.atan(-slope),
        -0.34 * Math.cos(time * 0.7) + slope * 0.5,
        0.05,
        time,
        glows,
        draw.from,
        lamps,
      );
      glow = items.update(state, alpha, pose.s, on, time, glows, glow, fire);
      glow = kart.update(
        state,
        pose,
        sky,
        time,
        dt,
        glows,
        glow,
        lamps,
        fire,
        dust,
      );
      // Spray and flakes past the camera, and sparks where the kart scrapes the canyon.
      const { chase } = state;
      const struck =
        (chase?.spins ?? 0) + (state.lastHurt >= 0 ? state.lastHurt : 0);
      if (struck !== hits && hits !== 0) jolt = 0.11;
      hits = struck === 0 ? -1 : struck;
      jolt *= Math.exp(-6 * dt);
      if (chase !== null && Math.abs(chase.x) > 6_100)
        for (let k = 0; k < 3; k += 1)
          fire.emit(
            spot.set(pose.x + Math.sign(chase.x) * 0.8, pose.y + 0.4, pose.z),
            push.set(-Math.sign(chase.x) * 2, 2 + k, 4),
            sprays.spark,
            0.4,
          );
      return { glows: glow, shake: jolt + 0.004 * (sky.hail + sky.sleet) };
    },
  };
}
