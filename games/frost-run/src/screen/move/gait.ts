import { Quaternion, Vector3 } from "three";

import type { Leg } from "./legs.ts";
import { smooth } from "./springs.ts";

// Walking and running by distance and not by time, so that no foot ever slides: a foot that comes down stays where it came down while the
// body goes over it, and then swings to where it will be wanted next. The stride is as long as the legs allow, so short legs scamper and
// long ones lope, at whatever speed the rules say.
interface Foot {
  readonly leg: Leg;
  // Where in the stride it comes down, 0 to 1.
  readonly beat: number;
  readonly down: Vector3;
  readonly from: Vector3;
  readonly now: Vector3;
  planted: boolean;
  tip: number;
  // A step taken standing still, to get a foot back under the body.
  shuffle: number;
}

export interface Tread {
  readonly at: Vector3;
  readonly left: boolean;
}

const upright = new Vector3(0, 1, 0);

export class Gait {
  // How far through the stride they are, and how hard they are at it (0 standing, 1 running flat out).
  stride = 0;
  drive = 0;
  readonly trodden: Tread[] = [];
  private readonly feet: readonly Foot[];
  private readonly long: number;
  private readonly want = new Vector3();
  private readonly level = new Quaternion();
  private readonly tucked = new Vector3();
  private fresh = true;

  constructor(legs: readonly (readonly [Leg, number])[]) {
    this.feet = legs.map(([leg, beat]) => ({
      beat,
      down: new Vector3(),
      from: new Vector3(),
      leg,
      now: new Vector3(),
      planted: true,
      shuffle: 1,
      tip: 0,
    }));
    this.long = Math.max(0.1, ...legs.map(([leg]) => leg.long));
  }

  // Put down somewhere new: every foot is there at once.
  reset(): void {
    this.fresh = true;
  }

  // Where a foot would stand at rest, in the world.
  private under(
    foot: Foot,
    place: Vector3,
    yaw: number,
    size: number,
  ): Vector3 {
    return this.want
      .copy(foot.leg.home)
      .multiplyScalar(size)
      .applyAxisAngle(upright, yaw)
      .add(place);
  }

  // `speed` in metres a second along (vx, vz); `air` 0 on the ground to 1 off it, with the feet drawn up by `tuck`.
  update(
    dt: number,
    place: Vector3,
    yaw: number,
    velocity: Vector3,
    size: number,
    air: number,
    tuck: number,
  ): void {
    this.trodden.length = 0;
    this.level.setFromAxisAngle(upright, yaw);
    const speed = Math.hypot(velocity.x, velocity.z);
    const drive = Math.min(1, speed / (4.6 * size));
    this.drive += (drive - this.drive) * (1 - Math.exp(-12 * dt));
    // How much of a stride a foot is down for, and how far the body goes in that time.
    const duty = 0.62 - 0.3 * drive;
    const travel = this.long * size * (0.9 + 0.75 * drive);
    const cycle = speed > 0.15 ? speed / (travel / duty) : 0;
    this.stride = (this.stride + cycle * dt) % 1;
    const moving = speed > 0.35 && air < 0.5;
    for (const [index, foot] of this.feet.entries()) {
      const under = this.under(foot, place, yaw, size);
      if (this.fresh) {
        foot.down.copy(under);
        foot.now.copy(under);
      }
      const ground = foot.leg.home.y * size;
      if (moving) {
        const phase = (this.stride + foot.beat) % 1;
        const down = phase < duty;
        if (down && !foot.planted) {
          foot.down.copy(foot.now).setY(place.y + ground);
          this.trodden.push({ at: foot.down.clone(), left: index % 2 === 0 });
        }
        if (!down && foot.planted) foot.from.copy(foot.now);
        foot.planted = down;
        foot.shuffle = 1;
        if (down) {
          foot.now.copy(foot.down);
          // Off the ball of the foot as the body leaves it behind.
          foot.tip = 0.9 * drive * Math.max(0, phase / duty - 0.55);
        } else {
          const t = (phase - duty) / (1 - duty);
          // Where it will be wanted: half of what the body covers with it down, ahead of the hip.
          under.x += (velocity.x / speed) * travel * 0.5;
          under.z += (velocity.z / speed) * travel * 0.5;
          foot.now.lerpVectors(foot.from, under, smooth(t));
          foot.now.y =
            place.y +
            ground +
            Math.sin(Math.PI * t) * this.long * size * (0.22 + 0.3 * drive);
          foot.tip = 0.7 * drive * (1 - t) - 0.25 * drive * t;
        }
      } else if (air < 0.5) this.stand(foot, under, dt, index, size);
      else {
        foot.planted = false;
        foot.now.copy(under);
        foot.down.copy(under);
        foot.shuffle = 1;
      }
      // Off the ground the feet come with the body, drawn up under it or trailing.
      if (air > 0) {
        this.tucked
          .copy(this.under(foot, place, yaw, size))
          .addScaledVector(upright, this.long * size * tuck);
        this.tucked.x -= velocity.x * 0.02 * (1 - tuck);
        this.tucked.z -= velocity.z * 0.02 * (1 - tuck);
        foot.now.lerp(this.tucked, air);
        foot.tip += (0.6 * (1 - tuck) - foot.tip) * air;
      }
    }
    this.fresh = false;
  }

  // Standing: a foot left out of place comes back under the body in one small step, and only one foot at a time.
  private stand(
    foot: Foot,
    under: Vector3,
    dt: number,
    index: number,
    size: number,
  ): void {
    const busy = this.feet.some(
      (other, at) => at !== index && at % 2 !== index % 2 && other.shuffle < 1,
    );
    if (foot.shuffle >= 1) {
      if (!foot.planted) {
        foot.planted = true;
        foot.down.copy(foot.now).setY(under.y);
      }
      if (!busy && foot.down.distanceTo(under) > this.long * size * 0.32) {
        foot.shuffle = 0;
        foot.from.copy(foot.now);
      }
    }
    if (foot.shuffle < 1) {
      foot.shuffle = Math.min(1, foot.shuffle + dt / 0.17);
      foot.now.lerpVectors(foot.from, under, smooth(foot.shuffle));
      foot.now.y =
        under.y + Math.sin(Math.PI * foot.shuffle) * this.long * size * 0.25;
      if (foot.shuffle >= 1) {
        foot.down.copy(under);
        this.trodden.push({ at: under.clone(), left: index % 2 === 0 });
      }
    } else foot.now.copy(foot.down);
    foot.tip *= Math.exp(-14 * dt);
  }

  // Bends the legs to the feet, once the body above them has been posed.
  bend(): void {
    for (const foot of this.feet)
      foot.leg.reach(foot.now, this.level, foot.tip);
  }
}
