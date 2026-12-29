import {
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  SRGBColorSpace,
  Texture,
  Uint16BufferAttribute,
  Uint32BufferAttribute,
  Vector3,
} from "three";

import type { HeroId } from "../../rules/constants.ts";
import ali from "./data/ali.json" with { type: "json" };
import heerah from "./data/heerah.json" with { type: "json" };
import kai from "./data/kai.json" with { type: "json" };
import zora from "./data/zora.json" with { type: "json" };
import type { Build } from "./rig.ts";

// The family as they were modelled (`art/people`): MakeHuman's public-domain body shaped, dressed and painted for each of them, packed as
// small whole numbers. Here they are unpacked: every part as a shape hung on the game's own skeleton, their pictures, and what was measured
// on them.
interface PackedLook {
  readonly far: number;
  readonly move: string;
  readonly on: string;
}
interface PackedPart {
  readonly at: string;
  readonly bone: string;
  // Where, in the index, a part's second half starts (a shirt's sleeves, which a jacket hides).
  readonly first?: number | undefined;
  readonly index: string;
  readonly looks?: Readonly<Record<string, PackedLook | undefined>> | undefined;
  readonly low: readonly number[];
  readonly name: string;
  readonly span: number;
  readonly to: string;
  readonly tone: string;
  readonly uv: string;
  readonly uvLow: readonly number[];
  readonly uvSpan: number;
  readonly weight: string;
}
export interface PackedPerson {
  readonly build: Build;
  readonly ears: readonly (readonly number[])[];
  readonly eyes: readonly (readonly number[])[];
  readonly frames: Readonly<Record<string, readonly number[]>>;
  readonly hair: {
    readonly at: string;
    readonly centre: readonly number[];
    readonly deep: string;
    readonly low: readonly number[];
    readonly span: number;
    readonly to: string;
    readonly unit: number;
  };
  readonly height: number;
  readonly legs: number;
  readonly names: readonly string[];
  readonly offsets: Readonly<Record<string, readonly number[]>>;
  readonly parts: readonly PackedPart[];
  readonly pictures: { readonly look: string; readonly skin: string };
}

export const people: Readonly<Record<HeroId, PackedPerson>> = {
  ali,
  heerah,
  kai,
  zora,
};

export function bytesOf(base64: string): ArrayBuffer {
  const letters = atob(base64);
  const bytes = new Uint8Array(letters.length);
  for (let i = 0; i < letters.length; i += 1) bytes[i] = letters.charCodeAt(i);
  return bytes.buffer;
}

export const placeOf = (at: readonly number[] | undefined): Vector3 =>
  new Vector3(at?.[0] ?? 0, at?.[1] ?? 0, at?.[2] ?? 0);

const shares = (values: ArrayLike<number>, most: number): Float32Array =>
  Float32Array.from(values, (n) => n / most);

// One part's shape. `boneOf` says where each of the pack's joints is in the skeleton it will hang on.
export function shapeOf(
  part: PackedPart,
  boneOf: (packed: number) => number,
): BufferGeometry {
  const shape = new BufferGeometry();
  const at = new Uint16Array(bytesOf(part.at));
  const spots = new Float32Array(at.length);
  for (let i = 0; i < at.length; i += 1)
    spots[i] = (part.low[i % 3] ?? 0) + ((at[i] ?? 0) / 65535) * part.span;
  shape.setAttribute("position", new Float32BufferAttribute(spots, 3));
  shape.setAttribute(
    "normal",
    new Float32BufferAttribute(shares(new Int8Array(bytesOf(part.to)), 127), 3),
  );
  // Colours are kept as their square roots, which spends the numbers where the eye does.
  shape.setAttribute(
    "color",
    new Float32BufferAttribute(
      shares(new Uint8Array(bytesOf(part.tone)), 255).map((n) => n * n),
      3,
    ),
  );
  const uv = new Uint16Array(bytesOf(part.uv));
  shape.setAttribute(
    "uv",
    new Float32BufferAttribute(
      Float32Array.from(
        uv,
        (n, i) => (part.uvLow[i % 2] ?? 0) + (n / 65535) * part.uvSpan,
      ),
      2,
    ),
  );
  shape.setAttribute(
    "skinIndex",
    new Uint16BufferAttribute(
      Uint16Array.from(new Uint8Array(bytesOf(part.bone)), boneOf),
      4,
    ),
  );
  shape.setAttribute(
    "skinWeight",
    new Float32BufferAttribute(
      shares(new Uint8Array(bytesOf(part.weight)), 255),
      4,
    ),
  );
  shape.setIndex(
    new Uint16BufferAttribute(new Uint16Array(bytesOf(part.index)), 1),
  );
  return shape;
}

// What each feeling does to a part's vertices, as morph targets; the names say which is which.
export function giveLooks(
  shape: BufferGeometry,
  part: PackedPart,
  names: readonly string[],
): void {
  const count = shape.getAttribute("position").count;
  shape.morphTargetsRelative = true;
  shape.morphAttributes.position = names.map((name) => {
    const moved = new Float32Array(count * 3);
    const look = part.looks?.[name];
    if (look !== undefined) {
      const move = new Int8Array(bytesOf(look.move));
      new Uint16Array(bytesOf(look.on)).forEach((vertex, k) => {
        for (let axis = 0; axis < 3; axis += 1)
          moved[vertex * 3 + axis] =
            ((move[k * 3 + axis] ?? 0) / 127) * look.far;
      });
    }
    const made = new Float32BufferAttribute(moved, 3);
    made.name = name;
    return made;
  });
}

// The same shape in fewer triangles, for a picture drawn in software or a person far off: corners within `cell` of each other (metres)
// become one, and the triangles that leaves flat are dropped.
export function coarser(shape: BufferGeometry, cell: number): BufferGeometry {
  const at = shape.getAttribute("position");
  const index = shape.index;
  if (index === null) return shape;
  const first = new Map<string, number>();
  const stands = new Uint32Array(at.count);
  for (let i = 0; i < at.count; i += 1) {
    const key = `${String(Math.round(at.getX(i) / cell))},${String(Math.round(at.getY(i) / cell))},${String(Math.round(at.getZ(i) / cell))}`;
    const known = first.get(key);
    if (known === undefined) first.set(key, i);
    stands[i] = known ?? i;
  }
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a = 0, b = 0, c = 0] = [0, 1, 2].map(
      (k) => stands[index.getX(i + k)],
    );
    if (a !== b && b !== c && a !== c) kept.push(a, b, c);
  }
  shape.setIndex(new Uint32BufferAttribute(kept, 1));
  return shape;
}

const reading: Promise<unknown>[] = [];
// Settles once every picture asked for so far has been read, so nobody is seen before their face is.
export const picturesRead = async (): Promise<void> => {
  await Promise.all(reading);
};

// A texture from the picture data carried in the script. It is blank until the browser has read the picture (at once, in practice, and
// never in a page that has no pictures, as in the tests).
export function pictureOf(data: string, colour: boolean): Texture | null {
  if (typeof Image === "undefined") return null;
  const image = new Image();
  const made = new Texture(image);
  made.flipY = false;
  made.anisotropy = 8;
  if (colour) made.colorSpace = SRGBColorSpace;
  image.onload = () => {
    made.needsUpdate = true;
  };
  image.src = data;
  if (typeof image.decode === "function")
    reading.push(image.decode().catch(() => undefined));
  return made;
}

// The way back from the shape as modelled to each joint's own space, for the skin to hang by.
export function bindingsOf(person: PackedPerson): ReadonlyMap<string, Matrix4> {
  return new Map(
    Object.entries(person.frames).map(([name, f]) => {
      const n = (at: number): number => f[at] ?? 0;
      return [
        name,
        // prettier-ignore
        new Matrix4().set(
          n(0), n(3), n(6), n(9),
          n(1), n(4), n(7), n(10),
          n(2), n(5), n(8), n(11),
          0, 0, 0, 1,
        ).invert(),
      ] as const;
    }),
  );
}
