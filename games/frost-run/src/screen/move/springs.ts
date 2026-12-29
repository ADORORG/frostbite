// Nothing on a living body snaps, and nothing that hangs keeps still. These are the springs the heroes move on.
export const settle = (rate: number, dt: number): number =>
  1 - Math.exp(-rate * dt);
export const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));
export const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
// A hump: nothing before `from` and after `to`, one in the middle.
export const hump = (t: number, from: number, to: number): number =>
  t <= from || t >= to ? 0 : Math.sin((Math.PI * (t - from)) / (to - from));
// The turn from one heading to another, the short way round.
export const shortest = (from: number, to: number): number => {
  const turn = (to - from) % (Math.PI * 2);
  return turn > Math.PI
    ? turn - Math.PI * 2
    : turn < -Math.PI
      ? turn + Math.PI * 2
      : turn;
};

export class Spring {
  value = 0;
  speed = 0;

  constructor(
    private readonly stiff: number,
    private readonly damp: number,
  ) {}

  // In small steps, so one slow frame never throws it off.
  step(target: number, dt: number): number {
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    const t = dt / steps;
    for (let k = 0; k < steps; k += 1) {
      this.speed +=
        ((target - this.value) * this.stiff - this.speed * this.damp) * t;
      this.value += this.speed * t;
    }
    return this.value;
  }

  kick(speed: number): void {
    this.speed += speed;
  }

  rest(value = 0): void {
    this.value = value;
    this.speed = 0;
  }
}

// How the body goes, as something hanging on it feels it: metres a second and metres a second squared, in the hero's own sense of side
// (its left), up and ahead.
export interface Pull {
  readonly side: number;
  readonly up: number;
  readonly ahead: number;
  readonly turning: number;
}
// Which way a part points at rest: ears stand up, a beard hangs down, a tail trails behind.
export type Hang = "back" | "down" | "up";
export interface DangleSpec {
  readonly bone: string;
  readonly hang: Hang;
  readonly loose: number;
  readonly stiff: number;
  readonly flutter?: number;
}

// One part that hangs: how far it is swung now, forward or up, and to the side.
export class Dangle {
  private readonly pitch: Spring;
  private readonly sway: Spring;

  constructor(readonly spec: DangleSpec) {
    this.pitch = new Spring(spec.stiff, Math.sqrt(spec.stiff) * 0.75);
    this.sway = new Spring(spec.stiff * 0.9, Math.sqrt(spec.stiff) * 0.7);
  }

  // The turn to give its bone, about its own side and about its other axis (up for a tail, ahead for what stands or hangs).
  step(
    pull: Pull,
    time: number,
    dt: number,
  ): readonly [x: number, y: number, z: number] {
    const { flutter = 0, hang, loose } = this.spec;
    const quick = Math.min(1, Math.hypot(pull.side, pull.ahead) / 5);
    const flap = flutter * quick;
    const most = 1.1;
    const fore = clamp(-pull.ahead * loose, -most, most);
    const side = clamp(
      -pull.side * loose - pull.turning * loose * 0.35,
      -most,
      most,
    );
    const lift = clamp(-pull.up * loose, -most, most);
    const seed = this.spec.bone.length + this.spec.bone.charCodeAt(0);
    const wave = Math.sin(time * 15 + seed) * flap;
    if (hang === "back") {
      const x = this.pitch.step(lift + quick * loose * 1.6 + wave, dt);
      const y = this.sway.step(-side + Math.sin(time * 2.1 + seed) * 0.07, dt);
      return [x, y, 0];
    }
    const sign = hang === "up" ? 1 : -1;
    const x = this.pitch.step(sign * (fore - lift * 0.5) + wave, dt);
    const z = this.sway.step(-sign * side, dt);
    return [x, 0, z];
  }
}
