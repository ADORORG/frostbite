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

// The outfits a dragon can wear, by name, and the helpers that put their pieces on it. Names and colours are drafts for the owner.
export type OutfitId = "bare" | "street" | "explorer" | "royal" | "night";
export const outfitIds: readonly OutfitId[] = [
  "street",
  "explorer",
  "royal",
  "night",
  "bare",
];

interface Style {
  readonly name: string;
  readonly bandana: ClothLook | null;
  readonly shirt: ClothLook | null;
  readonly gold: string | null;
  readonly gem: string;
  readonly button: string;
}

export const styles: Readonly<Record<OutfitId, Style>> = {
  bare: {
    bandana: null,
    gem: "#dff6ff",
    gold: null,
    button: "#ffffff",
    name: "Bare",
    shirt: null,
  },
  explorer: {
    bandana: { colour: "#4f7d3a", fleck: "#e8f0c8", sparkles: 0 },
    gem: "#9be37a",
    gold: "#c08a3e",
    button: "#6b4a2a",
    name: "Explorer",
    shirt: { colour: "#c9b48a", fleck: "#7a6540", sparkles: 0 },
  },
  night: {
    bandana: { colour: "#1d2030", fleck: "#9fd8ff", sparkles: 26 },
    gem: "#9fd8ff",
    gold: "#e6c25a",
    button: "#9fd8ff",
    name: "Night",
    shirt: { colour: "#2b2e40", fleck: "#9fd8ff", sparkles: 34 },
  },
  royal: {
    bandana: { colour: "#6b2fb0", fleck: "#ffe08a", sparkles: 26 },
    gem: "#ff5a8a",
    gold: "#f6cf5a",
    button: "#f6cf5a",
    name: "Royal",
    shirt: { colour: "#ffe9a8", fleck: "#fff8e0", sparkles: 34 },
  },
  street: {
    bandana: { colour: "#f2a578", fleck: "#fff4d8", sparkles: 26 },
    gem: "#dff6ff",
    gold: "#f2c14e",
    button: "#fff6f0",
    name: "Street",
    shirt: { colour: "#ecd6dc", fleck: "#c9b8ff", sparkles: 34 },
  },
};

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
