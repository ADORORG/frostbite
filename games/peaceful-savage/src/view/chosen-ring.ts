import {
  AdditiveBlending,
  Mesh,
  MeshBasicMaterial,
  TorusGeometry,
  type Vector3,
} from "three";

import { groundAt } from "./world/meadow.ts";

// The one who would lead stands in a ring of gold on the lawn, until somebody leads.
export function chosenRing(): {
  readonly mesh: Mesh;
  show(at: Vector3 | null, time: number): void;
} {
  const mesh = new Mesh(
    new TorusGeometry(1, 0.035, 8, 48),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: "#ffc74a",
      depthWrite: false,
      transparent: true,
    }),
  );
  mesh.rotation.x = Math.PI / 2;
  return {
    mesh,
    show(at, time) {
      mesh.visible = at !== null;
      if (at === null) return;
      mesh.position.set(at.x, groundAt(at.x, at.z) + 0.05, at.z);
      mesh.scale.setScalar(0.55 + Math.sin(time * 2.4) * 0.04);
    },
  };
}
