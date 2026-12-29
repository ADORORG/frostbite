import packed from "./data/moves.json" with { type: "json" };
import { bytesOf } from "./pack.ts";

// How real people move, recorded: walks, runs, ways of standing, waves, cheers, dances and the things people do when they are left alone,
// cut from the CMU motion capture database and put on these joints (with the 3D people kit; the credit is in `assets/third-party-notices.txt`). Each is unpacked the first time it is used.
export type MoveName = keyof typeof packed.moves;
const moves: Readonly<Record<string, unknown>> = packed.moves;
export const isMove = (name: string): name is MoveName => name in moves;

// The joints that turn every way, and those that only bend or twist, in the order they are written.
export const balls = [
  "pelvis",
  "spine",
  "spine2",
  "chest",
  "neck",
  "head",
  "clavicleL",
  "clavicleR",
  "shoulderL",
  "shoulderR",
  "wristL",
  "wristR",
  "hipL",
  "hipR",
  "ankleL",
  "ankleR",
] as const;
export const hinges = [
  "elbowL",
  "elbowR",
  "foreL",
  "foreR",
  "kneeL",
  "kneeR",
  "toesL",
  "toesR",
] as const;

// Where each thing is in a posture: four numbers for each joint that turns, one for each that bends, how far the hips have stepped (in
// lengths of the leg), how far the lower foot is off the ground, and whether each foot is on it.
export const bendsAt = balls.length * 4;
export const placeAt = bendsAt + hinges.length;
export const liftAt = placeAt + 2;
export const downAt = liftAt + 1;
const size = downAt + 2;
export type Posture = Float32Array;
export const newPosture = (): Posture => new Float32Array(size);

export interface Move {
  readonly fps: number;
  readonly frames: readonly Posture[];
  readonly loop: boolean;
  readonly seconds: number;
  // How far one time through carries them, in lengths of the leg.
  readonly stride: number;
}

const known = new Map<MoveName, Move>();

// One frame as it was written: sixty small whole numbers.
const written = balls.length * 3 + hinges.length + 4;
function unpackFrame(from: Int16Array, frame: number): Posture {
  const to = newPosture();
  let at = frame * written;
  const next = (): number => from[at++] ?? 0;
  for (let ball = 0; ball < balls.length; ball += 1) {
    const [x, y, z] = [next() / 32767, next() / 32767, next() / 32767];
    to.set(
      [x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))],
      ball * 4,
    );
  }
  for (let bend = 0; bend < hinges.length; bend += 1)
    to[bendsAt + bend] = next() / 10_000;
  for (let k = 0; k < 3; k += 1) to[placeAt + k] = next() / 8192;
  const down = next();
  to[downAt] = down & 1;
  to[downAt + 1] = (down >> 1) & 1;
  return to;
}

export function moveOf(name: MoveName): Move {
  const ready = known.get(name);
  if (ready !== undefined) return ready;
  const { data, fps, frames, loop, stride } = packed.moves[name];
  const numbers = new Int16Array(bytesOf(data));
  const move: Move = {
    fps,
    frames: Array.from({ length: frames }, (_, k) => unpackFrame(numbers, k)),
    loop,
    seconds: (loop ? frames : frames - 1) / fps,
    stride,
  };
  known.set(name, move);
  return move;
}

// Which numbers are the hips and legs: the pelvis, everything from the thighs down, and how the feet are.
const pelvisTo = 4;
const thighs = balls.indexOf("hipL") * 4;
const knees = bendsAt + hinges.indexOf("kneeL");

// Brings a posture `upper` of the way to another (turns the short way round, the rest in a straight line), and its hips and legs `lower` of
// the way: people wave and dance with their arms while their legs go on walking.
export function blend(
  into: Posture,
  other: Posture,
  upper: number,
  lower = upper,
): void {
  if (upper <= 0) return;
  for (let at = 0; at < bendsAt; at += 4) {
    const much = at < pelvisTo || at >= thighs ? lower : upper;
    let dot = 0;
    for (let k = at; k < at + 4; k += 1)
      dot += (into[k] ?? 0) * (other[k] ?? 0);
    const way = dot < 0 ? -much : much;
    let length = 0;
    for (let k = at; k < at + 4; k += 1) {
      const value = (into[k] ?? 0) * (1 - much) + (other[k] ?? 0) * way;
      into[k] = value;
      length += value * value;
    }
    const scale = 1 / Math.sqrt(Math.max(length, 1e-9));
    for (let k = at; k < at + 4; k += 1) into[k] = (into[k] ?? 0) * scale;
  }
  for (let k = bendsAt; k < size; k += 1) {
    const much = k >= knees ? lower : upper;
    into[k] = (into[k] ?? 0) * (1 - much) + (other[k] ?? 0) * much;
  }
}

// The posture `seconds` into a movement. One that goes round goes on for ever; one that does not holds its last frame.
export function sample(name: MoveName, seconds: number, out: Posture): Posture {
  const { fps, frames, loop } = moveOf(name);
  const count = frames.length;
  const along = Math.max(0, seconds * fps);
  const at = loop ? along % count : Math.min(along, count - 1);
  const first = Math.floor(at);
  const from = frames[first];
  const to =
    frames[loop ? (first + 1) % count : Math.min(first + 1, count - 1)];
  if (from === undefined || to === undefined) return out;
  out.set(from);
  blend(out, to, at - first);
  return out;
}

// Ways of getting about and standing. `wide` is how far a hanging arm is held out from the side (radians), so a hand swings clear of the
// hips. All four walk as people do, upright and looking ahead; they differ in stride and swing.
export interface Gait {
  readonly run: MoveName;
  readonly stand: MoveName;
  readonly walk: MoveName;
  readonly wide: number;
}
export const gaits = {
  easy: { run: "runEasy", stand: "standEasy", walk: "walkEasy", wide: 0.13 },
  glad: { run: "runGlad", stand: "standGlad", walk: "walkGlad", wide: 0.07 },
  light: {
    run: "runLight",
    stand: "standLight",
    walk: "walkLight",
    wide: 0.05,
  },
  steady: {
    run: "runSteady",
    stand: "standSteady",
    walk: "walkSteady",
    wide: 0.05,
  },
} as const satisfies Readonly<Record<string, Gait>>;
export type GaitName = keyof typeof gaits;

// How the fingers are held in a movement (how far curled, how far spread): the recordings have none.
const open = { curl: 0.12, spread: 0.35 };
const grips: Readonly<Partial<Record<MoveName, typeof open>>> = {
  cheer: open,
  danceGlad: { curl: 0.3, spread: 0.3 },
  drums: { curl: 1.25, spread: 0 },
  groove: { curl: 1.0, spread: 0 },
  jacks: open,
  peek: { curl: 0.1, spread: 0.05 },
  runSteady: { curl: 0.95, spread: 0 },
  runLight: { curl: 0.9, spread: 0 },
  runGlad: { curl: 0.7, spread: 0.1 },
  slow: { curl: 0.18, spread: 0.12 },
  sun: { curl: 0.1, spread: 0.15 },
  waveSteady: open,
  waveEasy: { curl: 0.2, spread: 0.15 },
  waveLight: open,
  waveGlad: open,
  yawn: { curl: 0.8, spread: 0.05 },
};
export const gripOf = (name: MoveName | null): typeof open =>
  (name === null ? undefined : grips[name]) ?? { curl: 0.42, spread: 0 };
