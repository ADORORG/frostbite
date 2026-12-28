import { type Object3D, Quaternion, Vector3 } from "three";

import type { Figure } from "./figure.ts";

// One leg, bent so that its foot is exactly where it should be: the hip and the knee are worked back from the ankle, the knee going the way
// it was made to bend, and the foot is held flat to the ground whatever the leg above it does.
export class Leg {
  readonly long: number;
  // The ankle at rest, from the middle of the hero.
  readonly home = new Vector3();
  private readonly thigh: Object3D;
  private readonly shin: Object3D;
  private readonly foot: Object3D;
  private readonly upper: Vector3;
  private readonly lower: Vector3;
  private readonly a: number;
  private readonly b: number;
  private readonly forward: number;
  private readonly to = new Vector3();
  private readonly knee = new Vector3();
  private readonly pole = new Vector3();
  private readonly way = new Vector3();
  private readonly turn = new Quaternion();
  private readonly flat = new Quaternion();

  constructor(
    figure: Figure,
    names: readonly [thigh: string, shin: string, foot: string],
  ) {
    const [thigh, shin, foot] = names;
    this.thigh = figure.bone(thigh);
    this.shin = figure.bone(shin);
    this.foot = figure.bone(foot);
    this.upper = figure.homeOf(shin).clone();
    this.lower = figure.homeOf(foot).clone();
    this.a = this.upper.length();
    this.b = this.lower.length();
    this.long = this.a + this.b;
    // The knee goes on bending the way it already does.
    this.forward =
      this.upper.z / this.a >= this.lower.z / Math.max(0.001, this.b) ? 1 : -1;
    this.foot.getWorldPosition(this.home);
  }

  // `target` is the ankle in the world; `level` how the hero stands in it (its turn and no more), and `tip` how far the toes point down.
  reach(target: Vector3, level: Quaternion, tip: number): void {
    const parent = this.thigh.parent;
    if (parent === null) return;
    this.to.copy(target);
    parent.worldToLocal(this.to).sub(this.thigh.position);
    const far = Math.min(this.long * 0.999, Math.max(0.03, this.to.length()));
    this.to.normalize();
    const along = (this.a * this.a - this.b * this.b + far * far) / (2 * far);
    const out = Math.sqrt(Math.max(0, this.a * this.a - along * along));
    this.pole.set(0, 0, this.forward);
    this.pole.addScaledVector(this.to, -this.pole.dot(this.to)).normalize();
    this.knee
      .copy(this.to)
      .multiplyScalar(along)
      .addScaledVector(this.pole, out);
    this.way.copy(this.knee).normalize();
    this.thigh.quaternion.setFromUnitVectors(
      this.pole.copy(this.upper).normalize(),
      this.way,
    );
    this.way.copy(this.to).multiplyScalar(far).sub(this.knee).normalize();
    this.way.applyQuaternion(this.turn.copy(this.thigh.quaternion).invert());
    this.shin.quaternion.setFromUnitVectors(
      this.pole.copy(this.lower).normalize(),
      this.way,
    );
    this.shin.updateWorldMatrix(true, false);
    this.shin.getWorldQuaternion(this.turn).invert();
    this.flat.setFromAxisAngle(this.pole.set(1, 0, 0), tip);
    this.foot.quaternion.copy(this.turn).multiply(level).multiply(this.flat);
  }
}
