import type { MoveName } from "../moves.ts";
import { both, hand } from "../pose-help.ts";
import type { Pose } from "../rig.ts";

// Everything a crowd knows how to do: recorded movements, and poses held over somebody standing (talking with their hands, sat on a bench
// or on the grass, arms round a friend). `rate` is how many steps a second are kept of each: many for a walk, few for standing.

export interface Take {
  // Whether the arms and head are the pose's rather than the movement's.
  readonly arms?: boolean;
  // How high they sit off the ground (metres), if they sit; the legs are the pose's then.
  readonly high?: number;
  readonly move: MoveName;
  readonly name: string;
  readonly pose?: Pose;
  readonly rate: number;
}

const loose = hand(0.05, 0.1);
export const open: Pose = both({ ...loose, spread: 0.35 });

const recorded = (rate: number, names: readonly MoveName[]): readonly Take[] =>
  names.map((name) => ({ move: name, name, rate }));
const posed = (name: string, pose: Pose, high?: number): Take => ({
  arms: true,
  move: "standLight",
  name,
  pose,
  rate: 12,
  ...(high === undefined ? {} : { high }),
});

export const vocabulary: readonly Take[] = [
  ...recorded(12, ["standSteady", "standEasy", "standLight", "standGlad"]),
  ...recorded(30, ["walkSteady", "walkEasy", "walkLight", "walkGlad"]),
  ...recorded(30, ["runSteady", "runEasy", "runLight", "runGlad"]),
  posed("talkA", {
    ...open,
    "arm.frontR": 0.55,
    elbowR: 1.55,
    "fore.twistR": 1.0,
    "wrist.bendR": -0.3,
    "arm.frontL": 0.1,
    elbowL: 0.35,
    "head.tilt": 0.06,
  }),
  posed("talkB", {
    ...open,
    ...both({
      ...loose,
      "arm.front": 0.45,
      "arm.side": 0.18,
      elbow: 1.35,
      "fore.twist": 0.9,
      "wrist.bend": -0.35,
    }),
    "head.nod": 0.06,
  }),
  posed("look", {
    ...open,
    ...both({ ...loose, "arm.front": -0.35, "arm.side": 0.1, elbow: 0.7 }),
    "head.nod": 0.3,
  }),
  posed("sip", {
    ...open,
    "arm.frontR": 0.45,
    elbowR: 2.0,
    "arm.frontL": 0.2,
    elbowL: 1.3,
    "head.nod": 0.05,
  }),
  posed("hug", {
    ...open,
    ...both({ ...loose, "arm.front": 1.2, "arm.side": 0.35, elbow: 1.0 }),
    "head.tilt": 0.2,
  }),
  // Holding on to a strap; reading something small in the right hand; clapping, palms together and apart (`clap` is over cheering).
  posed("hold", {
    ...open,
    "arm.frontR": 1.1,
    "arm.sideR": 1.9,
    elbowR: 0.6,
    indexR: 1,
    middleR: 1,
    pinkyR: 1,
    ringR: 1,
  }),
  posed("phone", {
    ...open,
    "arm.frontR": 0.45,
    elbowR: 1.75,
    "fore.twistR": 1.0,
    "head.nod": 0.34,
  }),
  {
    ...posed("clap", {
      ...open,
      ...both({
        ...loose,
        "arm.front": 0.55,
        "arm.side": -0.12,
        elbow: 1.65,
      }),
    }),
    move: "groove",
    rate: 20,
  },
  // Riding a board, knees bent and arms out.
  posed(
    "ride",
    {
      ...both({
        ...loose,
        "arm.front": 0.15,
        "arm.side": 1.0,
        elbow: 0.4,
        knee: 0.9,
        "leg.front": 0.7,
        "leg.side": 0.25,
      }),
      "head.nod": -0.1,
    },
    0.62,
  ),
  // On a bench, hands on their thighs; and cross-legged on the grass.
  posed(
    "sit",
    {
      ...both({
        ...hand(0.35),
        "arm.front": 0.5,
        "arm.side": 0.14,
        elbow: 0.8,
        "fore.twist": -0.2,
        knee: 1.5,
        "leg.front": 1.5,
        "leg.side": 0.12,
      }),
    },
    0.45,
  ),
  posed(
    "cross",
    {
      ...both({
        ...hand(0.2),
        "arm.front": 0.35,
        "arm.side": 0.3,
        elbow: 0.7,
        knee: 2.1,
        "leg.front": 1.45,
        "leg.side": 0.85,
      }),
    },
    0.05,
  ),
  ...recorded(20, ["waveSteady", "waveEasy", "waveLight", "waveGlad"]),
  ...recorded(20, ["cheer", "groove", "swing", "stamp", "whirl", "hop"]),
  ...recorded(20, ["danceEasy", "danceGlad", "jacks", "twists", "squats"]),
  ...recorded(16, ["sun", "laugh"]),
];
