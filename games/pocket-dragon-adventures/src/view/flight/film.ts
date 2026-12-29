import { Color, Group, Vector3 } from "three";

import { ease } from "../beast/stance.ts";
import type { Elder } from "../elder/elder.ts";
import { createElderLight } from "../elder/light.ts";
import { createTread } from "../elder/tread.ts";
import { type Spray, sprays } from "../fx/particles.ts";
import { metres } from "../lair/build.ts";
import type { LairDraw } from "../lair/lair.ts";
import type { Lamp } from "../lights.ts";
import { neon } from "../world/eggs.ts";
import { buildDawn } from "./dawn.ts";
import { buildLand, type Land, landAt } from "./land.ts";
import {
  bends,
  breathing,
  burnt,
  createFlown,
  flightAt,
  flightBeats as b,
  flown,
} from "./path.ts";
import { flyingPose } from "./pose.ts";
import { morningAt } from "./shots.ts";

// The last flight, drawn: the ancient dragon (the same one) taken in hand from the moment it is told to fly, in the hall and out of it, over
// the land it burns, and away.
export interface Flight {
  readonly group: Group;
  // Builds the land, while there is time.
  prepare(): void;
  hide(): void;
  update(
    draw: LairDraw,
    s: number,
    elder: Elder,
  ): { readonly glows: number; readonly shake: number };
}

const colours = neon.map(([r, g, blue]) =>
  new Color().setRGB(r, g, blue, "srgb"),
);
const orange = new Color("#ff8a2a");
const hot = new Color("#ffe2a0");
const pale = new Color("#cfd8ff");
const smoke: Spray = {
  drag: 0.4,
  from: new Color("#5a4a44"),
  grow: 3.4,
  kind: 1,
  life: 3.2,
  rise: 2.6,
  size: 2.6,
  strength: 0.62,
  to: new Color("#1d191c"),
};
const blown: Spray = { ...smoke, kind: 0, life: 1.4, size: 0.9, strength: 0.4 };
const jets = 30;

export function createFlight(detail: number): Flight {
  const group = new Group();
  group.name = "flight";
  group.visible = false;
  group.position.copy(flightAt);
  const dawn = buildDawn();
  let land: Land | null = null;
  const made = (): Land => {
    if (land === null) {
      land = buildLand(detail);
      group.add(dawn.sky, land.group);
    }
    return land;
  };
  let light: ReturnType<typeof createElderLight> | null = null;
  const tread = createTread();
  const now = createFlown();
  const mouth = new Vector3();
  const way = new Vector3();
  const lands = new Vector3();
  const spot = new Vector3();
  const push = new Vector3();
  const lamp: Lamp & { power: number } = {
    at: new Vector3(),
    colour: orange,
    flicker: 1,
    power: 0,
    reach: 46,
  };
  const glare: Lamp & { power: number } = {
    at: new Vector3(),
    colour: orange,
    flicker: 0.8,
    power: 0,
    reach: 16,
  };
  // Moonlight off the clouds, on the faces turned to the camera.
  const cheek: Lamp & { power: number } = {
    at: new Vector3(),
    colour: pale,
    flicker: 0,
    power: 0,
    reach: 22,
  };
  // From its mouth to the land: a river of fire, thin and white at the one end, wide and red at the other.
  const pour = (draw: LairDraw, s: number, from: number): number => {
    const much = breathing(s);
    const { dust, fire, glows, lamps, time } = draw;
    lamp.power = 0;
    glare.power = 0;
    if (much <= 0) return from;
    const d = burnt(s);
    const x = bends(d);
    lands.set(x, landAt(x, d) + 0.6, -d).add(flightAt);
    way.subVectors(lands, mouth);
    for (let k = 0; k < jets; k += 1) {
      const t = (time * 2.6 + k / jets) % 1;
      const wild = t * t * 1.9;
      spot
        .copy(mouth)
        .addScaledVector(way, t)
        .add(
          push.set(
            Math.sin(k * 2.4 + time * 9) * wild,
            Math.cos(k * 1.7 + time * 8) * wild * 0.7 + 1.4 * t * (1 - t),
            Math.cos(k * 2.9 + time * 10) * wild,
          ),
        );
      const tint =
        k % 4 === 0
          ? (colours[k % colours.length] ?? hot)
          : t < 0.25
            ? hot
            : orange;
      glows.set(
        from + k,
        spot,
        0.8 + 5.2 * t,
        tint,
        0.62 * much * (1 - 0.55 * t),
        1,
      );
    }
    for (let k = 0; k < 3; k += 1) {
      push.set(
        Math.sin(time * 31 + k * 2) * 9,
        6 + 4 * Math.sin(time * 23 + k),
        Math.cos(time * 29 + k) * 9,
      );
      fire.emit(lands, push, sprays.cinder, 3);
      fire.emit(lands, push.multiplyScalar(0.6), sprays.ember, 4);
    }
    if (Math.floor(time * 26) !== Math.floor((time - draw.dt) * 26))
      dust.emit(
        spot.copy(lands).setY(lands.y + 2),
        push.set(0, 3, 3),
        smoke,
        6,
      );
    lamp.at.copy(lands).setY(lands.y + 4);
    lamp.power = 900 * much;
    glare.at.copy(mouth).addScaledVector(way, 0.12);
    glare.power = 60 * much;
    lamps.unshift(lamp, glare);
    return from + jets;
  };
  return {
    group,
    hide() {
      group.visible = false;
    },
    prepare: () => void made(),
    update(draw, s, elder) {
      const { camera, dt, dust, from, glows, lamps, scene, time } = draw;
      light ??= createElderLight(elder);
      const out = s >= b.out;
      const { group: body } = elder;
      const pose = flyingPose(s, time);
      let shake = 0;
      body.visible = elder.ready();
      if (out) flown(s, now);
      else if (scene !== null) {
        // Out of the hall by the roof, straight up.
        const { stead } = scene;
        const u = Math.max(0, s - b.leaps);
        now.at.set(
          metres(stead.x),
          4.2 * u * u + 1.6 * u + 0.5 * Math.sin(u * 5) * Math.min(1, u),
          metres(stead.z),
        );
        now.face = stead.face;
        now.pitch = 0.5 * ease(u / 1.4);
        now.bank = 0;
        shake = 0.09 * Math.exp(-u * 1.6) * (u > 0 ? 1 : 0);
        if (u > 0 && u < 0.5)
          for (let k = 0; k < 5; k += 1) {
            const a = time * 40 + k * 1.26;
            push.set(Math.cos(a) * 9, 0.4, Math.sin(a) * 9);
            dust.emit(spot.set(now.at.x, 0.4, now.at.z), push, blown, 2);
          }
      }
      body.position.copy(now.at);
      body.rotation.set(-now.pitch, now.face, now.bank, "YXZ");
      body.scale.setScalar(1);
      elder.clock.time.value = time;
      elder.clock.heat.value = 0;
      elder.clock.light.value = 1.15 + 0.9 * breathing(s);
      const steps = tread.update(now.at, now.face, pose.stand, pose.fly, dt);
      elder.pose(pose, dt, time, steps);
      let glow = light.haloed(time, glows, from, lamps);
      if (!out) return { glows: glow, shake };
      group.visible = true;
      const morning = morningAt(s);
      dawn.morning.value = morning;
      dawn.sky.position.copy(camera.position).sub(flightAt);
      made().update(s, morning);
      cheek.at.copy(camera.position).setY(camera.position.y + 3.5);
      cheek.power = s < b.dives ? 130 : 0;
      if (cheek.power > 0) lamps.unshift(cheek);
      elder.mouth(mouth, way);
      glow = pour(draw, s, glow);
      // Close by, it shakes the air.
      const near = camera.position.distanceTo(now.at);
      shake +=
        0.05 * breathing(s) * Math.min(1, 14 / near) +
        0.05 * Math.max(0, 1 - near / 26) * (s > b.over ? 1 : 0.2);
      return { glows: glow, shake };
    },
  };
}
