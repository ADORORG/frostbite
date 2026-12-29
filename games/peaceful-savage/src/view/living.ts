import { Group, Vector3 } from "three";

import type { EffectName } from "../audio.ts";
import { ticksPerSecond } from "../rules/constants.ts";
import { zoneAt } from "../rules/geometry.ts";
import { things } from "../rules/things.ts";
import type { PlayState } from "../rules/types.ts";
import { type Air, createAir } from "./fx/air.ts";
import { createPrints } from "./fx/prints.ts";
import { createRipples } from "./fx/ripples.ts";
import type { Walker } from "./fx/rubble.ts";
import { changesAt } from "./dressing.ts";
import { createTreading, wetFor } from "./treading.ts";
import { breachAt, burrowAt, pace } from "./world/burrow.ts";
import { buildCurtain } from "./world/curtain.ts";
import { bowls, buildFires } from "./world/fire.ts";
import { buildFlutter } from "./world/flutter.ts";
import { groundAt, pond } from "./world/ground.ts";
import { buildLitter } from "./world/litter.ts";
import { buildLoose, type Kind } from "./world/loose.ts";
import type { Rooms } from "./world/rooms.ts";
import { buildToys, chest } from "./world/toys.ts";

// The place answers whoever walks in it: their feet raise dust, splash, and leave prints of light; leaves go up round them; blocks, balls and
// clods are shouldered aside and stay where they are left; the toys leap out of their chest and the curtains slide; the fire bowls burn once lit; and as the land's colour comes back, so do
// its butterflies. All of it is only seen and heard. The rules never read it, so a run scores the same with it or without.
export interface Living {
  readonly group: Group;
  // How hard the ground shakes just now (0 for not at all): the hill breaking open, or the great snake going by close under the grass.
  shaking(): number;
  // What has just been heard, once.
  sounds(): readonly EffectName[];
  update(frame: LivingFrame): void;
}

export interface LivingFrame {
  readonly camera: Vector3 | null;
  readonly dt: number;
  // The lead first, then whoever walks with them, in metres.
  readonly feet: readonly { readonly at: Vector3; readonly yaw: number }[];
  readonly state: PlayState;
  readonly time: number;
}

const knocks: Readonly<Record<Kind, readonly EffectName[]>> = {
  ball: ["bounceA", "bounceB"],
  block: ["clackA", "clackB"],
  clod: ["clodA", "clodB"],
};
// The least time between two knocks, and between two rustles (seconds).
const apart = { knock: 0.13, rustle: 0.3 } as const;

const [chestAt, curtainAt, wardrobeAt] = [
  "toychest",
  "curtain",
  "wardrobe",
].map((id) => things.findIndex((thing) => thing.id === id));

const standsAt = (at: Vector3): number =>
  zoneAt({ x: at.x * 1000, z: at.z * 1000 }) === "meadow"
    ? groundAt(at.x, at.z)
    : 0;

export function buildLiving(
  rooms: Rooms,
  amount: number,
  lights: boolean,
  fine = true,
): Living {
  const group = new Group();
  group.name = "living";
  const air: Air = createAir();
  const prints = createPrints();
  const ripples = createRipples();
  const fires = buildFires(rooms.tones.meadow, lights, fine);
  const loose = buildLoose(rooms, fine);
  const litter = buildLitter(rooms, amount);
  const flutter = buildFlutter();
  const toys = buildToys(rooms.tones.kids);
  const curtain = buildCurtain(rooms.tones.parents);
  const treading = createTreading();
  group.add(
    air.points,
    prints.mesh,
    ripples.group,
    fires.group,
    loose.group,
    litter.group,
    flutter.mesh,
    toys.group,
    curtain.group,
  );
  const last: Vector3[] = [];
  let heard: EffectName[] = [];
  let knocked = -1;
  let rustled = -1;
  let turn = 0;
  let shaken = 0;
  let risen = -1;
  // When the wardrobe was last opened, and nobody changed yet.
  let opened = -1;
  let dressedAt = -1;
  const one = <T>(of: readonly T[]): T | undefined => {
    turn += 1;
    return of[turn % of.length];
  };
  const say = (name: EffectName | undefined): void => {
    if (name !== undefined) heard.push(name);
  };
  const walking = (feet: LivingFrame["feet"], dt: number): Walker[] =>
    feet.map(({ at }, k) => {
      const before = last[k] ?? at;
      const [vx, vz] =
        dt > 0 ? [(at.x - before.x) / dt, (at.z - before.z) / dt] : [0, 0];
      last[k] = at.clone();
      // Set down somewhere else in one go, they pushed nothing on the way.
      const far = Math.hypot(vx, vz) > 12;
      return {
        vx: far ? 0 : vx,
        vz: far ? 0 : vz,
        x: at.x,
        y: standsAt(at),
        z: at.z,
      };
    });
  const tread = (frame: LivingFrame, lead: Walker | undefined): void => {
    const step = treading(lead ?? null, frame.dt);
    const [first] = frame.feet;
    if (step === null || lead === undefined || first === undefined) return;
    const at = new Vector3(lead.x, lead.y, lead.z);
    if (step.on === "water") {
      const hard = step.running ? 1 : 0.4;
      ripples.ring(at.clone().setY(pond.level + 0.02), hard);
      air.puff("drop", [at.x, pond.level + 0.04, at.z], [0, 1.3 + hard, 0], {
        count: step.running ? 16 : 7,
        spread: 0.7 + hard * 0.6,
      });
      return;
    }
    if (step.wet < wetFor) prints.step(at, first.yaw, step.left, "wet");
    else if (frame.state.touchedTree)
      prints.step(at, first.yaw, step.left, "gold");
    if (step.on === "turf" || step.running)
      air.puff(
        "dust",
        [at.x, at.y + 0.05, at.z],
        [-lead.vx * 0.15, 0.22, -lead.vz * 0.15],
        { count: step.running ? 3 : 1, spread: 0.25 },
      );
  };
  return {
    group,
    shaking: () => shaken,
    sounds() {
      const out = heard;
      heard = [];
      return out;
    },
    update(frame) {
      const { camera, dt, feet, state, time } = frame;
      const walkers = walking(feet, dt);
      const [lead] = walkers;
      tread(frame, lead);
      shaken = 0;
      const { news } = state;
      if (news?.kind === "rise" && news.tick !== risen) {
        risen = news.tick;
        shaken = 0.34;
      } else if (lead !== undefined && !state.jackets) {
        const snake = burrowAt(time * pace);
        const near = 1 - Math.hypot(snake.x - lead.x, snake.z - lead.z) / 8;
        shaken = Math.max(0, near) * breachAt(time) * 0.09;
      }
      if (
        news?.kind === "thing" &&
        news.tick !== dressedAt &&
        Number(news.detail) === wardrobeAt &&
        state.thingsOn[wardrobeAt] === true &&
        state.tick - news.tick < ticksPerSecond
      ) {
        dressedAt = news.tick;
        opened = time;
      }
      // Whoever walks away from it is not changed (dressing.ts).
      if (state.moving >= 0) opened = -1;
      if (opened >= 0 && time - opened > changesAt) {
        opened = -1;
        say("woven");
        for (const { x, y, z } of walkers)
          for (const high of [0.3, 0.8, 1.3])
            air.puff("spark", [x, y + high, z], [0, 1.1, 0], {
              count: 9,
              spread: 1.1,
            });
      }
      const { hard, on } = loose.update(walkers, dt);
      if (hard > 0.12 && time - knocked > apart.knock) {
        knocked = time;
        say(one(knocks[on]));
        if (on === "clod" && lead !== undefined)
          air.puff("dust", [lead.x, lead.y + 0.15, lead.z], [0, 0.4, 0], {
            count: 3,
            spread: 0.5,
          });
      }
      const isOn = (at = -1): boolean => state.thingsOn[at] === true;
      const played = toys.update(isOn(chestAt), walkers, time, dt);
      if (played.leapt) {
        say(one(["leapA", "leapB", "leapC"] as const));
        air.puff("spark", [chest.x, 0.6, chest.z], [0, 2, 0.6], {
          count: 9,
          spread: 0.9,
        });
      }
      if (played.hard > 0.2 && time - knocked > apart.knock) {
        knocked = time;
        say(one(knocks.block));
      }
      curtain.update(isOn(curtainAt), walkers, time, dt);
      const sent = litter.update(walkers, time, dt);
      if (sent > 0 && time - rustled > apart.rustle) {
        rustled = time;
        say(one(["rustleA", "rustleB"] as const));
      }
      const burning = bowls.map(({ index }) => state.thingsOn[index] === true);
      if (fires.update(burning, camera, time, dt, air)) say("fireCatch");
      flutter.update(rooms.tones.meadow.value, walkers, time, dt);
      ripples.update(dt);
      prints.update(dt);
      air.update(dt);
    },
  };
}
