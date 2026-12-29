import { ease } from "../beast/stance.ts";

// How Glitchy holds itself, as a turn for each of its joints (radians: nodding forward, turning to its left, tipping) and what its lids and its
// ribs are doing. Every pose names every joint it moves, and two can be mixed.
type Turn = readonly [number, number, number];
export interface GlitchyPose {
  readonly turns: Readonly<Record<string, Turn>>;
  // 0 wide open, 1 shut.
  readonly lids: number;
  readonly breath: number;
}

const both = (
  name: string,
  x: number,
  y: number,
  z: number,
): Record<string, Turn> => ({
  [`${name}L`]: [x, y, z],
  [`${name}R`]: [x, -y, -z],
});
const wingsAt = (open: number, beat: number): Record<string, Turn> => {
  const shut = 1 - open;
  return {
    ...both("wing", 0.2 * shut, 0.9 * shut, 0.45 * beat - 0.25 * shut),
    ...both("elbow", 0.3 * shut, 0.2 * shut, -1.5 * shut + 0.2 * beat),
    ...both("fan", 0, 0, -1.7 * shut + 0.25 * beat),
  };
};
const tailAt = (lift: number, side: number, wave: number, time: number) =>
  Object.fromEntries(
    Array.from({ length: 6 }, (_, k): [string, Turn] => [
      `tail${String(k + 1)}`,
      [
        lift * (0.5 + 0.12 * k),
        side * (0.4 + 0.16 * k) + wave * Math.sin(time * 5 - k * 0.8),
        0,
      ],
    ]),
  );

// Flying hard: leaning into it, legs trailing, wings beating, arms out ahead.
export const flying = (time: number, reach: number): GlitchyPose => {
  const beat = Math.sin(time * 15);
  return {
    breath: 0.5 * Math.sin(time * 6),
    lids: 0.06,
    turns: {
      ...both("ear", 0, 0.42 + 0.05 * beat, 0.12 - 0.1 * beat),
      ...both("arm", -1.0 * reach + 0.3, -0.2 * reach, 0.5 * (1 - reach)),
      ...both("fore", -0.35 * reach, 0, 0.2),
      ...both("hand", 0, 0, 0),
      ...both("leg", 0.85 + 0.08 * beat, 0, 0.08),
      ...both("shin", 0.35, 0, 0),
      ...both("foot", 0.6, 0, 0),
      ...tailAt(-0.05, 0, 0.14, time),
      ...wingsAt(1, beat),
      chest: [0.12, 0, 0],
      head: [-0.5, 0, 0],
      hips: [0.55 + 0.05 * beat, 0, 0],
      jaw: [0.07, 0, 0],
      neck: [-0.35, 0, 0],
    },
  };
};

// Holding three little ones to its chest, looking round.
export const holding = (time: number, look: number): GlitchyPose => {
  const beat = Math.sin(time * 13);
  return {
    breath: Math.sin(time * 7),
    lids: 0.02,
    turns: {
      ...both("ear", 0, 0.1, 0.16 + 0.05 * Math.sin(time * 2.3)),
      ...both("arm", -0.75, -0.55, -0.25),
      ...both("fore", -0.7, -0.75, 0),
      ...both("hand", -0.3, -0.35, 0),
      ...both("leg", -0.35, 0, 0.12),
      ...both("shin", 0.8, 0, 0),
      ...both("foot", 0.3, 0, 0),
      ...tailAt(-0.12, 0.05, 0.12, time),
      ...wingsAt(1, beat),
      chest: [0.06, 0, 0],
      head: [-0.08, look, 0.06 * Math.sin(time * 1.7)],
      hips: [0.12 + 0.05 * beat, 0, 0],
      jaw: [0.06, 0, 0],
      neck: [-0.05, 0.25 * look, 0],
    },
  };
};

// Curled round them, wings and tail and all, eyes screwed shut.
export const shielding = (time: number): GlitchyPose => ({
  breath: 0,
  lids: 1,
  turns: {
    ...both("ear", 0.2, 0.75, -0.35),
    ...both("arm", -0.95, -0.7, -0.3),
    ...both("fore", -0.8, -0.85, 0),
    ...both("hand", -0.4, -0.4, 0),
    ...both("leg", -1.25, 0, 0.1),
    ...both("shin", 1.5, 0, 0),
    ...both("foot", 0.2, 0, 0),
    ...tailAt(0.62, 0, 0.02, time),
    ...both("wing", 0.35, -0.95, 0.2),
    ...both("elbow", 0.1, -0.9, -0.2),
    ...both("fan", 0, -0.5, -0.4),
    chest: [0.45, 0, 0],
    head: [0.5, 0, 0],
    hips: [0.35, 0, 0],
    jaw: [0, 0, 0],
    neck: [0.45, 0, 0],
  },
});

// Out cold: everything hangs, its mouth a little open; it breathes, barely, once `alive`.
export const limp = (time: number, alive: number): GlitchyPose => {
  const drift = (k: number, by: number): number =>
    by * Math.sin(time * 0.7 + k * 1.9);
  return {
    breath: alive * Math.sin(time * 1.9),
    lids: 1,
    turns: {
      armL: [-0.35 + drift(1, 0.07), -0.2, 0.45],
      armR: [0.15 + drift(2, 0.07), 0.1, -0.7],
      chest: [-0.18, 0.05, 0.05],
      earL: [0, 0.15, -0.34 + drift(7, 0.06)],
      earR: [0, -0.1, 0.24 + drift(8, 0.06)],
      elbowL: [0.2, 0.1, -0.7],
      elbowR: [0.1, -0.2, 0.45],
      fanL: [0, 0, -0.9],
      fanR: [0, 0, 0.55],
      footL: [0.5, 0, 0],
      footR: [0.35, 0, 0],
      foreL: [-0.5, -0.2, 0.1],
      foreR: [-0.35, 0.3, 0],
      handL: [0.3, 0, 0.2],
      handR: [0.4, 0, -0.1],
      head: [-0.32 + drift(3, 0.05), 0.25, 0.3 + drift(4, 0.05)],
      hips: [0, 0, 0],
      jaw: [0.13, 0, 0],
      legL: [-0.35 + drift(5, 0.06), 0, 0.15],
      legR: [0.2 + drift(6, 0.06), 0, -0.2],
      neck: [-0.22, 0.12, 0.12],
      shinL: [0.6, 0, 0],
      shinR: [0.45, 0, 0],
      wingL: [0.1, 0.5, -0.1],
      wingR: [0.1, -0.35, 0.05],
      ...tailAt(0.12, 0.12, 0.03, time * 0.3),
    },
  };
};

// Asleep on its side: knees up, chin down, arms folded in, breathing slow and deep.
export const sleeping = (time: number): GlitchyPose => ({
  breath: Math.sin(time * 1.5),
  lids: 1,
  turns: {
    ...both("ear", 0, 0.2, -0.24 + 0.03 * Math.sin(time * 1.5)),
    ...both("arm", -0.85, -0.45, -0.1),
    ...both("fore", -0.9, -0.55, 0),
    ...both("hand", -0.2, -0.2, 0),
    ...both("foot", 0.35, 0, 0),
    ...both("elbow", 0.2, 0.1, -1.1),
    ...both("fan", 0, 0, -1.2),
    ...tailAt(0.3, 0.2, 0.02, time * 0.3),
    chest: [0.16, 0, 0],
    head: [0.16, -0.12, -0.2],
    hips: [0.1, 0, 0],
    jaw: [0.05 + 0.03 * Math.sin(time * 1.5), 0, 0],
    legL: [-0.95, 0, 0.12],
    legR: [-0.6, 0, -0.12],
    neck: [0.12, 0, -0.12],
    shinL: [1.15, 0, 0],
    shinR: [0.85, 0, 0],
    wingL: [0.2, 0.6, -0.2],
    wingR: [0.2, -0.6, 0.2],
  },
});

// Partway (0 to 1) from one to another.
export function mixed(
  a: GlitchyPose,
  b: GlitchyPose,
  share: number,
): GlitchyPose {
  const t = ease(share);
  if (t <= 0) return a;
  if (t >= 1) return b;
  const mix = (x: number, y: number): number => x + (y - x) * t;
  const none: Turn = [0, 0, 0];
  const names = new Set([...Object.keys(a.turns), ...Object.keys(b.turns)]);
  return {
    breath: mix(a.breath, b.breath),
    lids: mix(a.lids, b.lids),
    turns: Object.fromEntries(
      [...names].map((name): [string, Turn] => {
        const [x, y] = [a.turns[name] ?? none, b.turns[name] ?? none];
        return [name, [mix(x[0], y[0]), mix(x[1], y[1]), mix(x[2], y[2])]];
      }),
    ),
  };
}
