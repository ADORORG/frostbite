// How Defu holds herself, and what her face does, in each mood. Each arm is told which way its upper arm, its forearm and its hand point
// (to her own left x, up y, forward z; the right arm is given as if it were the left), and which way the palm faces; each hand, how far its
// fingers curl, how wide they spread, and whether one of them points.
type Way = readonly [number, number, number];
export interface ArmPose {
  readonly upper: Way;
  readonly fore: Way;
  readonly hand: Way;
  readonly palm: Way;
  readonly curl: number;
  readonly spread: number;
  readonly point: number;
}
export const faceNames = [
  "arch",
  "browDown",
  "browUp",
  "ee",
  "grin",
  "oo",
  "open",
  "part",
  "smile",
  "sneer",
  "squint",
  "wide",
] as const;
export type FaceName = (typeof faceNames)[number];
export interface Bearing {
  readonly lean: number;
  readonly twist: number;
  readonly sway: number;
  readonly nod: number;
  readonly look: number;
  readonly tilt: number;
  readonly lift: number;
  readonly fury: number;
  readonly left: ArmPose;
  readonly right: ArmPose;
  readonly face: Readonly<Partial<Record<FaceName, number>>>;
}
export type Mood =
  | "calm"
  | "reading"
  | "shocked"
  | "commanding"
  | "raging"
  | "stamping"
  | "laughing"
  | "fleeing"
  | "scared"
  | "calling"
  | "riding";

const atHip: ArmPose = {
  curl: 0.42,
  fore: [-0.5, -0.8, 0.3],
  hand: [-0.16, -0.62, 0.76],
  palm: [-0.96, 0.1, -0.12],
  point: 0,
  spread: 0.16,
  upper: [0.84, -0.52, -0.16],
};
const atEase: ArmPose = {
  curl: 0.3,
  fore: [0.12, -0.9, 0.42],
  hand: [0.1, -0.86, 0.5],
  palm: [-0.85, 0, -0.35],
  point: 0,
  spread: 0.12,
  upper: [0.3, -0.94, 0.05],
};
const claw: ArmPose = {
  curl: 0.62,
  fore: [0.42, 0.55, 0.72],
  hand: [0.25, 0.72, 0.65],
  palm: [-0.35, -0.5, 0.8],
  point: 0,
  spread: 0.55,
  upper: [0.82, -0.5, 0.28],
};

const calm: Bearing = {
  face: { browUp: 0.12, smile: 0.8 },
  fury: 0,
  lean: -0.02,
  left: atHip,
  lift: 0,
  look: 0,
  nod: 0.02,
  right: atEase,
  sway: 0.14,
  tilt: 0.09,
  twist: 0.12,
};
export const moods: Readonly<Record<Mood, Bearing>> = {
  calm,
  commanding: {
    ...calm,
    face: { arch: 0.35, browDown: 0.5, sneer: 0.16, squint: 0.1 },
    fury: 0.55,
    lean: 0.1,
    right: {
      curl: 1.35,
      fore: [0.1, 0.02, 1],
      hand: [0.05, -0.04, 1],
      palm: [0.1, -1, 0],
      point: 1,
      spread: 0,
      upper: [0.3, -0.06, 0.95],
    },
    tilt: -0.05,
    twist: -0.3,
  },
  fleeing: {
    ...calm,
    face: { browUp: 0.9, open: 0.45, wide: 0.8 },
    fury: 0,
    lean: 0.24,
    left: { ...claw, fore: [0.3, 0.9, 0.3], upper: [0.75, 0.5, 0.35] },
    nod: -0.2,
    right: { ...claw, fore: [0.35, 0.85, 0.4], upper: [0.8, 0.4, 0.4] },
  },
  laughing: {
    ...calm,
    face: { browUp: 0.08, grin: 0.95, open: 0.05 },
    fury: 0.12,
    lean: -0.16,
    nod: -0.24,
    right: {
      curl: 0.25,
      fore: [-0.55, 0.78, 0.4],
      hand: [-0.6, 0.72, 0.1],
      palm: [0.5, 0.2, -0.8],
      point: 0,
      spread: 0.2,
      upper: [0.42, -0.84, 0.34],
    },
  },
  raging: {
    ...calm,
    face: { browDown: 1, ee: 0.45, open: 0.32, sneer: 0.7, wide: 0.3 },
    fury: 1,
    lean: 0.2,
    left: claw,
    nod: -0.04,
    right: claw,
    tilt: 0,
    twist: 0,
  },
  reading: {
    ...calm,
    face: { arch: 0.2, smile: 0.55 },
    fury: 0,
    lean: 0.03,
    left: {
      curl: 0.42,
      fore: [-0.3, 0.02, 0.95],
      hand: [-0.42, 0.22, 0.88],
      palm: [-0.2, 0.92, -0.25],
      point: 0,
      spread: 0.12,
      upper: [0.36, -0.9, 0.24],
    },
    nod: 0.3,
    right: {
      curl: 0.75,
      fore: [-0.28, 0.3, 0.9],
      hand: [-0.4, 0.1, 0.9],
      palm: [-0.3, -0.85, 0.1],
      point: 0.8,
      spread: 0.05,
      upper: [0.38, -0.88, 0.28],
    },
    tilt: 0.12,
    twist: 0,
  },
  // Both hands up by her face, drawn in on herself.
  scared: {
    ...calm,
    face: { browUp: 1, oo: 0.35, open: 0.42, smile: -0.4, wide: 1 },
    fury: 0,
    lean: -0.14,
    left: {
      curl: 0.8,
      fore: [-0.42, 0.86, 0.3],
      hand: [-0.3, 0.92, 0.1],
      palm: [-0.85, -0.1, 0.4],
      point: 0,
      spread: 0.3,
      upper: [0.34, -0.8, 0.52],
    },
    nod: -0.16,
    right: {
      curl: 0.7,
      fore: [-0.5, 0.82, 0.36],
      hand: [-0.4, 0.88, 0.14],
      palm: [-0.8, -0.1, 0.5],
      point: 0,
      spread: 0.34,
      upper: [0.3, -0.78, 0.56],
    },
    sway: 0.02,
    tilt: 0.05,
    twist: 0.1,
  },
  // One arm thrown up, shouting at the sky.
  calling: {
    ...calm,
    face: { browUp: 0.95, open: 0.8, wide: 0.85 },
    fury: 0,
    lean: -0.05,
    left: { ...claw, fore: [-0.3, 0.8, 0.5], upper: [0.5, -0.7, 0.5] },
    nod: -0.42,
    right: {
      curl: 0.12,
      fore: [0.12, 1, 0.1],
      hand: [0.05, 1, 0.05],
      palm: [-0.2, 0.1, 1],
      point: 0,
      spread: 0.5,
      upper: [0.45, 0.86, 0.22],
    },
    sway: 0.04,
    tilt: -0.08,
  },
  // In her chariot: one hand holding on to its rail for dear life, the other shaking its fist at everybody.
  riding: {
    ...calm,
    face: { browDown: 0.75, ee: 0.35, open: 0.5, sneer: 0.35, wide: 0.35 },
    fury: 0.3,
    lean: 0.12,
    left: {
      curl: 1.3,
      fore: [0.12, -0.18, 0.96],
      hand: [0.05, -0.3, 0.95],
      palm: [0, -1, -0.2],
      point: 0,
      spread: 0.1,
      upper: [0.42, -0.72, 0.52],
    },
    nod: 0.12,
    right: {
      curl: 1.5,
      fore: [0.05, 0.96, 0.26],
      hand: [0, 1, 0.08],
      palm: [-0.4, 0, 0.9],
      point: 0,
      spread: 0,
      upper: [0.72, 0.4, 0.5],
    },
    sway: 0.06,
    tilt: -0.05,
    twist: 0.15,
  },
  shocked: {
    ...calm,
    face: { browUp: 1, oo: 0.3, open: 0.4, wide: 1 },
    fury: 0.08,
    lean: -0.08,
    nod: 0.06,
    right: {
      curl: 0.3,
      fore: [-0.7, 0.62, 0.35],
      hand: [-0.75, 0.6, 0.1],
      palm: [-0.1, -0.3, -0.95],
      point: 0,
      spread: 0.35,
      upper: [0.5, -0.82, 0.3],
    },
    tilt: 0,
  },
  stamping: {
    ...calm,
    face: { browDown: 0.8, ee: 0.3, open: 0.25, sneer: 0.4 },
    fury: 0.8,
    lean: 0.12,
    left: {
      ...claw,
      curl: 1.5,
      fore: [0.2, 0.95, 0.2],
      spread: 0,
      upper: [0.85, 0.35, 0.35],
    },
    lift: 0.16,
    nod: 0.1,
    right: {
      ...claw,
      curl: 1.5,
      fore: [0.2, 0.95, 0.2],
      spread: 0,
      upper: [0.85, 0.35, 0.35],
    },
  },
};
