import { Color, Group, type Object3D, Vector3 } from "three";

import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, type Spray, sprays } from "../fx/particles.ts";
import { setDown } from "../lair/build.ts";
import type { Lamp } from "../lights.ts";
import type { KartPose, Sky } from "./pose.ts";
import { createTreads } from "./treads.ts";

// The go-kart itself (modelled in Blender), going: its wheels turning and steering, the engine shaking on its mounts, black diesel smoke
// chugging out of the pipe (hard when the dragon pushes on, a white cough when the tank is dry), what the wheels throw up behind, its
// two odd headlamps, and the marks it leaves.
export interface Kart {
  readonly group: Group;
  readonly marks: Object3D;
  // Moves it on; returns the glows after its own.
  update(
    state: PlayState,
    pose: KartPose,
    sky: Sky,
    time: number,
    dt: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
    fire: Particles,
    smoke: Particles,
  ): number;
}

const diesel: Spray = {
  ...sprays.smoke,
  from: new Color("#2b2723"),
  grow: 4.2,
  life: 1.9,
  rise: 0.75,
  size: 0.2,
  strength: 0.85,
  to: new Color("#0b0a0a"),
};
const cough: Spray = {
  ...sprays.smoke,
  from: new Color("#b9b6ae"),
  grow: 3.4,
  life: 1.5,
  size: 0.24,
  strength: 0.6,
  to: new Color("#5a5854"),
};
const earth: Spray = {
  ...sprays.dust,
  from: new Color("#8a5a3e"),
  grow: 3,
  life: 1.3,
  size: 0.5,
  strength: 0.5,
  to: new Color("#4a2e20"),
};
const powder: Spray = {
  ...sprays.dust,
  from: new Color("#e8eefb"),
  grow: 2.6,
  life: 1,
  size: 0.34,
  strength: 0.6,
  to: new Color("#aab6cc"),
};
const tyre: Spray = {
  ...sprays.smoke,
  from: new Color("#c8c4be"),
  grow: 3,
  life: 1.1,
  size: 0.3,
  strength: 0.5,
  to: new Color("#7a7672"),
};

const pipe = new Vector3(-0.5, 1.13, -1.03);
const wheels = [
  { at: new Vector3(0.66, 0.34, -0.72), big: true },
  { at: new Vector3(-0.66, 0.34, -0.72), big: true },
  { at: new Vector3(0.56, 0.26, 0.74), big: false },
  { at: new Vector3(-0.56, 0.26, 0.74), big: false },
] as const;
const beams = new Color("#ffe9b8");
const flame = new Color("#5ab0ff");
const bubble = new Color("#7ae8ff");
const spot = new Vector3();
const push = new Vector3();
const across = new Vector3();
const ahead = new Vector3();

export function createKart(): Kart {
  const group = new Group();
  group.name = "kart";
  const body = setDown("Kart", null);
  const steering = new Group();
  steering.position.set(0, 0.565, 0.31);
  steering.rotation.x = -1;
  const wheel = setDown("SteerWheel", null);
  wheel.rotation.x = Math.PI / 2;
  steering.add(wheel);
  body.add(steering);
  group.add(body);
  const turning = wheels.map(({ at, big }) => {
    const holder = new Group();
    holder.position.copy(at);
    const spin = setDown(big ? "WheelBig" : "WheelSmall", null);
    holder.add(spin);
    group.add(holder);
    return { big, holder, spin };
  });
  const treads = createTreads();
  const lamp = {
    at: new Vector3(),
    colour: beams,
    flicker: 0.04,
    power: 0,
    reach: 17,
  };
  let puff = 0;
  let steer = 0;
  let wasOn = true;
  return {
    group,
    marks: treads.mesh,
    update(state, pose, sky, time, dt, glows, from, lamps, fire, smoke) {
      const { chase } = state;
      if (chase === null) return from;
      let glow = from;
      group.position.set(pose.x, pose.y, pose.z);
      // It was modelled facing +z; north is the other way.
      group.rotation.set(-pose.pitch, Math.PI - pose.yaw, pose.roll, "YXZ");
      group.updateMatrixWorld();
      const film = pose.scene < 90;
      const pushing = film
        ? pose.scene > 3.1
        : state.running || state.way === 0 || chase.boost > 0;
      const dry = chase.fuel <= 0;
      const chug = dry ? 3 : film && pose.scene < 3 ? 5 : pushing ? 19 : 12;
      body.position.y = 0.006 * Math.sin(time * chug * 6.28) * (film ? 1.5 : 1);
      body.rotation.z = 0.007 * Math.sin(time * chug * 5.1);
      const pace = pose.speed * 0.03;
      const lock = Math.max(
        -0.5,
        Math.min(0.5, pose.drift / Math.max(160, pose.speed * 0.34)),
      );
      steer += (lock - steer) * (1 - Math.exp(-dt * 12));
      turning.forEach(({ big, holder, spin }) => {
        spin.rotation.x +=
          (pace / (big ? 0.34 : 0.26)) * dt * (chase.spin > 0 ? 0.4 : 1);
        if (!big) holder.rotation.y = -steer * 0.75;
      });
      wheel.rotation.z = steer * 2.4;
      ahead.set(0, 0, 1).transformDirection(group.matrixWorld);
      across.set(1, 0, 0).transformDirection(group.matrixWorld);
      // The pipe.
      puff +=
        dt *
        (dry
          ? 3.5
          : film && pose.scene < 3
            ? 6 + 5 * Math.sin(pose.scene * 7)
            : pushing
              ? 34
              : 17);
      while (puff > 1) {
        puff -= 1;
        group.localToWorld(spot.copy(pipe));
        push
          .set(
            Math.sin(time * 31) * 0.25,
            1.1 + (pushing ? 0.9 : 0.2),
            Math.cos(time * 27) * 0.25,
          )
          .addScaledVector(ahead, pace * 0.45 - 0.5);
        smoke.emit(spot, push, dry ? cough : diesel, 0.06);
        if (pushing && !dry && Math.sin(time * 41) > 0.72)
          fire.emit(spot, push, sprays.cinder, 0.05);
      }
      const ground = pose.high < 0.03;
      const locked =
        chase.spin > 0 ||
        chase.slip > 0 ||
        Math.abs(pose.drift) > 150 ||
        (state.way > 5 && state.way < 11 && pose.speed > 300);
      for (let k = 0; k < 2; k += 1) {
        const where = wheels[k]?.at;
        if (where === undefined) continue;
        group.localToWorld(spot.copy(where).setY(0));
        if (ground && pose.speed > 40) {
          const dark =
            sky.snow * 0.85 +
            (locked
              ? 0.9
              : 0.16 +
                0.25 * sky.dry +
                0.2 * sky.rain +
                (chase.boost > 0 ? 0.35 : 0));
          treads.lay(k, spot, across, Math.min(1, dark), sky.snow, pose.s);
        } else treads.lift(k);
        if (!ground || pose.speed < 200) continue;
        push
          .copy(ahead)
          .multiplyScalar(pace * 0.3)
          .addScaledVector(across, (k === 0 ? 1 : -1) * 0.8);
        push.y = 1.1;
        const wet = sky.rain + sky.sleet * 0.7 + sky.hail * 0.4;
        const roll = Math.sin(time * 83 + k * 2) * 0.5 + 0.5;
        if (roll < wet * 0.9) {
          push.y = 2.2;
          fire.emit(spot, push, sprays.spray, 0.16);
        }
        if (roll < sky.snow * 0.8) smoke.emit(spot, push, powder, 0.15);
        if (
          roll <
          (sky.dry + sky.clear * 0.6) * (Math.abs(chase.x) > 4_300 ? 1 : 0.42)
        )
          smoke.emit(spot, push, earth, 0.2);
        if (locked && roll < 0.55 * (1 - sky.snow))
          smoke.emit(spot, push, tyre, 0.12);
      }
      // Boosting, it spits blue fire out behind.
      if (chase.boost > 0 || (state.running && !dry && !film)) {
        group.localToWorld(spot.copy(pipe));
        glows.set(glow, spot, 0.75, flame, 0.7 + 0.2 * Math.sin(time * 60), 1);
        glow += 1;
        if (!wasOn)
          for (let k = 0; k < 10; k += 1)
            fire.emit(
              spot,
              push.set(Math.sin(k) * 2, 2, Math.cos(k) * 2),
              sprays.spark,
              0.1,
            );
      }
      wasOn = chase.boost > 0;
      // The lamps: one bright, one failing.
      const on =
        film && pose.scene < 2.7
          ? Math.sin(pose.scene * 19) > 0.6
            ? 0.5
            : 0
          : 1;
      for (const [x, size] of [
        [0.27, 1],
        [-0.25, Math.sin(time * 7) * Math.sin(time * 17) > 0.62 ? 0.25 : 0.7],
      ] as const) {
        group.localToWorld(spot.set(x, 0.47, 0.98));
        glows.set(glow, spot, 0.8 * size, beams, 0.6 * on * size, 0);
        glow += 1;
        for (let k = 1; k < 5; k += 1) {
          spot.addScaledVector(ahead, 0.7 + k * 0.45);
          glows.set(
            glow,
            spot,
            0.5 + k * 0.42,
            beams,
            (0.05 * on * size * (1 - 0.6 * (sky.snow + sky.sleet))) / k,
            0,
          );
          glow += 1;
        }
      }
      if (chase.shield > 0) {
        group.localToWorld(spot.set(0, 0.6, 0));
        glows.set(
          glow,
          spot,
          2.6 + 0.1 * Math.sin(time * 6),
          bubble,
          chase.shield < 45 && Math.sin(time * 22) > 0 ? 0.1 : 0.34,
          0,
        );
        glow += 1;
      }
      group.localToWorld(lamp.at.set(0, 1.3, 5));
      lamp.power = 24 * on;
      lamps.unshift(lamp);
      return glow;
    },
  };
}
