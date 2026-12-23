import { Color, Group, Matrix4, Quaternion, Vector3 } from "three";

import { rocket } from "../../rules/places.ts";
import { createElder, type Elder } from "../elder/elder.ts";
import { idleElder, mixPose, roarPose } from "../elder/poses.ts";
import type { Scene } from "../../encore.ts";
import { elderAt } from "../../riding.ts";
import { createTread } from "../elder/tread.ts";
import { trod } from "../elder/trod.ts";
import { createElderBreath } from "../elder/breath.ts";
import { createElderLight } from "../elder/light.ts";
import { createMinding } from "../elder/minding.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { neon } from "../world/eggs.ts";
import { facesDefu, facesHero, giantAt, giantBeats } from "./giant-beats.ts";
import { eggPile } from "./rocket.ts";
import { metres } from "./build.ts";

// How it ends: the rocket cracks, and every egg in it comes tumbling out over the floor; they rock, and burst into light; the lights rise,
// circle, faster and faster, and run together into one: the ancient dragon (`elder/`), older than the Depths, every neon the eggs had running
// in the breaks in its hide, which opens its wings, looks down at Defu, and roars.
export { giantAt, giantBeats } from "./giant-beats.ts";

export interface Giant {
  readonly elder: Elder;
  readonly group: Group;
  prepare(): void;
  hide(): void;
  // Its fire is out (somebody else has it in hand from here).
  hush(): void;
  // `s` seconds since the rocket cracked. Returns the glows after, and how hard to shake the camera.
  update(
    s: number,
    time: number,
    dt: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
    fire: Particles,
    dust: Particles,
    // After the end: what it is about, and the little one at its feet.
    after?: { readonly hero: Vector3; readonly scene: Scene },
  ): { readonly glows: number; readonly shake: number };
}

const count = 26;
const chance = (k: number): number => {
  const v = Math.sin(k * 45.1 + 9.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
const colours = neon.map(([r, g, b]) => new Color().setRGB(r, g, b, "srgb"));
const white = new Color("#fff6e0");
const spot = new Vector3();
const push = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
const matrix = new Matrix4();
const axis = new Vector3();

export function createGiant(): Giant {
  const group = new Group();
  group.visible = false;
  const eggs = eggPile(count);
  group.add(eggs);
  const elder = createElder();
  const minding = createMinding();
  const tread = createTread();
  // Where it is, eased between ticks.
  const stands = { face: facesHero, x: giantAt.x, z: giantAt.z };
  group.add(elder.group);
  const lamp = {
    at: new Vector3(),
    colour: white.clone(),
    flicker: 0.1,
    power: 0,
    reach: 24,
  };
  // Where each egg rolls to: spread in a fan before the rocket.
  const rests = Array.from({ length: count }, (_, k) => {
    const a = -1.2 + 2.4 * chance(k);
    const r = 5 + 6 * chance(k + 30);
    return new Vector3(
      metres(rocket.x) - Math.sin(a) * r,
      0,
      metres(rocket.z) + Math.cos(a) * r,
    );
  });
  let last = -1;
  const light = createElderLight(elder);
  const breath = createElderBreath(elder);
  group.add(breath.group);
  return {
    elder,
    group,
    hide() {
      group.visible = false;
      last = -1;
    },
    hush() {
      breath.group.visible = false;
    },
    prepare: () => {
      elder.prepare();
    },
    update(s, time, dt, glows, from, lamps, fire, dust, after) {
      group.visible = true;
      breath.group.visible = true;
      let glow = from;
      let shake = s < 1.2 ? 0.09 * (1 - s / 1.2) : 0;
      for (let k = 0; k < count; k += 1) {
        const rest = rests[k] ?? giantAt;
        const born = giantBeats.burst * chance(k + 60) + 0.1 * (k % 5);
        const out = ease((s - born) / 1.6);
        const hatchAt = giantBeats.hatch + 1.2 * chance(k + 90);
        const gone = s > hatchAt;
        // Out of the split, up and over in an arc, then rolling to where it rests.
        spot.set(
          metres(rocket.x) + (rest.x - metres(rocket.x)) * out,
          2.6 * (1 - out) + Math.sin(out * Math.PI) * 2.2 + 0.02,
          metres(rocket.z) + 2.4 + (rest.z - metres(rocket.z) - 2.4) * out,
        );
        const rocking =
          ease((s - hatchAt + 1.4) / 1.2) * 0.35 * Math.sin(time * 19 + k);
        turn.setFromAxisAngle(
          axis
            .set(rest.z - metres(rocket.z), 0.2, -(rest.x - metres(rocket.x)))
            .normalize(),
          out * 9 * (1 - ease((s - born - 1.2) / 0.8)) + rocking,
        );
        const colour = colours[k % colours.length] ?? white;
        eggs.setMatrixAt(
          k,
          matrix.compose(
            spot,
            turn,
            size.setScalar(s > born && !gone ? 0.62 : 0),
          ),
        );
        if (gone && last <= hatchAt)
          for (let j = 0; j < 8; j += 1)
            fire.emit(
              spot,
              push.set(Math.cos(j * 0.8) * 2.4, 2.6, Math.sin(j * 0.8) * 2.4),
              sprays.pixel,
              0.3,
            );
        if (!gone || s > giantBeats.made + 0.6) {
          if (s > born && !gone) {
            glows.set(glow, spot.setY(spot.y + 0.3), 1.1, colour, 0.4, 0);
            glow += 1;
          }
          continue;
        }
        // A little light with wings: up, round, and in.
        const flown = s - hatchAt;
        const drawn = ease(
          (s - giantBeats.gather) / (giantBeats.made - giantBeats.gather),
        );
        const spin = k * 2.4 + flown * (1.2 + 5 * drawn);
        const wide = (2.2 + 1.8 * chance(k + 7)) * (1 - drawn) + 0.2;
        const high =
          1 +
          2.4 * ease(flown / 1.6) +
          1.2 * Math.sin(flown * 2 + k) * (1 - drawn);
        spot.set(
          rest.x +
            (giantAt.x + Math.cos(spin) * wide - rest.x) * ease(flown / 1.6),
          high + (3.2 - high) * drawn,
          rest.z +
            (giantAt.z + Math.sin(spin) * wide - rest.z) * ease(flown / 1.6),
        );
        const flap = 0.55 + 0.45 * Math.abs(Math.sin(time * 22 + k));
        glows.set(glow, spot, 0.9 * flap + 0.3, colour, 0.9, 0);
        glows.set(glow + 1, spot, 0.35, white, 1, 0);
        glow += 2;
        if (k % 4 === 0)
          fire.emit(spot, push.set(0, 0.2, 0), sprays.pixel, 0.1);
      }
      eggs.instanceMatrix.needsUpdate = true;
      const made = s - giantBeats.made;
      lamp.power = 0;
      if (s > giantBeats.gather) {
        const swell = made < 0 ? ease(1 + made / 2) : Math.exp(-made * 1.4);
        glows.set(
          glow,
          spot.copy(giantAt).setY(3.2),
          3 + 7 * swell,
          white,
          0.9 * swell,
          0,
        );
        glow += 1;
        lamp.at.copy(giantAt).setY(4.5);
        lamp.power = 5 + 60 * swell;
        lamps.push(lamp);
        if (made > -0.1 && made < 0.7) shake += 0.12 * (1 - made / 0.7);
      }
      const old = elder.ready() && made > -0.15;
      elder.group.visible = old;
      if (old) {
        const turned = ease((s - giantBeats.turns) / 0.01);
        const stead = after?.scene.stead;
        const near = stead === undefined ? 1 : 1 - Math.exp(-14 * dt);
        stands.x += (metres(stead?.x ?? elderAt.x) - stands.x) * near;
        stands.z += (metres(stead?.z ?? elderAt.z) - stands.z) * near;
        const faces = stead?.face ?? (turned > 0.5 ? facesHero : facesDefu);
        stands.face +=
          Math.atan2(
            Math.sin(faces - stands.face),
            Math.cos(faces - stands.face),
          ) * near;
        elder.group.position.set(stands.x, 0, stands.z);
        elder.group.rotation.y = stands.face;
        elder.clock.time.value = time;
        // All light at first; it cools to hide and horn, from the claws up.
        elder.clock.heat.value = 1 - ease((made - 0.2) / 2.1);
        elder.clock.light.value =
          1 + 1.6 * Math.exp(-Math.max(0, made - 1) * 0.8);
        elder.group.scale.setScalar(0.35 + 0.65 * ease((made + 0.15) / 0.7));
        const pose = idleElder(time);
        // It comes up out of a crouch, its wings opening as it takes its first breath.
        pose.bow = 0.5 * (1 - ease(made / 1.1));
        pose.wings = 0.12 + 0.8 * ease(made / 0.9) * (1 - ease((made - 2) / 2));
        const long = giantBeats.scared - giantBeats.roar;
        const roared = (s - giantBeats.roar) / long;
        const roaring = roared > 0 && roared < 1.1;
        if (roaring)
          mixPose(pose, roarPose(Math.min(1, roared), time), ease(roared * 9));
        const bows = ease((s - giantBeats.bows) / 2);
        pose.bow = Math.max(pose.bow, 0.86 * bows);
        pose.lids = Math.max(pose.lids, 0.55 * bows);
        const mind =
          after === undefined
            ? null
            : minding.update(
                after.scene,
                time,
                dt,
                elder.group.position,
                stands.face,
                after.hero,
              );
        const up = mind?.pose ?? pose;
        const steps = tread.update(
          elder.group.position,
          stands.face,
          up.stand,
          0,
          dt,
        );
        if (after === undefined) tread.settle();
        elder.pose(up, dt, time, steps);
        shake += trod(steps.falls, dust);
        if (made > 0) glow = light.haloed(time, glows, glow, lamps);
        const roar =
          mind?.fire ??
          (roaring
            ? ease((roared - 0.25) / 0.07) * (1 - ease((roared - 0.8) / 0.2))
            : 0);
        shake += mind?.shake ?? 0.1 * roar;
        glow = breath.update(roar, time, dt, glows, glow, lamps, fire, dust);
      }
      last = s;
      return { glows: glow, shake };
    },
  };
}
