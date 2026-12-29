import { Euler, Quaternion, Vector3 } from "three";

// Where every card lies once the deck is out on its table, and how each gets there from the box: straight up out of it, over in an arc,
// turning head over heels once, and down flat. The table's long side is x, the room is +z, and everything is in metres.
export interface Place {
  readonly at: Vector3;
  readonly turn: Quaternion;
}

const turned = (x: number, y: number, z = 0): Quaternion =>
  new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));

// The runner's upper side, as it came to rest on the table.
export const cloth = 0.8068;
export const boxPlace: Place = {
  at: new Vector3(-0.285, cloth, -0.08),
  turn: turned(0, 0.42),
};
export const pilePlace: Place = {
  at: new Vector3(0.3, cloth, -0.062),
  // Its name to be read from the room.
  turn: turned(0, Math.PI - 0.16),
};
export const standPlace: Place = {
  at: new Vector3(0.035, cloth, -0.125),
  turn: turned(0, -0.04),
};

// The cards fanned out, and which of the family's cards each is; the one left over is propped up in the stand.
export const fanned = [0, 2, 3, 4, 5, 6, 7, 8] as const;
export const propped = 1;
// What stays on the table when the rest is taken along: one of each kind, a game left going.
export const left: ReadonlySet<number> = new Set([1, 3, 5]);

const fan = { across: 0.035, each: 0.192, out: 0.425, reach: 0.4 } as const;
// Each lies with one edge on the card before it, so it leans by a little.
const lean = 0.042;

export function fanPlace(k: number, lift = 0): Place {
  const round = (k - (fanned.length - 1) / 2) * fan.each;
  return {
    at: new Vector3(
      fan.across + Math.sin(round) * fan.reach,
      cloth + 0.0034 + lift * 0.034,
      fan.out - Math.cos(round) * fan.reach,
    ),
    turn: turned(0, -round)
      .multiply(turned(-Math.PI / 2 + lift * 0.42, 0))
      .multiply(turned(0, lean)),
  };
}

// The card in the stand leans back in its groove.
export const proppedPlace: Place = {
  at: standPlace.at
    .clone()
    .add(new Vector3(0, 0.0105 + 0.085 * Math.cos(0.24), -0.026)),
  turn: standPlace.turn.clone().multiply(turned(-0.24, 0)),
};

const boxed: Place = {
  at: boxPlace.at.clone().add(new Vector3(0, 0.092, 0)),
  turn: boxPlace.turn,
};
// The draw pile stands on end in the box, as the cards in it do.
export const pileBoxed: Place = {
  at: boxed.at,
  turn: boxPlace.turn.clone().multiply(turned(Math.PI / 2, 0)),
};
const ease = (t: number): number => t * t * (3 - 2 * t);
const spin = new Quaternion();
const over = new Vector3(1, 0, 0);

// So far (0 to 1) on its way from the box to its place, turning over so many times.
export function flying(
  to: Place,
  far: number,
  out: Place,
  from = boxed,
  turns = 1,
): void {
  const up = ease(Math.min(1, far / 0.3));
  const across = ease(Math.max(0, (far - 0.22) / 0.78));
  out.at.copy(from.at).lerp(to.at, across);
  out.at.y += 0.17 * up * (1 - across) + 0.2 * Math.sin(Math.PI * across);
  out.turn
    .copy(from.turn)
    .slerp(to.turn, across)
    .multiply(spin.setFromAxisAngle(over, -Math.PI * 2 * turns * across));
}
