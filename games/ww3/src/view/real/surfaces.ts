import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  Uint8BufferAttribute,
} from "three";

import { add, type Sheet, type Surface } from "./sheets.ts";
import { num } from "./num.ts";

// What is drawn of a sheet (`sheets.ts`): shapes that share everything but where they are, coarser ones for a phone, and pieces cut out.

// The triangles of a surface, by the sheet's own vertices.
const wholes = new WeakMap<Surface, Uint16Array>();
export function wholeIndex(surface: Surface): Uint16Array {
  const { from, index } = surface;
  if (from === null) return index;
  const known = wholes.get(surface);
  if (known !== undefined) return known;
  const made = index.map((corner) => num(from, corner));
  wholes.set(surface, made);
  return made;
}

function spread<T extends Float32Array | Uint8Array | Uint16Array>(
  values: T,
  each: number,
  from: Uint16Array | null,
  into: T,
): T {
  if (from === null) {
    into.set(values);
    return into;
  }
  from.forEach((vertex, corner) => {
    for (let k = 0; k < each; k += 1)
      into[corner * each + k] = num(values, vertex * each + k);
  });
  return into;
}

// Everything about a surface that is the same for everybody grown from its sheet, made once and shared: only where they are and which way they
// face is anybody's own.
interface Shared {
  readonly attributes: readonly (readonly [string, BufferAttribute])[];
  readonly index: BufferAttribute;
  // How each look of a face moves it, by name: worked out when first asked for (steel faces have none).
  readonly morphs: Map<string, BufferAttribute>;
}
const everybodys = new WeakSet<BufferAttribute>();
const shareds = new WeakMap<Surface, WeakMap<Sheet, Shared>>();

function sharedOf(laid: Laid, more: More): Shared {
  const { boneOf, sheet, surface } = laid;
  const { from } = surface;
  const known = shareds.get(surface)?.get(sheet);
  if (known !== undefined) return known;
  const count = from?.length ?? sheet.count;
  const floats = (values: Float32Array, each: number) =>
    new Float32BufferAttribute(
      spread(values, each, from, new Float32Array(count * each)),
      each,
    );
  const bytes = (values: Uint8Array) =>
    new Uint8BufferAttribute(
      spread(values, 4, from, new Uint8Array(count * 4)),
      4,
      true,
    );
  const attributes: [string, BufferAttribute][] = [];
  if (surface.uv !== null)
    attributes.push(["uv", new Float32BufferAttribute(surface.uv, 2)]);
  const bones = spread(sheet.bone, 4, from, new Uint8Array(count * 4));
  attributes.push(
    [
      "skinIndex",
      new Uint16BufferAttribute(
        Uint16Array.from(bones, (bone) => num(boneOf, bone)),
        4,
      ),
    ],
    ["skinWeight", bytes(sheet.weight)],
  );
  const each = sheet.marks.length / sheet.count;
  for (let four = 0; four < each / 4; four += 1) {
    const own = new Uint8Array(sheet.count * 4);
    for (let i = 0; i < own.length; i += 1)
      own[i] = num(sheet.marks, Math.floor(i / 4) * each + four * 4 + (i % 4));
    attributes.push([four === 0 ? "marks" : "marks2", bytes(own)]);
  }
  for (const [name, values] of Object.entries(more))
    attributes.push([name, floats(values, values.length / sheet.count)]);
  const made: Shared = {
    attributes,
    index: new BufferAttribute(surface.index, 1),
    morphs: new Map(),
  };
  for (const [, attribute] of attributes) everybodys.add(attribute);
  everybodys.add(made.index);
  const all = shareds.get(surface) ?? new WeakMap<Sheet, Shared>();
  all.set(sheet, made);
  shareds.set(surface, all);
  return made;
}

function morphOf(shared: Shared, laid: Laid, name: string): BufferAttribute {
  const known = shared.morphs.get(name);
  if (known !== undefined) return known;
  const { sheet, surface } = laid;
  const moved = new Float32Array(sheet.count * 3);
  const look = sheet.looks.get(name);
  if (look !== undefined) add(moved, look, 1);
  const count = surface.from?.length ?? sheet.count;
  const made = new BufferAttribute(
    spread(moved, 3, surface.from, new Float32Array(count * 3)),
    3,
  );
  made.name = name;
  shared.morphs.set(name, made);
  return made;
}

type More = Readonly<Record<string, Float32Array>>;

export interface Laid {
  readonly at: Float32Array;
  // A joint of the skeleton for each the pack names.
  readonly boneOf: Uint16Array;
  readonly looks?: readonly string[];
  // Anything else known of each vertex, by the name the shader reads it by (the same for everybody).
  readonly more?: More;
  // The same, but this body's own.
  readonly own?: More;
  readonly sheet: Sheet;
  readonly surface: Surface;
  readonly to: Float32Array;
}

// A shape to draw: one surface of a sheet, hung on the skeleton, with what its vertices say of themselves and the looks as morph targets.
export function shapeFrom(laid: Laid): BufferGeometry {
  const { at, looks = [], more = {}, own = {}, sheet, surface, to } = laid;
  const { from } = surface;
  const count = from?.length ?? sheet.count;
  const shape = new BufferGeometry();
  const shared = sharedOf(laid, more);
  for (const [name, attribute] of shared.attributes)
    shape.setAttribute(name, attribute);
  for (const [name, values] of Object.entries({
    normal: to,
    position: at,
    ...own,
  })) {
    const each = values.length / sheet.count;
    shape.setAttribute(
      name,
      new BufferAttribute(
        spread(values, each, from, new Float32Array(count * each)),
        each,
      ),
    );
  }
  shape.setIndex(shared.index);
  if (looks.length > 0) {
    shape.morphTargetsRelative = true;
    shape.morphAttributes.position = looks.map((name) =>
      morphOf(shared, laid, name),
    );
  }
  return shape;
}

// Lets a shape go, but for what others still wear: that stays with the graphics card, or it would all be sent over again.
export function letGo(shape: BufferGeometry): void {
  const { index } = shape;
  for (const [name, attribute] of Object.entries(shape.attributes))
    if (attribute instanceof BufferAttribute && everybodys.has(attribute))
      shape.deleteAttribute(name);
  if (index !== null && everybodys.has(index)) shape.setIndex(null);
  shape.dispose();
}

// The same surface in fewer triangles, for a phone or a picture drawn in software: corners within `cell` of each other (metres, on the
// athlete as packed) become one. Made once for each fineness.
const coarsened = new WeakMap<Surface, Map<string, Surface>>();
export function coarseOf(
  surface: Surface,
  sheet: Sheet,
  cell: number,
): Surface {
  if (cell <= 0) return surface;
  return kept(surface, `${String(cell)} ${String(sheet.count)}`, () => {
    const whole = wholeIndex(surface);
    const first = new Map<string, number>();
    const stands = new Map<number, number>();
    whole.forEach((vertex, i) => {
      const key = [0, 1, 2]
        .map((axis) => Math.round(num(sheet.at, vertex * 3 + axis) / cell))
        .join();
      const corner = num(surface.index, i);
      const known = first.get(key);
      if (known === undefined) first.set(key, corner);
      stands.set(corner, known ?? corner);
    });
    const index: number[] = [];
    for (let i = 0; i < surface.index.length; i += 3) {
      const [a = 0, b = 0, c = 0] = [0, 1, 2].map((k) =>
        stands.get(num(surface.index, i + k)),
      );
      if (a !== b && b !== c && a !== c) index.push(a, b, c);
    }
    return { ...surface, index: Uint16Array.from(index) };
  });
}

// Something made from a surface, and kept with it.
export function kept(
  surface: Surface,
  key: string,
  make: () => Surface,
): Surface {
  const all = coarsened.get(surface) ?? new Map<string, Surface>();
  coarsened.set(surface, all);
  const known = all.get(key) ?? make();
  all.set(key, known);
  return known;
}
