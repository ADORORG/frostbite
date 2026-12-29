import { Quaternion, Vector3 } from "three";

// How a back, a neck and a head are carried. The people who were recorded each held theirs in a way of their own (one put her neck out and
// to the side as she waved, one folded in half and hung his head as he laughed), and on somebody else's shoulders that looks like a neck
// that has given way. So, whatever they do: a back bends only so far; the neck stands on it as necks do, in line with it, coming part of
// the way back upright as the back leans, with only a little of the recorded bend; and the head sits level on it, with a little of the
// recorded tilt. Which way they are turned is left as it was.
interface Lean {
  // Forward, and to their left, in radians.
  readonly ahead: number;
  readonly aside: number;
}

// How far a recorded back leans.
const bends = 0.8;
// How much of the way back upright a neck comes from a leaning back, and how far it can bend to do it.
const rights = { most: 0.42, much: 0.55 } as const;
// How much of the recorded bend a neck keeps, how far a head bends on its neck, and how far round either turns.
const keeps = { neck: 0.1, on: 0.42, round: 1 } as const;
// How far a head tilts: of what was recorded, and in all (a pose nods and tilts it too, and it looks up and down).
export const recorded: Lean = { ahead: 0.24, aside: 0.12 };
export const inAll: Lean = { ahead: 0.5, aside: 0.26 };

const up = new Vector3(0, 1, 0);
const way = new Vector3();
const swing = new Quaternion();

// As it is while it is small, and never past `most`, however great it gets.
export const within = (value: number, most: number): number => {
  const free = most / 2;
  const over = Math.abs(value) - free;
  return over <= 0
    ? value
    : Math.sign(value) * (free + free * Math.tanh(over / free));
};

// How far a turn leans from upright.
function leanOf(turn: Quaternion): Lean {
  way.copy(up).applyQuaternion(turn);
  const flat = Math.hypot(way.x, way.z);
  if (flat < 1e-6) return { ahead: 0, aside: 0 };
  const angle = Math.atan2(flat, way.y) / flat;
  return { ahead: way.z * angle, aside: way.x * angle };
}

const less = ({ ahead, aside }: Lean, by: number): Lean => ({
  ahead: ahead * by,
  aside: aside * by,
});
function held(lean: Lean, most: number): Lean {
  const far = Math.hypot(lean.ahead, lean.aside);
  return far < 1e-6 ? lean : less(lean, within(far, most) / far);
}

function leaning(turn: Quaternion, { ahead, aside }: Lean): Quaternion {
  const far = Math.hypot(ahead, aside);
  return far < 1e-6
    ? turn.identity()
    : turn.setFromAxisAngle(way.set(ahead / far, 0, -aside / far), far);
}

// Parts a turn into how far it leans, which is changed, and how far round it goes, which is kept (within `round`).
function releant(
  turn: Quaternion,
  change: (lean: Lean, about: number) => Lean,
  round?: number,
): void {
  const was = leanOf(turn);
  turn.premultiply(leaning(swing, was).invert());
  const whole = 2 * Math.atan2(turn.y, turn.w);
  const about = Math.atan2(Math.sin(whole), Math.cos(whole));
  const kept = round === undefined ? about : within(about, round);
  turn.setFromAxisAngle(up, kept);
  turn.premultiply(leaning(swing, change(was, about)));
}

// How much of its lean a recorded back keeps.
export function straightens(back: Quaternion): number {
  const { ahead, aside } = leanOf(back);
  const far = Math.hypot(ahead, aside);
  return far < 1e-6 ? 1 : within(far, bends) / far;
}
export const carryBack = (part: Quaternion, much: number): void => {
  if (much < 1) releant(part, (lean) => less(lean, much));
};

// The neck's own turn, on a back that is turned so.
export function carryNeck(neck: Quaternion, back: Quaternion): void {
  const natural = held(
    less(leanOf(swing.copy(back).invert()), rights.much),
    rights.most,
  );
  releant(
    neck,
    ({ ahead, aside }) => {
      const own = held(
        { ahead: ahead - natural.ahead, aside: aside - natural.aside },
        keeps.neck,
      );
      return {
        ahead: natural.ahead + own.ahead,
        aside: natural.aside + own.aside,
      };
    },
    keeps.round,
  );
}

// The head's turn in the room, the way it faces, leaning no further than `most`; it comes back as its own turn on a neck that is turned so.
export function carryHead(
  head: Quaternion,
  neck: Quaternion,
  most: Lean,
): void {
  releant(head, ({ ahead, aside }, about) => {
    const [cos, sin] = [Math.cos(about), Math.sin(about)];
    const front = within(ahead * cos + aside * sin, most.ahead);
    const side = within(aside * cos - ahead * sin, most.aside);
    return { ahead: front * cos - side * sin, aside: side * cos + front * sin };
  });
  head.premultiply(swing.copy(neck).invert());
  releant(head, (lean) => held(lean, keeps.on), keeps.round);
}
