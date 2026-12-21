import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  DoubleSide,
  type Group,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  TorusGeometry,
  type Vector3,
} from "three";

import { portalFragment, portalVertex } from "./portal-shader.ts";

// A portal: a disc of swirling light in a glowing ring, standing upright at `at` and facing along z (turned by `turn` about the vertical).
// Its time and its flare (0 to 1, flooding it with white as a dragon goes through) are kept in the uniforms it returns.
export interface Portal {
  readonly time: { value: number };
  readonly flare: { value: number };
}

export function buildPortal(
  group: Group,
  at: Vector3,
  turn = Math.PI,
  size = 1.45,
): Portal {
  const time = { value: 0 };
  const flare = { value: 0 };
  const disc = new Mesh(
    new CircleGeometry(size, 72),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: portalFragment,
      side: DoubleSide,
      transparent: true,
      uniforms: { flare, time },
      vertexShader: portalVertex,
    }),
  );
  disc.position.copy(at);
  disc.rotation.y = turn;
  const ring = new Mesh(
    new TorusGeometry(size + 0.05, 0.07, 10, 72),
    new MeshStandardMaterial({
      color: "#0d2a30",
      emissive: new Color("#58eaff"),
      emissiveIntensity: 2.6,
      roughness: 0.3,
    }),
  );
  ring.position.copy(at);
  ring.rotation.y = turn;
  group.add(disc, ring);
  return { flare, time };
}
