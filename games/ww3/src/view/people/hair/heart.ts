import {
  type BufferGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import { matter, type Tone } from "../matter.ts";
import { hairTone } from "./strands.ts";

// The middle of a cloud of hair: a ball its own size, drawn in wherever hair may not grow.
export function heartOf(
  radii: Vector3,
  keep: (at: Vector3) => boolean,
): BufferGeometry {
  const shape = new SphereGeometry(1, 40, 28);
  const at = shape.getAttribute("position");
  const place = new Vector3();
  for (let i = 0; i < at.count; i += 1) {
    place.fromBufferAttribute(at, i);
    const swell =
      1 +
      0.05 * Math.sin(place.x * 7 + place.y * 4) +
      0.04 * Math.sin(place.z * 9 - place.y * 6);
    place.multiply(radii).multiplyScalar(0.86 * swell);
    let pulls = 0;
    while (!keep(place) && pulls < 12) {
      place.multiplyScalar(0.85);
      pulls += 1;
    }
    // Where it has to give way it goes well back, behind the curls that frame the face.
    if (pulls > 0) place.multiplyScalar(0.72);
    at.setXYZ(i, place.x, place.y, place.z);
  }
  shape.computeVertexNormals();
  return shape;
}

// It, drawn dark, so nothing is seen through between the curls.
export function heart(
  radii: Vector3,
  keep: (at: Vector3) => boolean,
  colour: string,
  tone: Tone,
): Mesh {
  const made = new Mesh(
    heartOf(radii, keep),
    matter(
      new MeshStandardMaterial({
        color: hairTone(colour).multiplyScalar(0.08),
        roughness: 1,
      }),
      tone,
      { key: "heart-of-hair" },
    ),
  );
  made.name = "heart of the hair";
  return made;
}
