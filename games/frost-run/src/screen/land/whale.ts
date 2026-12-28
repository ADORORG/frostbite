import { Group, type Object3D } from "three";

import { Figure } from "../move/figure.ts";

// The whale under the ice. Now and then its long back goes by out in the water; and when a round is won it comes right up out of the sea, turns
// over in the air, and goes in again with a noise like a door.
export const leapLong = 2.6;

export class Whale {
  readonly root = new Group();
  private readonly figure = new Figure(
    "whale",
    { edge: "#9fd4ff", fuzz: 0.05, rough: 0.35 },
    "#2c4f86",
  );
  private time = 0;
  private leaping = -1;
  private readonly from = { across: 0, x: 0, z: 0 };

  constructor(
    // Where it breaks the water, and how hard.
    private readonly splash: (x: number, z: number, hard: number) => void,
  ) {
    this.root.add(this.figure.root);
  }

  get body(): Object3D {
    return this.root;
  }

  // Up out of the water at (x, z), going across to the right (1) or the left (-1).
  leap(x: number, z: number, across: number): void {
    this.leaping = 0;
    Object.assign(this.from, { across, x, z });
  }

  // `far`: how far out it keeps, and whether there is water to be in at all.
  update(dt: number, far: number, water: boolean): void {
    this.time += dt;
    const { figure, root } = this;
    figure.rest();
    const beat = Math.sin(this.time * 2.4);
    figure.turn("tail.1", beat * 0.16);
    figure.turn("tail.2", Math.sin(this.time * 2.4 - 0.8) * 0.26);
    figure.both("fin", 0, 0, 0.2 * beat);
    if (this.leaping >= 0) {
      const last = this.leaping;
      this.leaping += dt;
      const t = this.leaping / leapLong;
      const { across, x, z } = this.from;
      root.visible = true;
      root.rotation.set(0, (across * Math.PI) / 2, 0);
      root.position.set(
        x + across * (t - 0.5) * 9,
        -3.6 + Math.sin(Math.PI * Math.min(1, t)) * 8.2,
        z,
      );
      figure.root.rotation.set(
        -1.05 + t * 2.1,
        0,
        across * Math.sin(Math.PI * t) * 0.9,
      );
      for (const mark of [0.16, 0.84])
        if (last / leapLong < mark && t >= mark)
          this.splash(root.position.x, root.position.z, 1);
      if (t >= 1) this.leaping = -1;
      return;
    }
    root.visible = water;
    if (!water) return;
    // Going round the ice, slowly, its back out of the water at the top of each long breath.
    const a = this.time * 0.075 + 2.6;
    const rise = Math.sin(this.time * 0.42);
    root.position.set(
      Math.sin(a) * far,
      -1.75 + Math.max(0, rise) * 0.85,
      -Math.abs(Math.cos(a)) * far * 0.8 - 4,
    );
    root.rotation.set(0, a + Math.PI / 2, 0);
    figure.root.rotation.set(-Math.cos(this.time * 0.42) * 0.1, 0, 0);
  }
}
