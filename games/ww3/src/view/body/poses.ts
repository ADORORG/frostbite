import { joints } from "./joints.ts";

// Every pose a wrestler strikes, one a line: its name, how far the hips drop (metres), how closed each hand is (left, right: 0 open, 1 a
// fist), the face it wears, then the joints it turns from their rest, in degrees about x, y and z. A joint ending in X is both sides
// (the right mirrors the left); ".L" or ".R" is one side. For the arms, negative x swings forward and up and positive z lifts out to
// the side; for the legs, negative x lifts the thigh forward and positive x bends the knee; spine joints lean forward with positive x.
const table = `
stand       0    .3 .3  calm   | shoulderX -4 0 -34, elbowX -14 0 0, hipX -2 0 2
stance      .08  .9 .9  fierce | spine1 14 0 0, spine2 4 0 0, neck -14 0 0, shoulderX -46 0 -6, elbowX -96 0 0, forearmX 0 30 0, hipX -30 0 6, kneeX 44 0 0, ankleX -14 0 0
grapple     .1   .3 .3  fierce | spine1 22 0 0, spine2 6 0 0, neck -18 0 0, shoulderX -52 0 -8, elbowX -64 0 0, forearmX 0 60 0, hipX -34 0 8, kneeX 48 0 0, ankleX -14 0 0
punchWind   .08  1 1    fierce | spine1 12 -28 0, neck -12 22 0, shoulder.R -34 0 -8, elbow.R -128 0 0, shoulder.L -64 0 -18, elbow.L -112 0 0, hipX -26 0 6, kneeX 40 0 0
punchHit    .06  1 1    yell   | spine1 16 26 0, neck -14 -20 0, shoulder.R -92 0 -6, elbow.R -6 0 0, shoulder.L -56 0 -22, elbow.L -118 0 0, hip.L -34 0 6, knee.L 44 0 0, hip.R -6 0 6, knee.R 10 0 0
chopWind    .06  .2 .9  fierce | spine1 6 -34 0, shoulder.R -40 0 70, elbow.R -60 0 0, shoulder.L -60 0 -20, elbow.L -100 0 0, hipX -22 0 6, kneeX 30 0 0
chopHit     .07  .9 .1  yell   | spine1 18 30 0, shoulder.R -86 0 -24, elbow.R -12 0 0, shoulder.L -50 0 -10, elbow.L -90 0 0, hipX -24 0 6, kneeX 34 0 0
kickWind    .04  1 1    fierce | spine1 -6 0 0, hip.R -40 0 0, knee.R 110 0 0, ankle.R -20 0 0, shoulderX -50 0 -10, elbowX -100 0 0, hip.L -10 0 4, knee.L 20 0 0
kickHit     .02  1 1    yell   | spine1 -22 0 0, neck 10 0 0, hip.R -104 0 0, knee.R 4 0 0, ankle.R -30 0 0, shoulder.L -30 0 40, shoulder.R -40 0 50, elbowX -40 0 0, hip.L 0 0 4, knee.L 12 0 0
kneeHit     .02  .8 .8  yell   | spine1 -8 0 0, hip.R -88 0 0, knee.R 128 0 0, shoulderX -78 0 -12, elbowX -72 0 0, hip.L -4 0 4, knee.L 18 0 0
headWind    .05  1 1    fierce | spine1 -16 0 0, neck -32 0 0, shoulderX -60 0 -10, elbowX -80 0 0, hipX -20 0 6, kneeX 28 0 0
headHit     .06  1 1    yell   | spine1 32 0 0, neck 36 0 0, shoulderX -74 0 -14, elbowX -70 0 0, hipX -30 0 6, kneeX 36 0 0
stompHit    .02  1 1    yell   | spine1 18 0 0, neck 16 0 0, hip.R -20 0 0, knee.R 20 0 0, shoulderX -40 0 -10, elbowX -90 0 0, hip.L -24 0 4, knee.L 36 0 0
lariat      .04  1 .2   yell   | spine1 4 24 0, shoulder.R -24 0 92, elbow.R -4 0 0, shoulder.L -40 0 -10, elbow.L -100 0 0, hip.L -36 0 4, knee.L 30 0 0, hip.R 10 0 4, knee.R 20 0 0
spear       .3   .3 .3  yell   | spine1 62 0 0, spine2 10 0 0, neck -40 0 0, shoulderX -96 0 -20, elbowX -30 0 0, hip.L -40 0 4, knee.L 60 0 0, hip.R 20 0 4, knee.R 30 0 0
shoulder    .12  1 1    yell   | spine1 40 -30 0, neck -20 20 0, shoulder.R -10 0 -40, elbow.R -60 0 0, shoulder.L -40 0 -20, elbow.L -100 0 0, hipX -30 0 6, kneeX 40 0 0
tie         .12  .5 .5  fierce | spine1 26 0 0, neck 8 0 0, shoulderX -82 0 -24, elbowX -64 0 0, hipX -30 0 8, kneeX 40 0 0, ankleX -12 0 0
lift        .2   .7 .7  strain | spine1 34 0 0, neck -16 0 0, shoulderX -74 0 -30, elbowX -96 0 0, hipX -52 0 10, kneeX 66 0 0, ankleX -18 0 0
liftHigh    0    .7 .7  strain | spine1 -10 0 0, neck -26 0 0, shoulderX -156 0 -8, elbowX -28 0 0, hipX -8 0 8, kneeX 10 0 0
shoulders   .06  .7 .7  strain | spine1 8 0 0, neck -10 0 0, shoulderX -116 0 -20, elbowX -96 0 0, hipX -20 0 8, kneeX 24 0 0
arch        .34  .6 .6  strain | spine1 -46 0 0, spine2 -28 0 0, chest -18 0 0, neck -40 0 0, shoulderX -168 0 -10, elbowX -50 0 0, hipX 18 0 10, kneeX 46 0 0
slamDown    .36  .4 .4  yell   | spine1 58 0 0, neck -10 0 0, shoulderX -66 0 -20, elbowX -20 0 0, hipX -84 0 12, kneeX 76 0 0, ankleX -20 0 0
sitOut      .62  .4 .4  yell   | spine1 14 0 0, shoulderX -76 0 -28, elbowX -40 0 0, hipX -92 0 18, kneeX 20 0 0
headlock    .1   .8 .3  fierce | spine1 20 30 0, shoulder.R -70 0 -64, elbow.R -132 0 0, shoulder.L -50 0 -20, elbow.L -80 0 0, hipX -30 0 6, kneeX 36 0 0
fallBack    .6   .3 .3  yell   | spine1 -20 0 0, neck -10 0 0, shoulderX -70 0 -10, elbowX -40 0 0, hipX -70 0 12, kneeX 50 0 0
flail       0    .1 .1  hurt   | spine1 -26 0 0, neck -24 0 0, shoulderX -118 0 64, elbowX -38 0 0, hip.L -46 0 14, knee.L 62 0 0, hip.R -14 0 14, knee.R 30 0 0
lying       0    .2 .2  hurt   | spine1 -4 0 0, neck -10 0 0, shoulderX -8 0 42, elbowX -26 0 0, hipX -8 0 10, kneeX 18 0 0, ankleX 20 0 0
ride        .1   .2 .2  proud  | spine1 8 24 0, neck -6 -24 0, shoulderX -10 0 62, elbowX -22 0 0, hipX -26 0 14, kneeX 42 0 0, ankleX -14 0 0
meditate    .66  0 0    calm   | spine1 -6 0 0, neck 8 0 0, shoulderX -14 0 -20, elbowX -64 0 0, forearmX 0 -40 0, hipX -84 0 46, kneeX 150 0 0, ankleX 30 0 0
kneel       .42  .3 .3  hurt   | spine1 30 0 0, neck -10 0 0, shoulderX -36 0 -12, elbowX -40 0 0, hip.L -92 0 6, knee.L 92 0 0, hip.R 8 0 4, knee.R 112 0 0, ankle.R 30 0 0
crouchUp    .2   .3 .3  hurt   | spine1 44 0 0, neck -20 0 0, shoulderX -40 0 -20, elbowX -30 0 0, hipX -60 0 8, kneeX 80 0 0, ankleX -20 0 0
stagger     .05  .2 .2  hurt   | spine1 -24 0 0, neck -22 0 0, shoulderX 12 0 64, elbowX -30 0 0, hip.L -24 0 6, knee.L 30 0 0, hip.R 18 0 6, knee.R 8 0 0
cover       .58  .4 .4  fierce | spine1 64 0 0, neck -28 0 0, shoulderX -96 0 -16, elbowX -22 0 0, hipX -84 0 14, kneeX 104 0 0, ankleX 30 0 0
kickout     0    .9 .9  strain | spine1 -10 0 0, neck -30 0 0, shoulder.L -150 0 40, elbow.L -20 0 0, shoulder.R -8 0 42, elbow.R -26 0 0, hipX -30 0 10, kneeX 50 0 0
crab        .1   1 1    strain | spine1 -26 0 0, neck -20 0 0, shoulderX -40 0 -36, elbowX -80 0 0, hipX -40 0 12, kneeX 60 0 0, ankleX -16 0 0
armbar      .78  1 1    strain | spine1 -60 0 0, neck -10 0 0, shoulderX -90 0 -10, elbowX -60 0 0, hipX -90 0 14, kneeX 10 0 0
sleeper     .06  .8 .8  strain | spine1 10 0 0, shoulder.R -96 0 -62, elbow.R -136 0 0, shoulder.L -70 0 -34, elbow.L -124 0 0, hipX -24 0 10, kneeX 30 0 0
bearhug     .06  .9 .9  strain | spine1 -18 0 0, neck -16 0 0, shoulderX -82 0 -48, elbowX -96 0 0, hipX -18 0 10, kneeX 26 0 0
struggle    .1   .3 .3  hurt   | spine1 22 0 0, neck -30 0 0, shoulder.L -100 0 30, elbow.L -10 0 0, shoulder.R -30 0 40, elbow.R -50 0 0, hipX -30 0 10, kneeX 40 0 0
climbA      0    .8 .8  focus  | shoulder.L -150 0 -12, elbow.L -28 0 0, shoulder.R -118 0 -16, elbow.R -72 0 0, hip.L -48 0 0, knee.L 80 0 0, hip.R -8 0 0, knee.R 16 0 0
climbB      0    .8 .8  focus  | shoulder.L -118 0 -16, elbow.L -72 0 0, shoulder.R -150 0 -12, elbow.R -28 0 0, hip.L -8 0 0, knee.L 16 0 0, hip.R -48 0 0, knee.R 80 0 0
perch       .3   .5 .5  fierce | spine1 36 0 0, neck -30 0 0, shoulderX -40 0 30, elbowX -50 0 0, hipX -96 0 10, kneeX 116 0 0, ankleX -20 0 0
spread      0    .1 .1  yell   | spine1 -18 0 0, neck -20 0 0, shoulderX -40 0 100, elbowX -8 0 0, hipX 8 0 16, kneeX 14 0 0
tuck        0    1 1    yell   | spine1 56 0 0, neck 20 0 0, shoulderX -80 0 -10, elbowX -110 0 0, hipX -116 0 8, kneeX 134 0 0
elbowDrop   0    1 1    yell   | spine1 10 0 0, shoulder.R -80 0 -20, elbow.R -150 0 0, shoulder.L -20 0 60, elbow.L -20 0 0, hipX -30 0 14, kneeX 40 0 0
legDrop     0    .3 .3  yell   | spine1 -30 0 0, shoulderX -30 0 70, elbowX -10 0 0, hip.R -92 0 4, knee.R 4 0 0, hip.L -30 0 8, knee.L 70 0 0
dropkick    0    1 1    yell   | spine1 -36 0 0, neck 20 0 0, shoulderX 20 0 50, elbowX -40 0 0, hipX -96 0 4, kneeX 6 0 0, ankleX -30 0 0
flex        .03  1 1    proud  | spine1 -10 0 0, chest -8 0 0, neck -16 0 0, shoulderX -14 0 88, elbowX -132 0 0, forearmX 0 -40 0, hipX -10 0 10, kneeX 12 0 0
point       0    1 .1   proud  | spine1 -6 0 0, neck -14 0 0, shoulder.R -96 0 30, elbow.R -4 0 0, shoulder.L -30 0 -30, elbow.L -110 0 0, hipX -6 0 8
shout       .06  1 1    yell   | spine1 18 0 0, neck -26 0 0, shoulderX -34 0 30, elbowX -90 0 0, forearmX 0 40 0, hipX -30 0 14, kneeX 40 0 0
cheer       0    1 1    proud  | spine1 -14 0 0, neck -24 0 0, shoulderX -22 0 138, elbowX -12 0 0, hipX -4 0 6
seated      .46  .3 .3  calm   | spine1 6 0 0, neck -4 0 0, shoulderX -26 0 -14, elbowX -58 0 0, hipX -88 0 6, kneeX 90 0 0, ankleX -4 0 0
holdOn      0    .3 .9  calm   | spine1 -2 0 0, shoulder.R -158 0 -12, elbow.R -22 0 0, shoulder.L -4 0 -34, elbow.L -16 0 0, hipX -2 0 3
phone       0    .3 .8  focus  | spine1 4 0 0, neck 18 0 0, shoulder.R -46 0 -30, elbow.R -128 0 0, forearm.R 0 -50 0, shoulder.L -8 0 -30, elbow.L -20 0 0, hipX -2 0 2
belt        0    1 1    proud  | spine1 -12 0 0, neck -22 0 0, shoulder.R -20 0 150, elbow.R -20 0 0, shoulder.L -60 0 -10, elbow.L -100 0 0, hipX -4 0 8
laces       .4   .8 .8  focus  | spine1 48 0 0, neck 10 0 0, shoulderX -72 0 -22, elbowX -30 0 0, hip.L -98 0 4, knee.L 96 0 0, hip.R 4 0 4, knee.R 108 0 0, ankle.R 30 0 0
strumUp     .04  .6 .3  proud  | spine1 -10 10 0, neck 10 -14 0, shoulder.L -44 0 40, elbow.L -96 0 0, shoulder.R -26 0 -8, elbow.R -92 0 0, forearm.R 0 40 0, hip.L -16 0 10, knee.L 26 0 0, hip.R 2 0 10
strumDown   .08  .6 .3  yell   | spine1 -16 10 0, neck 22 -14 0, shoulder.L -44 0 40, elbow.L -96 0 0, shoulder.R -8 0 -4, elbow.R -58 0 0, forearm.R 0 20 0, hip.L -24 0 10, knee.L 40 0 0, hip.R -4 0 10, knee.R 12 0 0
neckLeft    0    .3 .3  calm   | neck 4 0 26, head 0 0 14, shoulderX -4 0 -34, elbowX -14 0 0, hipX -2 0 3
neckRight   0    .3 .3  calm   | neck 4 0 -26, head 0 0 -14, shoulderX -4 0 -34, elbowX -14 0 0, hipX -2 0 3
knuckles    .02  1 .4   fierce | spine1 4 0 0, neck 10 0 0, shoulderX -46 0 -36, elbowX -104 0 0, forearmX 0 50 0, hipX -6 0 5, kneeX 8 0 0
watch       0    .3 .9  focus  | spine1 4 0 0, neck 24 22 0, shoulder.L -56 0 -30, elbow.L -100 0 0, forearm.L 0 60 0, shoulder.R -30 0 -26, elbow.R -84 0 0, hipX -2 0 3
raise       0    .2 1   focus  | spine1 -8 0 0, neck -20 0 0, shoulder.R -172 0 14, elbow.R -8 0 0, shoulder.L -8 0 -26, elbow.L -26 0 0, hip.L -14 0 4, knee.L 12 0 0, hip.R 6 0 4
danceUp     0    .2 .2  proud  | spine1 -8 0 0, neck -16 0 0, shoulderX -20 0 150, elbowX -20 0 0, hipX -4 0 4
danceRoof   .05  .1 .1  proud  | spine1 -4 0 0, shoulderX -20 0 118, elbowX -90 0 0, hipX -10 0 6, kneeX 16 0 0
danceDabL   .04  1 .2   focus  | spine1 10 -10 0, neck 40 30 0, shoulder.L -80 0 -20, elbow.L -140 0 0, shoulder.R -10 0 100, elbow.R -4 0 0, hipX -6 0 6
danceDabR   .04  .2 1   focus  | spine1 10 10 0, neck 40 -30 0, shoulder.R -80 0 -20, elbow.R -140 0 0, shoulder.L -10 0 100, elbow.L -4 0 0, hipX -6 0 6
danceFlossA .03  1 1    proud  | spine1 0 22 8, shoulderX 34 0 -12, elbowX -6 0 0, hip.L -6 0 16, hip.R -6 0 -4, kneeX 10 0 0
danceFlossB .03  1 1    proud  | spine1 0 -22 -8, shoulderX -34 0 -12, elbowX -6 0 0, hip.L -6 0 -4, hip.R -6 0 16, kneeX 10 0 0
danceRobotA .02  .1 .1  focus  | spine1 0 15 0, neck 0 -15 0, shoulderX -90 0 0, elbowX -90 0 0, hipX -4 0 4
danceRobotB .02  .1 .1  focus  | spine1 0 -15 0, neck 0 15 0, shoulder.L -90 0 0, elbow.L -90 0 0, shoulder.R -10 0 80, elbow.R -90 0 0, hipX -4 0 4
danceWaveA  0    .1 .1  proud  | spine1 0 0 6, shoulderX 0 0 96, elbowX -32 0 0, wristX 20 0 0
danceWaveB  0    .1 .1  proud  | spine1 0 0 -6, shoulderX 0 0 80, elbowX 0 0 0, wristX -20 0 0
danceSquat  .3   1 1    fierce | spine1 20 0 0, shoulderX -80 0 0, elbowX -20 0 0, hipX -70 0 20, kneeX 92 0 0, ankleX -20 0 0
danceKickL  .02  1 1    yell   | spine1 -10 0 0, hip.L -80 0 0, knee.L 10 0 0, shoulderX -30 0 70, elbowX -20 0 0, hip.R 0 0 4, knee.R 10 0 0
danceKickR  .02  1 1    yell   | spine1 -10 0 0, hip.R -80 0 0, knee.R 10 0 0, shoulderX -30 0 70, elbowX -20 0 0, hip.L 0 0 4, knee.L 10 0 0
discoUp     0    .2 1   proud  | spine1 -6 0 -8, shoulder.R -150 0 30, elbow.R -4 0 0, shoulder.L -20 0 -20, elbow.L -90 0 0, hip.R -20 0 10, knee.R 30 0 0
discoDown   .06  .2 1   proud  | spine1 6 0 8, shoulder.R -40 0 -30, elbow.R -4 0 0, shoulder.L -20 0 40, elbow.L -90 0 0, hip.L -20 0 10, knee.L 30 0 0
danceRunA   .03  1 1    focus  | spine1 6 0 0, hip.L -70 0 0, knee.L 90 0 0, hip.R 10 0 0, knee.R 10 0 0, shoulderX -60 0 -10, elbowX -100 0 0
danceRunB   .03  1 1    focus  | spine1 6 0 0, hip.R -70 0 0, knee.R 90 0 0, hip.L 10 0 0, knee.L 10 0 0, shoulderX -20 0 -10, elbowX -100 0 0
danceClap   .04  0 0    proud  | spine1 6 0 0, shoulderX -70 0 -40, elbowX -40 0 0, hipX -10 0 6, kneeX 20 0 0
danceBang   .06  1 1    yell   | spine1 30 0 0, neck 40 0 0, shoulderX -30 0 40, elbowX -100 0 0, hipX -20 0 8, kneeX 30 0 0
danceLean   0    .3 .3  calm   | spine1 -20 0 12, neck -10 0 -10, shoulderX -10 0 20, elbowX -30 0 0, hip.L -10 0 14, knee.L 20 0 0
danceBow    .02  .3 .3  calm   | spine1 50 0 0, neck 20 0 0, shoulder.R -60 0 -40, elbow.R -90 0 0, shoulder.L 20 0 20, elbow.L -30 0 0
danceSplit  .5   .1 .1  yell   | spine1 -10 0 0, shoulderX -10 0 110, elbowX -10 0 0, hip.L -90 0 30, knee.L 0 0 0, hip.R 40 0 30, knee.R 0 0 0
danceSpin   0    .2 .2  proud  | shoulder.L -160 0 10, elbow.L -10 0 0, shoulder.R -20 0 60, elbow.R -60 0 0, hip.L -40 0 4, knee.L 70 0 0
`;

export type Face =
  "calm" | "fierce" | "yell" | "hurt" | "strain" | "focus" | "proud";

export interface Pose {
  // Turns from rest, three a joint, in radians, and whether the pose holds each joint at all.
  readonly turns: Float32Array;
  readonly held: Uint8Array;
  readonly drop: number;
  readonly hands: readonly [number, number];
  readonly face: Face;
}

const deg = Math.PI / 180;
const indexOf = new Map(joints.map((spec, index) => [spec.name, index]));
const faces: readonly Face[] = [
  "calm",
  "fierce",
  "yell",
  "hurt",
  "strain",
  "focus",
  "proud",
];

function faceOf(word: string): Face {
  const found = faces.find((face) => face === word);
  if (found === undefined) throw new RangeError(`No face is called ${word}.`);
  return found;
}

function parse(line: string): readonly [string, Pose] {
  const [head = "", body = ""] = line.split("|");
  const [name = "", drop = "0", left = "0", right = "0", face = "calm"] = head
    .trim()
    .split(/\s+/);
  const turns = new Float32Array(joints.length * 3);
  const held = new Uint8Array(joints.length);
  for (const part of body.split(",")) {
    const [joint = "", x = "0", y = "0", z = "0"] = part.trim().split(/\s+/);
    const both = joint.endsWith("X");
    const base = both ? joint.slice(0, -1) : joint.replace(/\.[LR]$/, "");
    const sides = both
      ? ["L", "R"]
      : joint.endsWith(".L")
        ? ["L"]
        : joint.endsWith(".R")
          ? ["R"]
          : [""];
    for (const side of sides) {
      const index = indexOf.get(`${base}${side}`);
      if (index === undefined)
        throw new RangeError(`No joint is called ${base}${side}.`);
      const mirror = side === "R" ? -1 : 1;
      turns.set(
        [Number(x) * deg, Number(y) * deg * mirror, Number(z) * deg * mirror],
        index * 3,
      );
      held[index] = 1;
    }
  }
  return [
    name,
    {
      drop: Number(drop),
      face: faceOf(face),
      hands: [Number(left), Number(right)],
      held,
      turns,
    },
  ];
}

export const poses: ReadonlyMap<string, Pose> = new Map(
  table
    .split("\n")
    .filter((line) => line.includes("|"))
    .map(parse),
);

export function poseOf(name: string): Pose {
  const found = poses.get(name);
  if (found === undefined) throw new RangeError(`No pose is called ${name}.`);
  return found;
}
