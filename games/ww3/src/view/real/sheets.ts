import { bytesOf } from "../people/pack.ts";
import { num } from "./num.ts";

// The two athletes every wrestler with a person's body is grown from (`data/athletes.json`: MakeHuman's public-domain body, shaped, dressed
// and packed as small whole numbers). A sheet is vertices that hang on the game's own skeleton, with how each of them moves for every build,
// every kind of head and every look of the face; here a sheet is unpacked once, and grown into one wrestler's own by adding shares of those.
interface PackedMove {
  readonly far: number;
  readonly move: string;
  // Which vertices move, where most do not.
  readonly on?: string;
}
type Moves = Readonly<Record<string, PackedMove | undefined>>;

export interface PackedSurface {
  readonly from?: string;
  readonly index: string;
  readonly uv?: string;
  readonly uvLow?: readonly number[];
  readonly uvSpan?: number;
}

export interface PackedSheet {
  readonly at: string;
  readonly bone: string;
  readonly builds: Moves;
  readonly drawn?: PackedSurface;
  readonly faces?: Moves;
  readonly looks?: Moves;
  readonly low: readonly number[];
  readonly marks: string;
  readonly span: number;
  readonly weight: string;
}

// How much of each build, kind of head or fit goes into somebody.
export type Shares = Readonly<Record<string, number>>;

interface Move {
  readonly far: number;
  readonly move: Int8Array;
  readonly on: Uint16Array | null;
}

export interface Sheet {
  readonly at: Float32Array;
  readonly bone: Uint8Array;
  readonly count: number;
  readonly looks: ReadonlyMap<string, Move>;
  // What each vertex says about itself, a few bytes each.
  readonly marks: Uint8Array;
  readonly moves: ReadonlyMap<string, Move>;
  readonly weight: Uint8Array;
}

// What is drawn of a sheet: corners (which vertex each is, and where on its picture) and the triangles between them.
export interface Surface {
  readonly from: Uint16Array | null;
  readonly index: Uint16Array;
  readonly uv: Float32Array | null;
}

const movesOf = (packed: Moves | undefined): [string, Move][] =>
  Object.entries(packed ?? {}).flatMap(([name, one]) =>
    one === undefined
      ? []
      : [
          [
            name,
            {
              far: one.far,
              move: new Int8Array(bytesOf(one.move)),
              on:
                one.on === undefined ? null : new Uint16Array(bytesOf(one.on)),
            },
          ] as [string, Move],
        ],
  );

const sheets = new WeakMap<PackedSheet, Sheet>();
export function sheetOf(packed: PackedSheet): Sheet {
  const known = sheets.get(packed);
  if (known !== undefined) return known;
  const whole = new Uint16Array(bytesOf(packed.at));
  const made: Sheet = {
    at: Float32Array.from(
      whole,
      (n, i) => num(packed.low, i % 3) + (n / 65535) * packed.span,
    ),
    bone: new Uint8Array(bytesOf(packed.bone)),
    count: whole.length / 3,
    looks: new Map(movesOf(packed.looks)),
    marks: new Uint8Array(bytesOf(packed.marks)),
    moves: new Map([...movesOf(packed.builds), ...movesOf(packed.faces)]),
    weight: new Uint8Array(bytesOf(packed.weight)),
  };
  sheets.set(packed, made);
  return made;
}

const surfaces = new WeakMap<PackedSurface, Surface>();
export function surfaceOf(packed: PackedSurface): Surface {
  const known = surfaces.get(packed);
  if (known !== undefined) return known;
  const { uvLow = [], uvSpan = 1 } = packed;
  const made: Surface = {
    from:
      packed.from === undefined ? null : new Uint16Array(bytesOf(packed.from)),
    index: new Uint16Array(bytesOf(packed.index)),
    uv:
      packed.uv === undefined
        ? null
        : Float32Array.from(
            new Uint16Array(bytesOf(packed.uv)),
            (n, i) => num(uvLow, i % 2) + (n / 65535) * uvSpan,
          ),
  };
  surfaces.set(packed, made);
  return made;
}

export function add(
  into: Float32Array,
  { far, move, on }: Move,
  share: number,
): void {
  const each = (far * share) / 127;
  if (on === null)
    for (let i = 0; i < move.length; i += 1)
      into[i] = num(into, i) + num(move, i) * each;
  else
    on.forEach((vertex, k) => {
      for (let axis = 0; axis < 3; axis += 1) {
        const i = vertex * 3 + axis;
        into[i] = num(into, i) + num(move, k * 3 + axis) * each;
      }
    });
}

// Where every vertex is on somebody made of these shares.
export function grown(sheet: Sheet, shares: Shares): Float32Array {
  const at = sheet.at.slice();
  for (const [name, share] of Object.entries(shares)) {
    const move = sheet.moves.get(name);
    if (move !== undefined && share !== 0) add(at, move, share);
  }
  return at;
}

// Which way each vertex faces, from every triangle that meets there.
export function facings(
  at: Float32Array,
  indexes: readonly Uint16Array[],
): Float32Array {
  const to = new Float32Array(at.length);
  const n = (i: number): number => num(at, i);
  for (const index of indexes)
    for (let i = 0; i < index.length; i += 3) {
      const a = num(index, i) * 3;
      const b = num(index, i + 1) * 3;
      const c = num(index, i + 2) * 3;
      const ux = n(b) - n(a);
      const uy = n(b + 1) - n(a + 1);
      const uz = n(b + 2) - n(a + 2);
      const vx = n(c) - n(a);
      const vy = n(c + 1) - n(a + 1);
      const vz = n(c + 2) - n(a + 2);
      const x = uy * vz - uz * vy;
      const y = uz * vx - ux * vz;
      const z = ux * vy - uy * vx;
      for (let k = 0; k < 3; k += 1) {
        const at3 = k === 0 ? a : k === 1 ? b : c;
        to[at3] = num(to, at3) + x;
        to[at3 + 1] = num(to, at3 + 1) + y;
        to[at3 + 2] = num(to, at3 + 2) + z;
      }
    }
  for (let i = 0; i < to.length; i += 3) {
    const long = Math.hypot(num(to, i), num(to, i + 1), num(to, i + 2)) || 1;
    for (let axis = 0; axis < 3; axis += 1)
      to[i + axis] = num(to, i + axis) / long;
  }
  return to;
}
