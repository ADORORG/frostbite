import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  Uint16BufferAttribute,
} from "three";

import { bytesOf } from "../body/people.ts";
import packed from "./data/things.json" with { type: "json" };

// The small things that are looked at closely, as they were modelled in Blender (`art/things`): books, the six relics and their stand, the
// clues' scrolls and the stones of Kai's tower. Each is a few shapes, one for each stuff it is made of, coloured at its corners.
interface PackedPiece {
  readonly at: string;
  readonly index: string;
  readonly low: readonly number[];
  readonly name: string;
  readonly span: number;
  readonly to: string;
  readonly tone: string;
  readonly uv: string;
  readonly uvLow: readonly number[];
  readonly uvSpan: number;
}
const all: Readonly<Record<string, readonly PackedPiece[] | undefined>> =
  packed;

const known = new Map<string, ReadonlyMap<string, BufferGeometry>>();

function unpacked(piece: PackedPiece): BufferGeometry {
  const at = new Uint16Array(bytesOf(piece.at));
  // Nothing is said of where a picture is laid on what has none.
  const uv =
    piece.uv === ""
      ? new Uint16Array((at.length / 3) * 2)
      : new Uint16Array(bytesOf(piece.uv));
  const to = new Int8Array(bytesOf(piece.to));
  const tone = new Uint8Array(bytesOf(piece.tone));
  const shape = new BufferGeometry();
  const laid = (
    from: ArrayLike<number>,
    size: number,
    each: (n: number, axis: number) => number,
  ) =>
    new Float32BufferAttribute(
      Float32Array.from(from, (n, i) => each(n, i % size)),
      size,
    );
  shape.setAttribute(
    "position",
    laid(at, 3, (n, axis) => (piece.low[axis] ?? 0) + (n / 65535) * piece.span),
  );
  shape.setAttribute(
    "normal",
    laid(to, 3, (n) => n / 127),
  );
  shape.setAttribute(
    "color",
    laid(tone, 3, (n) => (n / 255) ** 2),
  );
  shape.setAttribute(
    "uv",
    laid(
      uv,
      2,
      (n, axis) => (piece.uvLow[axis] ?? 0) + (n / 65535) * piece.uvSpan,
    ),
  );
  shape.setIndex(
    new Uint16BufferAttribute(new Uint16Array(bytesOf(piece.index)), 1),
  );
  return shape;
}

// A thing's shapes, by the name of what each is made of.
export function shapesOf(name: string): ReadonlyMap<string, BufferGeometry> {
  const before = known.get(name);
  if (before !== undefined) return before;
  const made = new Map(
    (all[name] ?? []).map((piece) => [piece.name, unpacked(piece)] as const),
  );
  known.set(name, made);
  return made;
}

// A plain shape given one colour at its corners, as the modelled ones have.
export function coloured(
  shape: BufferGeometry,
  colour: string,
): BufferGeometry {
  const { b, g, r } = new Color(colour);
  const { count } = shape.getAttribute("position");
  return shape.setAttribute(
    "color",
    new Float32BufferAttribute(
      Array.from({ length: count }, () => [r, g, b]).flat(),
      3,
    ),
  );
}

// A thing whole, each of its shapes in the stuff given for it (or in `other`).
export function modelled(
  name: string,
  stuffs: Readonly<Record<string, Material | undefined>>,
  other: Material,
): Group {
  const group = new Group();
  group.name = name;
  for (const [stuff, shape] of shapesOf(name)) {
    const mesh = new Mesh(shape, stuffs[stuff] ?? other);
    mesh.name = stuff;
    mesh.castShadow = stuff !== "glass";
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
