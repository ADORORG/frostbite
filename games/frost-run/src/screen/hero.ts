import {
  Group,
  type Mesh,
  type MeshBasicMaterial,
  type Object3D,
  type PlaneGeometry,
  Vector3,
} from "three";

import type { Lead } from "../rules/leads.ts";
import { makeBlob, placeBlob } from "./blob.ts";
import { Alive } from "./move/alive.ts";
import { type Character, characters } from "./move/characters.ts";
import { Feel } from "./move/feel.ts";
import { Figure } from "./move/figure.ts";
import { Gait, type Tread } from "./move/gait.ts";
import { goAbout } from "./move/going.ts";
import { Leg } from "./move/legs.ts";
import { type Doing, type Pose, poses } from "./move/poses.ts";
import { clamp, Dangle, settle, shortest, Spring } from "./move/springs.ts";

// One hero on the screen, alive: it runs on feet that stay where they fall, leans and rolls with its own weight, looks at what matters, and is
// up to something when it is left alone. The layers go on in this order each frame: how it gets about, what it is doing, what it is like
// (breath, a look, a blink), what hangs on it, and last its feet. Nothing here changes a run; it only shows one.
export interface HeroFrame {
  readonly airborne: boolean;
  readonly ducking: boolean;
  readonly facing: number;
  readonly grown: boolean;
  readonly hovering: boolean;
  readonly lost: boolean;
  readonly place: Vector3;
  readonly rolling: boolean;
  readonly safe: boolean;
  readonly select: boolean;
  readonly shooting: boolean;
  // The hero's going, in metres a second along the scene's floor.
  readonly velocity: Vector3;
  readonly stunned: boolean;
  readonly won: boolean;
  // What it should be looking at, if anything.
  readonly eyesOn: Vector3 | null;
}

const order: readonly Pose[] = [
  "win",
  "lose",
  "hurt",
  "roll",
  "duck",
  "hover",
  "hop",
  "aim",
  "pose",
];

export class HeroView {
  readonly root = new Group();
  readonly character: Character;
  readonly figure: Figure;
  private readonly tilt = new Group();
  private readonly shadow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly gait: Gait;
  private readonly dangles: readonly Dangle[];
  private readonly amounts = new Map<Pose, { k: number; since: number }>();
  private readonly centre: number;
  private readonly squash = new Spring(150, 11);
  private readonly size = new Spring(90, 11);
  private readonly pitch = new Spring(60, 11);
  private readonly bank = new Spring(70, 11);
  private readonly feel = new Feel();
  private readonly alive: Alive;
  private yaw = 0;
  private spin = 0;
  private air = 0;
  private flash = 0;
  private time: number;
  private begun = false;

  constructor(readonly lead: Lead) {
    this.character = characters[lead.id];
    this.figure = new Figure(lead.id, this.character.look, this.character.lid);
    // (So that five of them side by side do not breathe and blink as one.)
    this.time = lead.id.length * 1.7 + lead.id.charCodeAt(0) * 0.13;
    this.centre = lead.height / 2000;
    this.figure.root.position.y = -this.centre;
    this.tilt.position.y = this.centre;
    this.tilt.add(this.figure.root);
    this.root.add(this.tilt);
    this.root.updateMatrixWorld(true);
    this.gait = new Gait(
      this.character.legs.map(([thigh, shin, foot, beat]) => [
        new Leg(this.figure, [thigh, shin, foot]),
        beat,
      ]),
    );
    this.dangles = this.character.dangles.map((spec) => new Dangle(spec));
    this.shadow = makeBlob((lead.radius / 1000) * 2.6);
    this.size.rest(1);
    this.alive = new Alive(lead.id);
  }

  // The blob shadow lives on the floor, not in the hero, so it is added to the scene beside it.
  get blob(): Object3D {
    return this.shadow;
  }

  // Where its feet have just come down.
  get trodden(): readonly Tread[] {
    return this.gait.trodden;
  }

  get grown(): number {
    return this.size.value;
  }

  // Where a point of it is in the scene: its mouth for a breath, its hand for a throw.
  spot(name: string, into: Vector3): Vector3 {
    return this.figure.bone(name).getWorldPosition(into);
  }

  // Put down somewhere else, with no running there.
  land(yaw: number): void {
    this.begun = false;
    this.yaw = yaw;
  }

  private doing(frame: HeroFrame): Pose | null {
    if (frame.won) return "win";
    if (frame.lost) return "lose";
    if (frame.stunned) return "hurt";
    if (frame.rolling) return "roll";
    if (frame.airborne) return frame.hovering ? "hover" : "hop";
    if (frame.ducking) return "duck";
    if (frame.shooting) return "aim";
    return frame.select ? "pose" : null;
  }

  update(dt: number, frame: HeroFrame): void {
    this.time += dt;
    const { character, figure } = this;
    if (!this.begun) {
      this.feel.begin(frame.velocity, frame.place.y);
      this.gait.reset();
    }
    this.begun = true;
    const speed = Math.hypot(frame.velocity.x, frame.velocity.z);
    const turned = this.turnTo(frame.facing, dt);
    const pull = this.feel.step(
      frame.velocity,
      frame.place.y,
      this.yaw,
      turned,
      dt,
    );

    const wanted = this.doing(frame);
    if (frame.airborne !== this.air > 0.5) {
      if (frame.airborne) this.squash.kick(3.4);
      else this.squash.kick(-3.6);
    }
    this.air = frame.airborne ? 1 : Math.max(0, this.air - dt * 14);
    if (frame.stunned && this.flash <= 0 && !this.held("hurt")) this.flash = 1;
    this.flash = Math.max(0, this.flash - dt * 5);

    figure.rest();
    figure.gaze(0, 0);
    figure.lids(0, 0);
    goAbout(
      figure,
      character,
      this.gait.drive * (1 - this.air),
      this.gait.stride,
      speed,
      frame.airborne,
    );
    this.act(wanted, dt);
    this.alive.live(
      {
        centre: this.centre,
        doing: { character, figure, time: this.time },
        eyesOn: frame.eyesOn,
        much: (pose) => this.much(pose),
        place: frame.place,
        select: frame.select,
        speed,
        wanted,
        yaw: this.yaw,
      },
      dt,
    );
    for (const dangle of this.dangles)
      figure.turn(dangle.spec.bone, ...dangle.step(pull, this.time, dt));

    this.stand(frame, speed, dt);
    const size = this.size.value;
    const tuck = frame.rolling ? 0.75 : frame.hovering ? 0.25 : 0.42;
    const off = Math.max(
      this.air,
      frame.rolling ? 1 : 0,
      this.much("win") * 0.6,
    );
    this.root.updateMatrixWorld(true);
    this.gait.update(
      dt,
      frame.place,
      this.yaw,
      frame.velocity,
      size,
      off,
      tuck,
    );
    if (!frame.rolling) this.gait.bend();
    else {
      for (const [thigh, shin] of character.legs) {
        figure.turn(thigh, -1.5);
        figure.turn(shin, 1.9);
      }
    }
    // Safe for a moment after a fall or a hit: it glows, and is never out of sight.
    const safe = frame.safe ? 0.22 + 0.22 * Math.sin(this.time * 16) : 0;
    this.figure.skin.flash.value = Math.max(this.flash * 0.7, safe);
    placeBlob(
      this.shadow,
      frame.place.x,
      frame.place.z,
      frame.place.y,
      (this.lead.radius / 1000) * 2.6 * size,
    );
  }

  private much(pose: Pose): number {
    return this.amounts.get(pose)?.k ?? 0;
  }
  private held(pose: Pose): boolean {
    return this.much(pose) > 0.05;
  }

  private turnTo(facing: number, dt: number): number {
    const step =
      shortest(this.yaw, facing) * settle(15 / this.character.weight, dt);
    this.yaw += step;
    return dt > 0 ? step / dt : 0;
  }

  private act(wanted: Pose | null, dt: number): void {
    for (const pose of order) {
      const known = this.amounts.get(pose) ?? { k: 0, since: 0 };
      this.amounts.set(pose, known);
      const on = pose === wanted;
      if (on && known.k < 0.02) known.since = 0;
      known.k += ((on ? 1 : 0) - known.k) * settle(on ? 17 : 11, dt);
      if (known.k < 0.01) {
        known.k = 0;
        continue;
      }
      known.since += dt;
      poses[pose](this.told(known.since), known.k);
    }
  }
  private told(since: number): Doing {
    const { character, figure, time } = this;
    return { character, figure, since, time };
  }

  // The hero as a whole: where it stands, which way it is turned, how it leans, how large it is, and the spin of a roll.
  private stand(frame: HeroFrame, speed: number, dt: number): void {
    this.root.position.copy(frame.place);
    this.root.rotation.y = this.yaw;
    const { bank, pitch, size, squash, tilt } = this;
    size.step(frame.grown ? 2000 / this.lead.height : 1, dt);
    squash.step(0, dt);
    // Back as it brakes, on as it starts; over into a turn.
    const lean = clamp((this.feel.pull.ahead - speed) * 0.05, -0.3, 0.3);
    pitch.step(frame.airborne ? 0 : lean, dt);
    bank.step(
      clamp(-this.feel.pull.turning * 0.05 * Math.min(1, speed / 4), -0.3, 0.3),
      dt,
    );
    this.spin = frame.rolling
      ? this.spin + (speed / Math.max(0.35, this.centre)) * dt
      : shortest(0, this.spin) * Math.exp(-14 * dt);
    tilt.rotation.set(this.spin + pitch.value, 0, bank.value);
    const pressed = clamp(squash.value, -0.35, 0.35);
    tilt.scale.set(
      size.value * (1 - pressed * 0.5),
      size.value * (1 + pressed),
      size.value * (1 - pressed * 0.5),
    );
    tilt.position.y = this.centre * size.value * (1 + pressed * 0.6);
  }

  dispose(): void {
    this.figure.dispose();
    this.root.removeFromParent();
    this.shadow.removeFromParent();
  }
}
