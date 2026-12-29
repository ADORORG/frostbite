import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from "three";

import type { PlayState } from "../../rules/types.ts";
import {
  drinkBeats,
  drinkingAt,
  leftIn,
  swallow,
  thrilled,
  tipped,
} from "../beast/drinking.ts";
import { ease } from "../beast/stance.ts";
import type { Hero } from "../hero.ts";
import type { Lamp } from "../lights.ts";
import { createFlask, flaskLip } from "../world/flask.ts";
import { createHearts } from "./hearts.ts";
import { type Particles, sprays } from "./particles.ts";

// A potion being drunk: the flask in the dragon's own paws, then up at its lips; its cork flying; each gulp seen going down as a light; and
// what it does: a ring of warmth going out from the dragon's middle over the floor, and hearts going up all round it.
export interface Drinker {
  readonly group: Group;
  readonly lamp: Lamp;
  update(
    state: PlayState,
    alpha: number,
    time: number,
    dt: number,
    hero: Hero,
    fire: Particles,
  ): void;
}

const size = 1.28;
const gulps = 4;
const rose = new Color("#ff4a7a");
const gold = new Color("#ffcf6a");
const glint = {
  ...sprays.pixel,
  from: new Color("#ffe0a8"),
  to: rose,
};
const up = new Vector3(0, 1, 0);

const lightOf = (colour: Color): MeshBasicMaterial =>
  new MeshBasicMaterial({
    blending: AdditiveBlending,
    color: colour,
    depthWrite: false,
    side: DoubleSide,
    transparent: true,
  });

export function createDrinker(): Drinker {
  const group = new Group();
  group.name = "drinker";
  group.visible = false;
  const flask = createFlask();
  flask.group.scale.setScalar(size);
  const hearts = createHearts();
  // A gulp of light, one for each on its way down; and the rings.
  const lumps = Array.from({ length: gulps }, () => {
    const lump = new Mesh(new SphereGeometry(1, 16, 12), lightOf(rose));
    group.add(lump);
    return lump;
  });
  const rings = Array.from({ length: 3 }, (_, k) => {
    const ring = new Mesh(
      new RingGeometry(0.95, 1, 72).rotateX(-Math.PI / 2),
      lightOf(k === 1 ? gold : rose),
    );
    group.add(ring);
    return ring;
  });
  group.add(flask.group, hearts.mesh);
  const lamp = {
    at: new Vector3(),
    colour: rose,
    flicker: 0.12,
    power: 0,
    reach: 5,
  };
  const lips = new Vector3();
  const way = new Vector3();
  const left = new Vector3();
  const right = new Vector3();
  const neck = new Vector3();
  const held = new Vector3();
  const foot = new Vector3();
  const axis = new Vector3();
  const spot = new Vector3();
  const push = new Vector3();
  const side = new Vector3();
  const flown = new Vector3();
  const flew = new Vector3();
  const face = new Quaternion();
  let popped = false;
  return {
    group,
    lamp,
    update(state, alpha, time, dt, hero, fire) {
      const s = drinkingAt(state, alpha);
      const rig = hero.rig();
      group.visible = s !== null && rig !== null;
      lamp.power = 0;
      if (s === null || rig === null) {
        popped = false;
        return;
      }
      const b = drinkBeats;
      const tip = tipped(s);
      const hit = thrilled(s);
      hero.mouth(lips, way);
      const { frontLowL, frontLowR } = rig.bones;
      frontLowL.getWorldPosition(left);
      frontLowR.getWorldPosition(right);
      side.subVectors(left, right).setY(0).normalize();
      push.set(Math.sin(hero.yaw()), 0, -Math.cos(hero.yaw()));
      // In its paws, a little tipped toward it; at its lips, its foot in the air.
      held
        .copy(left)
        .add(right)
        .multiplyScalar(0.5)
        .addScaledVector(push, 0.085);
      held.y -= 0.17;
      axis
        .copy(push)
        .multiplyScalar(0.92)
        .addScaledVector(up, 0.62 + 0.1 * swallow(s))
        .normalize();
      foot
        .copy(lips)
        .addScaledVector(way, -0.045)
        .addScaledVector(up, -0.02)
        .addScaledVector(axis, flaskLip * size);
      // (Out round its chin on the way up and down, not through it.)
      flask.group.position
        .lerpVectors(held, foot, tip)
        .addScaledVector(push, 0.3 * Math.sin(Math.PI * tip));
      // Its neck points back down that way at its lips; straight up in its paws, but for a look at it from either side.
      axis.multiplyScalar(-1);
      spot
        .copy(up)
        .addScaledVector(push, -0.16 - 0.5 * ease((s - 0.5) / 0.3) * (1 - tip))
        .addScaledVector(side, 0.12 * Math.sin(s * 5))
        .lerp(axis, tip)
        .normalize();
      face.setFromAxisAngle(up, Math.PI - hero.yaw());
      flask.group.quaternion.setFromUnitVectors(up, spot).multiply(face);
      // Put away as the warmth takes hold.
      const kept = ease(s / 0.3) * (1 - ease((s - b.hits + 0.06) / 0.18));
      flask.group.scale.setScalar(size * Math.max(0.001, kept));
      flask.fill(leftIn(s));
      // The cork: in, then away over its shoulder, end over end.
      const loose = s - b.pops;
      if (loose < 0) {
        if (flask.cork.parent !== flask.group) flask.group.add(flask.cork);
        flask.cork.position.set(0, flaskLip, 0);
        flask.cork.quaternion.identity();
        flask.cork.scale.setScalar(1);
        flask.cork.visible = true;
      } else {
        if (!popped) {
          popped = true;
          flask.cork.getWorldPosition(flown);
          flew
            .copy(push)
            .multiplyScalar(1.5)
            .addScaledVector(side, 0.9)
            .addScaledVector(up, 2.4);
          group.add(flask.cork);
          for (let k = 0; k < 14; k += 1) {
            const a = k * 2.4;
            fire.emit(
              flown,
              spot.set(
                Math.cos(a) * 0.9,
                1.4 + 0.4 * (k % 3),
                Math.sin(a) * 0.9,
              ),
              glint,
              0.4,
            );
          }
        }
        flask.cork.visible = loose < 1.4;
        flask.cork.scale.setScalar(size);
        flask.cork.position
          .copy(flown)
          .addScaledVector(flew, loose)
          .setY(flown.y + flew.y * loose - 4.6 * loose * loose);
        flask.cork.quaternion.setFromAxisAngle(side, loose * 17);
      }
      // Each gulp, from its lips down its throat into its middle.
      rig.bones.neck.getWorldPosition(neck);
      rig.bones.body.getWorldPosition(held);
      lumps.forEach((lump, k) => {
        const age = (s - b.drinks - (k + 0.35) * b.gulp) / 0.62;
        lump.visible = age > 0 && age < 1;
        if (!lump.visible) return;
        if (age < 0.4) lump.position.lerpVectors(lips, neck, age / 0.4);
        else lump.position.lerpVectors(neck, held, (age - 0.4) / 0.6);
        lump.scale.setScalar(0.055 + 0.05 * Math.sin(age * Math.PI));
        lump.material.opacity = 0.75 * Math.sin(age * Math.PI);
      });
      const drinking = s > b.drinks && s < b.done;
      lamp.at
        .lerpVectors(lips, held, drinking ? 0.45 : 1)
        .addScaledVector(push, 0.62);
      lamp.at.y += 0.3;
      lamp.power = 0.05 * kept + (drinking ? 0.1 * swallow(s) : 0) + 0.8 * hit;
      rings.forEach((ring, k) => {
        const age = (s - b.hits - 0.06 - k * 0.16) / 0.85;
        ring.visible = age > 0 && age < 1;
        if (!ring.visible) return;
        ring.position.copy(hero.at);
        ring.position.y = held.y * (1 - ease(age * 1.6)) + 0.06;
        ring.scale.setScalar(0.25 + 2.5 * (1 - (1 - age) ** 2));
        ring.material.opacity = 0.42 * (1 - age) ** 1.4;
      });
      hearts.rise(s - b.hits - 0.05, held.y, time, dt, hero, fire);
      // The burp: one small pink puff of flame.
      if (s > b.burps + 0.06 && s < b.burps + 0.2)
        fire.emit(
          spot.copy(lips).addScaledVector(way, 0.05),
          push.copy(way).multiplyScalar(1.5).addScaledVector(up, 0.4),
          { ...sprays.breath, from: rose, size: 0.1, to: gold },
          2,
        );
    },
  };
}
