import {
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from "three";

import { hatchlingColour, type Hatchling } from "../screen/finale.ts";
import { colour } from "../screen/palette.ts";
import { paint, shapes } from "./parts.ts";

// The finale's hatchlings in three dimensions: tiny dragons, each a body, a belly, a head with a snout, two eyes, two wings, two horns
// and a tail, drawn all at once part by part (nine shapes in all, however many hatchlings), each hatchling in its own colours. Like
// the woods' dragons they face +z until turned; they waddle as they run and beat their wings.
type Triple = readonly [number, number, number];
interface Piece {
  // A hatchling's own colour (`body`) or its shade, or one colour for all.
  readonly fill: "body" | "shade" | string;
  readonly at: Triple;
  readonly flaps?: boolean;
  readonly shape: BufferGeometry;
  // Mirrored left and right: two of it to a hatchling.
  readonly sides?: boolean;
  readonly size: Triple;
  readonly turn?: Triple;
}

const pieces: readonly Piece[] = [
  {
    at: [0, 0.3, 0],
    fill: "body",
    shape: shapes.smoothBall,
    size: [0.26, 0.24, 0.3],
  },
  {
    at: [0, 0.28, 0.17],
    fill: colour.belly,
    shape: shapes.ball,
    size: [0.19, 0.19, 0.12],
  },
  {
    at: [0, 0.62, 0.16],
    fill: "body",
    shape: shapes.smoothBall,
    size: [0.22, 0.2, 0.21],
  },
  {
    at: [0, 0.56, 0.33],
    fill: "body",
    shape: shapes.ball,
    size: [0.14, 0.1, 0.11],
  },
  {
    at: [0.09, 0.66, 0.3],
    fill: colour.white,
    shape: shapes.ball,
    sides: true,
    size: [0.065, 0.065, 0.065],
  },
  {
    at: [0.095, 0.66, 0.35],
    fill: colour.eye,
    shape: shapes.ball,
    sides: true,
    size: [0.035, 0.035, 0.035],
  },
  {
    at: [0.26, 0.45, -0.06],
    fill: "shade",
    flaps: true,
    shape: shapes.rock,
    sides: true,
    size: [0.2, 0.02, 0.13],
  },
  {
    at: [0.08, 0.8, 0.1],
    fill: colour.cream,
    shape: shapes.cone,
    sides: true,
    size: [0.03, 0.11, 0.03],
    turn: [-0.4, 0, -0.25],
  },
  {
    at: [0, 0.26, -0.36],
    fill: "shade",
    shape: shapes.cone,
    size: [0.09, 0.32, 0.09],
    turn: [-1.9, 0, 0],
  },
];

// A hatchling is this much the size of Glitchy.
const tiny = 0.55;

export interface Hatchlings {
  readonly count: number;
  readonly parts: readonly InstancedMesh[];
}

export function makeHatchlings(count: number): Hatchlings {
  const parts = pieces.map((piece) => {
    const own = piece.fill === "body" || piece.fill === "shade";
    const made = new InstancedMesh(
      piece.shape,
      paint(own ? colour.white : piece.fill),
      count * (piece.sides === true ? 2 : 1),
    );
    made.frustumCulled = false;
    made.castShadow = true;
    if (own)
      for (let at = 0; at < made.count; at += 1) {
        const hatchling = piece.sides === true ? Math.floor(at / 2) : at;
        const [body, shade] = hatchlingColour(hatchling);
        made.setColorAt(at, new Color(piece.fill === "body" ? body : shade));
      }
    return made;
  });
  return { count, parts };
}

const whole = new Matrix4();
const local = new Matrix4();
const none = new Matrix4().makeScale(0, 0, 0);
const turning = new Quaternion();
const turn = new Euler();
const where = new Vector3();
const sized = new Vector3();

// Puts each hatchling where the finale says (or hides it, for null).
export function placeHatchlings(
  hatchlings: Hatchlings,
  places: readonly (Hatchling | null)[],
): void {
  for (let at = 0; at < hatchlings.count; at += 1) {
    const one = places[at] ?? null;
    if (one !== null) {
      turning.setFromEuler(
        turn.set(0, one.facing, Math.sin(one.stride) * 0.12),
      );
      whole.compose(
        where.set(one.x, one.lift, one.y),
        turning,
        sized.setScalar(tiny * Math.max(0.001, one.size)),
      );
    }
    pieces.forEach((piece, which) => {
      const part = hatchlings.parts[which];
      if (part === undefined) return;
      for (const side of piece.sides === true ? [1, -1] : [1]) {
        const index = piece.sides === true ? at * 2 + (side === 1 ? 0 : 1) : at;
        if (one === null) {
          part.setMatrixAt(index, none);
          continue;
        }
        const [tx, ty, tz] = piece.turn ?? [0, 0, 0];
        const beat =
          piece.flaps === true ? 0.3 + Math.sin(one.stride * 1.6) * 0.5 : 0;
        turning.setFromEuler(turn.set(tx, ty * side, (tz + beat) * side));
        local.compose(
          where.set(piece.at[0] * side, piece.at[1], piece.at[2]),
          turning,
          sized.set(...piece.size),
        );
        part.setMatrixAt(index, local.premultiply(whole));
      }
    });
  }
  for (const part of hatchlings.parts) part.instanceMatrix.needsUpdate = true;
}
