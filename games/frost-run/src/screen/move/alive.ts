import { Vector3 } from "three";

import type { LeadId } from "../../rules/leads.ts";
import { antics } from "./antics.ts";
import type { Doing, Pose } from "./poses.ts";
import { clamp, hump, settle, shortest } from "./springs.ts";

// Never a statue: breath, a look at what matters, a blink; and left alone, a habit of its own.
export interface Living {
  readonly centre: number;
  readonly doing: Omit<Doing, "since">;
  // What it should be looking at, if anything.
  readonly eyesOn: Vector3 | null;
  readonly much: (pose: Pose) => number;
  readonly place: Vector3;
  readonly select: boolean;
  readonly speed: number;
  readonly wanted: Pose | null;
  readonly yaw: number;
}

// How long it stands about before it gets up to something.
const patience = 2.2;

export class Alive {
  private readonly to = new Vector3();
  private look = 0;
  private nod = 0;
  private idle = 0;
  private habit = 0;

  constructor(private readonly id: LeadId) {}

  live(living: Living, dt: number): void {
    const { centre, doing, much, speed, wanted, yaw } = living;
    const { figure, time } = doing;
    const still = wanted === null && speed < 0.4;
    const breath = Math.sin(time * 2.2);
    const calm = still || living.select ? 1 : 0.3;
    figure.stretch("body", 1 + breath * 0.014 * calm, 1 + breath * 0.02 * calm);
    figure.turn("head", Math.sin(time * 1.3) * 0.03 * calm);
    figure.both("arm", 0, 0, (0.05 + breath * 0.03) * calm);
    figure.shift("root", Math.sin(time * 0.8) * 0.012 * calm, 0, 0);
    let [side, up] = [0, 0];
    if (living.eyesOn !== null) {
      this.to.copy(living.eyesOn).sub(living.place);
      const far = Math.hypot(this.to.x, this.to.z);
      side = clamp(
        shortest(yaw, Math.atan2(this.to.x, this.to.z)),
        -1.15,
        1.15,
      );
      up = clamp((this.to.y - centre * 1.5) / Math.max(1, far), -0.5, 0.6);
    }
    this.look += (side - this.look) * settle(7, dt);
    this.nod += (up - this.nod) * settle(7, dt);
    figure.turn("head", -this.nod * 0.7, this.look * 0.62);
    figure.turn("neck", 0, this.look * 0.3);
    figure.gaze(clamp(this.look * 1.1, -1, 1), clamp(this.nod * 1.4, -1, 1));
    const glad = much("win") + much("pose") * 0.35;
    const blink =
      hump(time % 3.7, 0, 0.16) + hump((time * 1.31) % 7.1, 3, 3.14);
    const wince = Math.max(much("hurt"), much("roll"));
    figure.lids(
      clamp(blink + wince + much("lose") * 0.45 + much("duck") * 0.4, 0, 1),
      clamp(glad, 0, 1),
    );
    this.idle = still ? this.idle + dt : 0;
    if (this.idle <= patience) return;
    const own = antics[this.id];
    const now = own[this.habit % own.length];
    const t = this.idle - patience;
    if (now === undefined) return;
    if (t < now.long) now.play({ ...doing, since: t }, t);
    else {
      this.habit += 1;
      this.idle = 0.4;
    }
  }
}
