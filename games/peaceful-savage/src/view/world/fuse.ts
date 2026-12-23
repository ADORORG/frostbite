import {
  type BufferGeometry,
  InstancedMesh,
  type Material,
  Mesh,
  type Object3D,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Every mesh is one more thing for the graphics to be told to draw, and once more for its shadow. What stands still for ever and is made of
// the same stuff is therefore joined into one; and what is too small for its shadow to be missed casts none.

// The parts of a shape, told apart by what it is given with (so only like is joined with like).
const kindOf = (geometry: BufferGeometry): string =>
  [
    geometry.index === null ? "plain" : "indexed",
    ...Object.entries(geometry.attributes)
      .map(([name, { itemSize }]) => `${name}${String(itemSize)}`)
      .sort(),
  ].join(" ");

// Joins the still parts of `root` that share a material. Whatever is moved later must be added after, or it is left where it was.
export function fuse(root: Object3D): void {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const kinds = new Map<string, { material: Material; parts: Mesh[] }>();
  root.traverseVisible((part) => {
    if (
      !(part instanceof Mesh) ||
      part instanceof InstancedMesh ||
      part.name !== "" ||
      part.children.length > 0 ||
      Array.isArray(part.material) ||
      // (Seen through, they must be drawn one behind another; turned inside out, they would show their backs.)
      part.material.transparent === true ||
      part.matrixWorld.determinant() < 0
    )
      return;
    const material: Material = part.material;
    const key = `${material.uuid} ${String(part.castShadow)} ${String(part.receiveShadow)} ${kindOf(part.geometry)}`;
    const kind = kinds.get(key) ?? { material, parts: [] };
    kind.parts.push(part);
    kinds.set(key, kind);
  });
  for (const { material, parts } of kinds.values()) {
    const [first] = parts;
    if (first === undefined || parts.length < 2) continue;
    const joined = mergeGeometries(
      parts.map((part) =>
        part.geometry
          .clone()
          .applyMatrix4(part.matrixWorld.clone().premultiply(inverse)),
      ),
    );
    const one = new Mesh(joined, material);
    one.castShadow = first.castShadow;
    one.receiveShadow = first.receiveShadow;
    for (const part of parts) part.removeFromParent();
    root.add(one);
  }
}

// How big round (metres) a thing must be for its shadow to be worth the drawing.
const worth = 0.15;
export function shadeOnlyBig(root: Object3D): void {
  root.updateWorldMatrix(true, true);
  const scale = new Vector3();
  root.traverse((part) => {
    if (!(part instanceof Mesh) || part instanceof InstancedMesh) return;
    if (!part.castShadow) return;
    const { geometry }: { geometry: BufferGeometry } = part;
    if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
    scale.setFromMatrixScale(part.matrixWorld);
    const size =
      (geometry.boundingSphere?.radius ?? 0) *
      Math.max(scale.x, scale.y, scale.z);
    if (size < worth) part.castShadow = false;
  });
}
