import {
  type Bone,
  type BufferGeometry,
  type Group,
  type InstancedMesh,
  Matrix4,
  type Mesh,
  Quaternion,
  Vector3,
} from "three";

import type { ClothLook } from "./cloth.ts";

// The outfits a dragon can wear, by name, and the helpers that put their pieces on it. Each outfit is a shirt cut one of a few ways (open
// below one button, done up, or a whole costume), something on its head (a bandana, a hood, a banana's peel), a hat, something on its
// face, something at its neck, and gold. Some are only for some dragons: the bow is Pinky's alone. Names and colours are drafts.
export type OutfitId =
  | "street"
  | "explorer"
  | "royal"
  | "night"
  | "banana"
  | "farmer"
  | "cowboy"
  | "suit"
  | "astronaut"
  | "apocalypse"
  | "pajamas"
  | "bow"
  | "bare";

export const outfitIds: readonly OutfitId[] = [
  "street",
  "explorer",
  "royal",
  "night",
  "banana",
  "farmer",
  "cowboy",
  "suit",
  "astronaut",
  "apocalypse",
  "pajamas",
  "bow",
  "bare",
];

export type Cut = "open" | "closed" | "full";
export type Hat = "crown" | "straw" | "cowboy" | "nightcap" | "helmet" | "stem";
export type Face = "glasses" | "gasmask";
export type Neck = "tie" | "bow" | "kerchief";

export interface Style {
  readonly name: string;
  readonly shirt: ClothLook | null;
  readonly cut: Cut | null;
  readonly head: "bandana" | "hood" | "peel" | null;
  readonly headLook: ClothLook | null;
  readonly knot: boolean;
  readonly hat: Hat | null;
  readonly face: Face | null;
  readonly neck: Neck | null;
  readonly gold: string | null;
  readonly gem: string;
  readonly button: string;
  // The only dragons that may wear it (any may, when not given).
  readonly only?: readonly string[];
}

// The girls among the dragons: the only ones to wear a bow, or a bandana tied in one. (Pinky, until the owner names others.)
export const girls: readonly string[] = ["pinky"];

export const styles: Readonly<Record<OutfitId, Style>> = {
  apocalypse: {
    button: "#3a3a30",
    cut: "closed",
    face: "gasmask",
    gem: "#dff6ff",
    gold: null,
    hat: null,
    head: null,
    headLook: null,
    knot: false,
    name: "Apocalypse",
    neck: null,
    shirt: { colour: "#4a4636", fleck: "#6a634a", sparkles: 0 },
  },
  astronaut: {
    button: "#c8ccd2",
    cut: "full",
    face: null,
    gem: "#dff6ff",
    gold: null,
    hat: "helmet",
    head: null,
    headLook: null,
    knot: false,
    name: "Astronaut",
    neck: null,
    shirt: { colour: "#eef0f2", fleck: "#b8c0c8", sparkles: 0 },
  },
  banana: {
    button: "#ffd83a",
    cut: "full",
    face: null,
    gem: "#dff6ff",
    gold: null,
    hat: "stem",
    head: "peel",
    headLook: { colour: "#ffd83a", fleck: "#c9a020", sparkles: 0 },
    knot: false,
    name: "Banana",
    neck: null,
    shirt: { colour: "#ffd83a", fleck: "#c9a020", sparkles: 0 },
  },
  bare: {
    button: "#ffffff",
    cut: null,
    face: null,
    gem: "#dff6ff",
    gold: null,
    hat: null,
    head: null,
    headLook: null,
    knot: false,
    name: "Bare",
    neck: null,
    shirt: null,
  },
  bow: {
    button: "#ff6fae",
    cut: null,
    face: null,
    gem: "#dff6ff",
    gold: null,
    hat: null,
    head: null,
    headLook: null,
    knot: false,
    name: "Bow",
    neck: "bow",
    only: girls,
    shirt: null,
  },
  cowboy: {
    button: "#e8d8b0",
    cut: "open",
    face: null,
    gem: "#dff6ff",
    gold: null,
    hat: "cowboy",
    head: null,
    headLook: null,
    knot: false,
    name: "Cowboy",
    neck: "kerchief",
    shirt: { colour: "#8a5a32", fleck: "#c9a070", sparkles: 0 },
  },
  explorer: {
    button: "#6b4a2a",
    cut: "open",
    face: "glasses",
    gem: "#dff6ff",
    gold: null,
    hat: null,
    head: "bandana",
    headLook: { colour: "#4f7d3a", fleck: "#e8f0c8", sparkles: 0 },
    knot: true,
    name: "Explorer",
    neck: null,
    shirt: { colour: "#c9b48a", fleck: "#7a6540", sparkles: 0 },
  },
  farmer: {
    button: "#d8c07a",
    cut: "closed",
    face: null,
    gem: "#dff6ff",
    gold: null,
    hat: "straw",
    head: null,
    headLook: null,
    knot: false,
    name: "Farmer",
    neck: "kerchief",
    shirt: { colour: "#3c5a8a", fleck: "#6f8fbf", sparkles: 0, stripes: 40 },
  },
  night: {
    button: "#2a2e40",
    cut: "closed",
    face: null,
    gem: "#dff6ff",
    gold: null,
    hat: null,
    head: "hood",
    headLook: { colour: "#15171f", fleck: "#2a2e40", sparkles: 0 },
    knot: false,
    name: "Night",
    neck: null,
    shirt: { colour: "#1d2030", fleck: "#3a4060", sparkles: 0 },
  },
  pajamas: {
    button: "#f4f8ff",
    cut: "closed",
    face: null,
    gem: "#dff6ff",
    gold: null,
    hat: "nightcap",
    head: null,
    headLook: null,
    knot: false,
    name: "Pajamas",
    neck: null,
    shirt: { colour: "#a8c8f0", fleck: "#f4f8ff", sparkles: 0, stripes: 48 },
  },
  royal: {
    button: "#f6cf5a",
    cut: "open",
    face: null,
    gem: "#ff5a8a",
    gold: "#f6cf5a",
    hat: "crown",
    head: null,
    headLook: null,
    knot: false,
    name: "Royal",
    neck: null,
    shirt: { colour: "#ffe9a8", fleck: "#fff8e0", sparkles: 34 },
  },
  street: {
    button: "#fff6f0",
    cut: "open",
    face: null,
    gem: "#dff6ff",
    gold: "#f2c14e",
    hat: null,
    head: "bandana",
    headLook: { colour: "#f2a578", fleck: "#fff4d8", sparkles: 26 },
    knot: true,
    name: "Street",
    neck: null,
    shirt: { colour: "#ecd6dc", fleck: "#c9b8ff", sparkles: 34 },
  },
  suit: {
    button: "#d8d8d8",
    cut: "closed",
    face: null,
    gem: "#dff6ff",
    gold: null,
    hat: null,
    head: null,
    headLook: null,
    knot: false,
    name: "Suit",
    neck: "tie",
    shirt: { colour: "#1d2230", fleck: "#2c3346", sparkles: 0 },
  },
};

// The outfits a dragon may wear.
export const outfitsFor = (dragon: string): readonly OutfitId[] =>
  outfitIds.filter((id) => styles[id].only?.includes(dragon) ?? true);

// Where the cloth's front is, down the middle, at a height (from where its points sat at rest).
export function frontOf(cloth: BufferGeometry, y: number): Vector3 | null {
  const at = cloth.getAttribute("clothAt");
  let best: Vector3 | null = null;
  for (let i = 0; i < at.count; i += 1) {
    if (Math.abs(at.getX(i)) > 0.012 || Math.abs(at.getY(i) - y) > 0.008)
      continue;
    if (best === null || at.getZ(i) > best.z)
      best = new Vector3(0, y, at.getZ(i));
  }
  return best;
}

// A gold piece hung from a bone, placed where it belongs on the dragon at rest.
export function hang(
  bone: Bone,
  object: Mesh | Group | InstancedMesh,
  at: Vector3,
): void {
  bone.updateWorldMatrix(true, false);
  const inverse = new Matrix4().copy(bone.matrixWorld).invert();
  object.position.copy(at).applyMatrix4(inverse);
  object.quaternion.copy(bone.getWorldQuaternion(new Quaternion()).invert());
  bone.add(object);
}
