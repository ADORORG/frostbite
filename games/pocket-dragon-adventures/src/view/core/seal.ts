import {
  Color,
  Group,
  Mesh,
  type Object3D,
  PlaneGeometry,
  Vector3,
} from "three";

import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { eggColours } from "../bubble.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { type Kit, solid } from "../world/kit.ts";
import { beatAt, coreAt, type CoreNow, sinking } from "./clock.ts";
import {
  auraShader,
  fleshed,
  forged,
  hornColours,
  horned,
  living,
} from "./look.ts";
import {
  collarShape,
  coreRadius,
  edges,
  heartAt,
  heartShape,
  ringShape,
  talonShape,
} from "./shape.ts";

// The relic core on the shrine's gate: a thing older than the Depths, set in a collar of split stone. Three great rings, one within
// another: the outer of bolted plates cut with runes, the middle of dragon's scale with arteries winding through it, and the centre, a
// bronze collar whose six talons are closed over a beating heart, an egg with something curled up in it. All stand askew. Each ring turned
// home carries the light of the egg that turned it another way in; when the last goes home the power reaches the heart, the talons fly
// open, and fire runs back out through every channel. `clock.ts` says what it is doing and when; this shows it.
export interface Seal {
  readonly group: Group;
  // The three rings, from the outer in.
  readonly rings: readonly Object3D[];
  // The light it throws into the hall.
  readonly lamp: Lamp;
  update(
    state: PlayState,
    time: number,
    dt: number,
    fire: Particles,
    dust: Particles,
  ): void;
}

const ember = new Color("#ff4a16");
const gold = new Color("#ffb04a");
const crimson = new Color("#ff2418");
const spot = new Vector3();
const push = new Vector3();

// The colour of a wandering egg's light, deepened to run in the channels.
const lightOf = (egg: number): Color => {
  const [r, g, b] = eggColours[egg] ?? [1, 0.4, 0.1];
  return new Color().setRGB(r, g, b).lerp(ember, 0.12);
};

export function buildSeal(kit: Pick<Kit, "stone">, detail = 1): Seal {
  const group = new Group();
  group.name = "seal";
  const now = living();
  const metal = forged(now);
  const [inner, middle, outer] = edges;
  const rings = [
    new Mesh(ringShape(middle, outer, detail), metal),
    new Mesh(ringShape(inner, middle, detail), metal),
    new Mesh(ringShape(0, inner, detail), metal),
  ];
  const horn = horned(now);
  hornColours(horn);
  const talons = new Mesh(talonShape(), horn);
  // They swing further than their own bounds.
  talons.frustumCulled = false;
  const heart = new Mesh(heartShape(), fleshed(now));
  heart.position.z = heartAt;
  rings[2]?.add(talons, heart);
  const aura = new Mesh(new PlaneGeometry(3.4, 3.4), auraShader(now));
  aura.position.z = 0.33;
  aura.renderOrder = 4;
  group.add(...rings, solid([collarShape()], kit.stone), aura);
  const lamp = {
    at: new Vector3(),
    colour: new Color(crimson),
    flicker: 0.15,
    power: 0,
    reach: 9,
  };
  // Which egg's light runs in the outer ring: the first found, as far as can be told.
  let first = 0;
  let told = false;
  let phase = 0;
  let lastTick = -1;
  let wentHome = -1;

  const throwFrom = (
    r: number,
    round: number,
    spray: (typeof sprays)[keyof typeof sprays],
    into: Particles,
    out: number,
    along: number,
    jitter = 0.03,
  ): void => {
    spot.set(
      Math.cos(round) * r * coreRadius,
      Math.sin(round) * r * coreRadius,
      0.14,
    );
    group.localToWorld(spot);
    push.set(
      Math.cos(round) * out - Math.sin(round) * along,
      Math.sin(round) * out + Math.cos(round) * along + 0.3,
      0.8 + Math.random() * 1.2,
    );
    into.emit(spot, push, spray, jitter);
  };

  // Metal on metal while a ring grinds, a burst as it goes home, and fire along the channels at the last.
  const sparks = (at: CoreNow, fire: Particles, dust: Particles): void => {
    const ring = at.turning;
    const rim = ring === 0 ? 1 : ring === 1 ? middle : inner;
    const under = ring === 0 ? middle : ring === 1 ? inner : 0.27;
    if (at.grinding > 0) {
      for (let k = 0; k < 14; k += 1)
        throwFrom(
          k % 2 === 0 ? rim : under,
          Math.random() * Math.PI * 2,
          k % 5 === 4 ? sprays.ember : sprays.spark,
          fire,
          0.3,
          ring === 1 ? 2.4 : -2.4,
        );
      if (Math.random() < 0.35)
        throwFrom(rim, Math.random() * Math.PI, sprays.dust, dust, 0.2, 0);
    }
    if (ring >= 0 && at.since >= 0 && wentHome !== ring) {
      wentHome = ring;
      for (let k = 0; k < 70; k += 1)
        throwFrom(
          k % 2 === 0 ? rim : under,
          k * 2.399,
          k % 3 === 0 ? sprays.cinder : sprays.spark,
          fire,
          2.2 + Math.random() * 2,
          0,
        );
      for (let k = 0; k < 14; k += 1)
        throwFrom(rim, k * 0.45, sprays.dust, dust, 0.9, 0, 0.1);
    }
    if (ring < 0) wentHome = -1;
    // The fire coming out: down the three great channels and along the arteries, wherever its front has got to.
    if (at.blaze < 1 && at.blaze > -0.1) {
      const r = 1 - Math.max(0, at.blaze);
      for (let k = 0; k < 9; k += 1) {
        const wound =
          r < middle ? 1.55 * Math.log(Math.max(0.1, r) / middle) : 0;
        throwFrom(
          Math.max(0.24, r - Math.random() * 0.12),
          Math.PI / 2 + ((k % 3) * Math.PI * 2) / 3 + wound,
          k % 3 === 0 ? sprays.cinder : sprays.breath,
          fire,
          0.7,
          0,
          0.08,
        );
      }
    }
  };

  return {
    group,
    lamp,
    rings,
    update(state, time, dt, fire, dust) {
      if (state.tick < lastTick || state.eggs === 0) told = false;
      if (!told && state.eggs !== 0) {
        first = has(state.eggs, 0) ? 0 : 1;
        told = true;
      }
      const moved = state.tick !== lastTick;
      lastTick = state.tick;
      const at = coreAt(state);
      at.angles.forEach((angle, k) => {
        const ring = rings[k];
        if (ring !== undefined) ring.rotation.z = angle;
      });
      phase += dt * at.pulse;
      const beat = beatAt(phase);
      now.time.value = time;
      now.beat.value = beat;
      now.heat.value = at.heat;
      now.reach.value = at.reach;
      now.blaze.value = at.blaze;
      now.open.value = at.open;
      now.arcs.value = at.arcs;
      now.shock.value = at.shock >= 0 && at.shock < 1 ? at.shock : -1;
      now.runes.value.set(...at.runes);
      now.flash.value.set(...at.flash);
      now.outer.value.copy(lightOf(first));
      now.inner.value.copy(lightOf(1 - first));
      if (at.turning === 2)
        now.inner.value.lerp(gold, Math.min(1, Math.max(0, at.since) * 1.4));
      now.heart.value
        .copy(crimson)
        .lerp(gold, Math.max(0, Math.min(0.55, at.heat - 0.75)));
      group.updateMatrixWorld();
      if (moved) sparks(at, fire, dust);
      lamp.at.set(0, 0, 1.15);
      group.localToWorld(lamp.at);
      lamp.colour.copy(now.heart.value);
      const burst = Math.max(...at.flash);
      if (at.turning >= 0 && at.turning < 2 && at.since >= 0)
        lamp.colour.lerp(
          at.turning === 0 ? now.outer.value : now.inner.value,
          0.6,
        );
      lamp.power =
        3.2 * at.heat * (0.55 + 0.7 * beat) +
        16 * burst +
        (at.blaze < 1 && at.sealing >= 0 ? 9 : 0);
      // As the gate sinks, flames burn along its top.
      if (sinking(at))
        for (let k = 0; k < 4; k += 1) {
          spot.set((Math.random() - 0.5) * 3.8, 2.05, 0.1);
          group.localToWorld(spot);
          fire.emit(
            spot,
            push.set(0, 1.4, 0.3),
            k % 2 === 0 ? sprays.breath : sprays.cinder,
            0.12,
          );
        }
    },
  };
}
