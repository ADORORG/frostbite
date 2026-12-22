import { Group, Matrix4, Quaternion, Vector3 } from "three";

import { fallTicks } from "../rules/constants.ts";
import { inMoment } from "../rules/moments.ts";
import type { PlayState } from "../rules/types.ts";
import { createStartled, startleOf } from "./startle.ts";
import { acted } from "./beast/acts.ts";
import { antic, anticTurn } from "./beast/antics.ts";
import { gaitStance, strideRate } from "./beast/gait.ts";
import { createIdlePlayer } from "./beast/idle.ts";
import type { OutfitId } from "./beast/outfit.ts";
import { applyStance, blinkAt } from "./beast/pose.ts";
import { type BeastRig, buildBeast } from "./beast/rig.ts";
import { blendInto } from "./beast/stance.ts";
import { createWeight } from "./beast/weight.ts";
import type { DragonId } from "./dragons/catalog.ts";
import { loadDragon } from "./dragons/load.ts";
import { actionOf, lookTarget } from "./doing.ts";
import { heightAt } from "./world/relief.ts";
import { createIdling, type IdleNow } from "./idling.ts";
import { lowOf } from "./lair/lift.ts";
import { climbOf } from "./loft/climb.ts";
import { drive, seatOf, strolling } from "./road/driver.ts";
import { wheelPose } from "./road/pose.ts";

// The tiger dragon in the Depths: the run's state, eased between ticks, turned into how it moves on four legs. Where it is and which way it
// faces come from the rules; how fast it goes is measured from where it has been, so a blocked walk is a standstill; its stride runs on
// with the ground covered; what it is doing (landing from the beam, rolling, hopping, breathing fire, flinching, reaching for an egg,
// cheering the hatchlings) is laid over the gait; and left standing it plays its idles. Its eyes go to the nearest thing worth a look.
export interface Hero {
  readonly group: Group;
  // Where it stands, in metres, and the way it faces (radians clockwise from north).
  readonly at: Vector3;
  yaw(): number;
  // The idle it is playing, if any.
  idle(): IdleNow | null;
  // The dragon and outfit it is (or is changing to), and changing them.
  choice(): Choice;
  choose(next: Choice): void;
  // The rig, once the model is read (for the beam-in and the portrait).
  rig(): BeastRig | null;
  // How fast it goes (metres a second) and how long it has stood idle (seconds).
  speed(): number;
  still(): number;
  update(
    state: PlayState,
    previous: PlayState,
    alpha: number,
    dt: number,
    time: number,
    view: HeroView,
  ): void;
  // The mouth, and the way the fire goes from it, in the world.
  mouth(at: Vector3, way: Vector3): void;
  dispose(): void;
}

export interface HeroView {
  // How far round from the way the dragon faces the camera stands (radians, left positive).
  readonly toward: number;
  // How far through the beam-in's landing (0 to 1; 1 once landed).
  readonly arrive: number;
  // Seconds since the supercharged move began (or a large number).
  readonly charged: number;
  // Whether a run is being played (not the title or a replay's pause).
  readonly live: boolean;
}

// The dragon is drawn about twice as big as its model: about a metre from its paws to the tips of its horns.
export const heroScale = 2.1;

const tau = Math.PI * 2;
export const wrap = (angle: number): number =>
  ((((angle + Math.PI) % tau) + tau) % tau) - Math.PI;
export const yawOf = (facing: number): number => (facing * Math.PI) / 8;
export const bearing = (dx: number, dz: number): number => Math.atan2(dx, -dz);

// Where the mouth is on a dragon at rest (in its own frame, before the hero's size), and the way it breathes.
const mouthAt = new Vector3(0, 0.245, 0.3);
const breathWay = new Vector3(0, -0.12, 1).normalize();
// How far below the model's origin a sitting dragon's tail rests (the deepest of the official models), in model metres.
export const sitFloor = 0.028;

// Which dragon the player leads, and in what.
export interface Choice {
  readonly dragon: DragonId;
  readonly outfit: OutfitId;
}

export const firstChoice: Choice = { dragon: "tiger", outfit: "street" };

export function createHero(detail: number, choice: Choice = firstChoice): Hero {
  const group = new Group();
  group.name = "hero";
  let rig: BeastRig | null = null;
  let mouthLocal = new Vector3();
  let wanted = choice;
  const dress = (next: Choice): void => {
    wanted = next;
    void loadDragon(next.dragon).then((model) => {
      if (wanted !== next) return;
      const built = buildBeast(model, next.dragon, "hero", detail, next.outfit);
      built.root.scale.setScalar(heroScale);
      if (rig !== null) {
        group.remove(rig.root);
        rig.dispose();
      }
      group.add(built.root);
      built.root.updateMatrixWorld(true);
      const head = built.bones.head;
      mouthLocal = mouthAt
        .clone()
        .multiplyScalar(heroScale)
        .applyMatrix4(built.root.matrixWorld)
        .applyMatrix4(new Matrix4().copy(head.matrixWorld).invert());
      rig = built;
    });
  };
  dress(choice);
  const at = new Vector3();
  let faintedAt = Number.POSITIVE_INFINITY;
  const last = new Vector3();
  const spot = new Vector3();
  const headQ = new Quaternion();
  const idling = createIdling();
  let yaw = 0;
  let speed = 0;
  let stride = 0;
  let started = false;
  let lastHurt = -1;
  let lastAct = "";
  let reach = 9;
  let hurt = 9;
  let fire = 1;
  let lookYaw = 0;
  let climbed = 1;
  const weight = createWeight();
  const resting = createIdlePlayer(4111);
  const startled = createStartled();
  return {
    at,
    choice: () => wanted,
    choose(next) {
      if (next.dragon !== wanted.dragon || next.outfit !== wanted.outfit)
        dress(next);
    },
    dispose: () => rig?.dispose(),
    group,
    idle: () => idling.now(),
    mouth(point, way) {
      if (rig === null) {
        point.copy(at).setY(0.6);
        way.set(Math.sin(yaw), -0.1, -Math.cos(yaw));
        return;
      }
      const head = rig.bones.head;
      point.copy(mouthLocal).applyMatrix4(head.matrixWorld);
      head.getWorldQuaternion(headQ);
      way
        .copy(breathWay)
        .applyQuaternion(headQ.multiply(rig.rest(head).inverse));
    },
    rig: () => rig,
    speed: () => speed,
    still: () => idling.still(),
    update(state, previous, alpha, dt, time, view) {
      // From one place to another altogether (up the vines, through a door) it goes at once.
      const gone = Math.abs(state.z - previous.z) > 5_000;
      const share = gone ? 1 : alpha;
      at.set(
        (previous.x + (state.x - previous.x) * share) / 1000,
        0,
        (previous.z + (state.z - previous.z) * share) / 1000,
      );
      const kart = wheelPose(state, previous, alpha, time);
      if (kart !== null) at.set(kart.x, kart.y, kart.z);
      if (!started || at.distanceTo(last) > 5 || kart !== null) last.copy(at);
      started = true;
      const moved = Math.min(at.distanceTo(last), 0.5);
      last.copy(at);
      const measured =
        kart !== null ? strolling(kart) : dt > 0 ? Math.min(7, moved / dt) : 0;
      speed += (measured - speed) * (1 - Math.exp(-12 * dt));
      const turning = wrap(yawOf(state.facing) - yaw);
      const step = turning * (state.rolling > 0 ? 1 : 1 - Math.exp(-11 * dt));
      yaw = kart === null ? wrap(yaw + step) : kart.yaw;
      // Turning on the spot steps the paws round too.
      const gait = Math.max(
        speed / heroScale,
        dt > 0 ? Math.min(0.9, (Math.abs(step) / dt) * 0.16) : 0,
      );
      stride =
        (stride +
          ((kart === null ? moved : measured * dt) / heroScale +
            Math.abs(step) * 0.12) *
            strideRate(gait)) %
        (tau * 1000);
      const act = `${String(state.eggs)}.${String(state.read)}.${state.phase}.${String(state.potions)}`;
      if (lastAct !== "" && act !== lastAct) reach = 0;
      lastAct = act;
      if (state.lastHurt !== lastHurt && state.lastHurt >= 0) hurt = 0;
      lastHurt = state.lastHurt;
      reach += dt;
      hurt += dt;
      fire = state.breathing
        ? Math.min(0.5, fire < 1 ? fire + dt * 4 : 0)
        : Math.min(1, fire + dt * 2.5);
      if (!state.ended) faintedAt = Number.POSITIVE_INFINITY;
      else if (state.cause === "fainted" && !Number.isFinite(faintedAt))
        faintedAt = time;
      const doing = actionOf(state, alpha, {
        arrive: view.arrive,
        charged: view.charged,
        fainted: time - faintedAt,
        fire,
        hurt,
        reach,
      });
      const idle = idling.update(
        dt,
        doing.action === "none" &&
          gait < 0.08 &&
          view.live &&
          !state.ended &&
          !inMoment(state),
      );
      const target = lookTarget(state);
      const wanted =
        target === null
          ? Math.sin(time * 0.37) * 0.25
          : wrap(bearing(target.x / 1000 - at.x, target.z / 1000 - at.z) - yaw);
      lookYaw +=
        (Math.max(-0.9, Math.min(0.9, -wanted)) - lookYaw) *
        (1 - Math.exp(-5 * dt));
      const stance = gaitStance(
        gait,
        stride,
        Math.max(-1, Math.min(1, turning * 1.5)),
        time,
      );
      stance.headYaw += lookYaw * (1 - Math.min(1, gait));
      const action = acted(doing.action, doing.t, time);
      blendInto(stance, action.stance, action.weight);
      if (idle !== null) stance.headYaw += view.toward * 0.4 * idle.weight;
      if (idle?.antic)
        blendInto(
          stance,
          antic(idle.antic.name, idle.antic.t, time),
          idle.antic.weight,
        );
      if (doing.action === "hop")
        stance.lift += Math.sin(Math.PI * Math.min(1, doing.t)) * 0.3;
      stance.lids = Math.max(stance.lids + 0.12, blinkAt(time));
      startled(stance, startleOf(state, alpha), time, dt, view.toward);
      const climbing = climbOf(state, alpha);
      if (climbing !== null)
        blendInto(stance, gaitStance(1.3, climbing.stride, 0, time), 1);
      if (kart !== null) drive(stance, state, kart, time);
      weight.apply(stance, gait, dt);
      group.position.copy(at);
      group.position.y +=
        (kart === null ? heightAt(at.x, at.z) : 0) - lowOf(state, alpha);
      // Where the floor has gone it drops out of sight, and claws its way up over the edge.
      if (state.falling > 0) {
        const t = 1 - (state.falling - alpha) / fallTicks;
        group.position.y -= 5.4 * t * t;
        climbed = 0;
      } else if (climbed < 1) {
        climbed = Math.min(1, climbed + dt * 2.4);
        group.position.y -= 0.75 * (1 - climbed) ** 2;
      }
      // Sitting, it is raised to where the official models put the floor under a sitting dragon (its tail rests a little below the
      // model's origin), and lifted a touch more while it sits down or gets up, so no paw or tail dips into the ground on the way.
      if (idle !== null)
        group.position.y +=
          heroScale *
          (sitFloor * idle.weight + 0.05 * Math.sin(Math.PI * idle.weight));
      const spun = idle?.antic ? anticTurn(idle.antic.name, idle.antic.t) : 0;
      group.rotation.set(0, Math.PI - yaw + spun, 0, "YXZ");
      // Up on end against the vines, hand over hand.
      if (climbing !== null) {
        group.position.y += climbing.high;
        group.rotation.x = -1.2 * climbing.upright;
      }
      if (kart !== null) {
        const seat = seatOf(kart);
        group.rotation.set(-kart.pitch, Math.PI - yaw, kart.roll, "YXZ");
        spot.set(seat.x, seat.y, seat.z).applyEuler(group.rotation);
        group.position.add(spot);
        group.rotation.y -= seat.turned;
      }
      if (rig !== null) {
        applyStance(rig, stance, time);
        resting.apply(rig, idle, dt);
        rig.outfit?.update(time, Math.min(1, speed / 3));
      }
    },
    yaw: () => yaw,
  };
}
