import {
  AdditiveBlending,
  CircleGeometry,
  DoubleSide,
  Float32BufferAttribute,
  type Group,
  type Material,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  TorusGeometry,
  type Vector3,
} from "three";

import { noise } from "../paint.ts";
import {
  portalFragment,
  portalVertex,
  wreathFragment,
} from "./portal-shader.ts";

// A portal: a ring of scorched stone, its cracks smouldering, wreathed in living flames, with a whirlpool of embers turning within it;
// standing upright at `at` and facing along z (turned by `turn` about the vertical). Its time and its flare (0 to 1, warming it to gold as
// a dragon goes through) are kept in the uniforms it returns.
export interface Portal {
  readonly time: { value: number };
  readonly flare: { value: number };
}

// How far the flames' square reaches, against the ring's radius.
const across = 1.75;

// The ring: rough hewn, with the heat in its cracks fiercer toward the inside.
function buildRing(size: number): TorusGeometry {
  const ring = new TorusGeometry(size + 0.06, 0.11, 12, 96);
  const at = ring.getAttribute("position");
  const uv = ring.getAttribute("uv");
  const colours = new Float32Array(at.count * 4);
  for (let i = 0; i < at.count; i += 1) {
    const x = at.getX(i);
    const y = at.getY(i);
    const far = Math.hypot(x, y);
    const rough =
      1 +
      0.09 * (noise(x * 5 + 20, y * 5 + 20, 3) - 0.5) * (far > size ? 1 : 0.5);
    at.setXYZ(
      i,
      x * rough,
      y * rough,
      at.getZ(i) * (0.85 + 0.5 * noise(x * 6, y * 6, 9)),
    );
    uv.setXY(i, uv.getX(i) * 7, uv.getY(i));
    const tone = 0.7 + 0.4 * noise(x * 8, y * 8, 5);
    colours.set([tone, tone, tone, far < size + 0.06 ? 0.85 : 0.6], i * 4);
  }
  ring.setAttribute("color", new Float32BufferAttribute(colours, 4));
  ring.computeVertexNormals();
  return ring;
}

export function buildPortal(
  group: Group,
  at: Vector3,
  stone: Material,
  turn = Math.PI,
  size = 1.45,
): Portal {
  const time = { value: 0 };
  const flare = { value: 0 };
  const light = (fragmentShader: string): ShaderMaterial =>
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader,
      side: DoubleSide,
      transparent: true,
      uniforms: { across: { value: across }, flare, time },
      vertexShader: portalVertex,
    });
  const side = 2 * across * size;
  const parts = [
    new Mesh(new CircleGeometry(size, 72), light(portalFragment)),
    new Mesh(buildRing(size), stone),
    new Mesh(new PlaneGeometry(side, side), light(wreathFragment)),
  ];
  parts.forEach((part, k) => {
    part.position.copy(at);
    part.rotation.y = turn;
    // The flames burn on the face of the stone toward whoever comes to it.
    if (k === 2) part.translateZ(0.2);
    group.add(part);
  });
  return { flare, time };
}
