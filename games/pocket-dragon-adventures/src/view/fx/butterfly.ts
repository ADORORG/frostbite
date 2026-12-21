import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from "three";

import { butterflyAt } from "../beast/antics.ts";
import { heroScale } from "../hero.ts";

// The butterfly the dragon chases in one of its idles: two pairs of bright wings beating fast about a dark body, fluttering round the
// dragon's head on the same path the dragon's eyes follow.
export interface Butterfly {
  readonly group: Group;
  // Shows it at `t` (0 to 1) through the chase, round a dragon at `at` facing `yaw`; hides it when t is null.
  update(t: number | null, at: Vector3, yaw: number, time: number): void;
}

function wing(): BufferGeometry {
  const geometry = new BufferGeometry();
  // A fore wing and a hind wing, flat, out along +x from the body.
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      [
        0, 0, 0, 0.05, 0, -0.035, 0.065, 0, 0.012, 0, 0, 0, 0.065, 0, 0.012,
        0.04, 0, 0.045, 0, 0, 0, 0.04, 0, 0.045, 0.012, 0, 0.05,
      ],
      3,
    ),
  );
  geometry.computeVertexNormals();
  return geometry;
}

export function createButterfly(): Butterfly {
  const group = new Group();
  group.name = "butterfly";
  const paint = new MeshStandardMaterial({
    color: "#6fd8ff",
    emissive: new Color("#2a7fff"),
    emissiveIntensity: 0.6,
    side: DoubleSide,
  });
  const left = new Mesh(wing(), paint);
  const right = new Mesh(wing(), paint);
  right.scale.x = -1;
  group.add(left, right);
  group.visible = false;
  const local = new Vector3();
  const up = new Vector3(0, 1, 0);
  return {
    group,
    update(t, at, yaw, time) {
      group.visible = t !== null;
      if (t === null) return;
      butterflyAt(t, local)
        .multiplyScalar(heroScale)
        .applyAxisAngle(up, Math.PI - yaw);
      group.position.copy(at).add(local);
      group.rotation.set(0, Math.PI - yaw + Math.sin(time * 3) * 0.8, 0);
      const beat = Math.sin(time * 38) * 0.9;
      left.rotation.z = beat;
      right.rotation.z = -beat;
      group.scale.setScalar(heroScale);
    },
  };
}
