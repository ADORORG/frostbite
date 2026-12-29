import {
  type BufferGeometry,
  InstancedMesh,
  type Material,
  type Matrix4,
} from "three";

// Many of one shape, each at its own place.
export function stood(
  shape: BufferGeometry,
  material: Material,
  places: readonly Matrix4[],
): InstancedMesh {
  const made = new InstancedMesh(shape, material, places.length);
  places.forEach((place, k) => {
    made.setMatrixAt(k, place);
  });
  made.castShadow = true;
  return made;
}
