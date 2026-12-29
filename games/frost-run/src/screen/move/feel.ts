import { Vector3 } from "three";

import { clamp, type Pull, settle } from "./springs.ts";

// What everything that hangs on a hero feels: how it goes and how that is changing, by its own left, up and ahead.
export class Feel {
  readonly pull = { ahead: 0, side: 0, turning: 0, up: 0 };
  private readonly was = new Vector3();
  private climbed = 0;

  // Put down somewhere, with nothing felt of how it got there.
  begin(velocity: Vector3, high: number): void {
    this.was.copy(velocity);
    this.climbed = high;
  }

  step(
    velocity: Vector3,
    high: number,
    yaw: number,
    turned: number,
    dt: number,
  ): Pull {
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const quick = Math.max(dt, 0.004);
    const gain = 0.06;
    const ax = velocity.x + ((velocity.x - this.was.x) / quick) * gain;
    const az = velocity.z + ((velocity.z - this.was.z) / quick) * gain;
    this.was.copy(velocity);
    const up = clamp((high - this.climbed) / quick, -9, 9);
    this.climbed = high;
    const k = settle(16, dt);
    this.pull.ahead += (ax * s + az * c - this.pull.ahead) * k;
    this.pull.side += (ax * c - az * s - this.pull.side) * k;
    this.pull.up += (up - this.pull.up) * k;
    this.pull.turning += (turned - this.pull.turning) * k;
    return this.pull;
  }
}
