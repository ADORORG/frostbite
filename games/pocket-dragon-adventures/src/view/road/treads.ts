import {
  BufferGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  type Vector3,
} from "three";

import { treasureClock } from "../treasures/looks.ts";

// The marks the tyres leave: a strip behind each back wheel with the tyre's own chevrons in it, faint in the dust, black where the wheels
// have locked or spun, wet and quickly gone in the rain, and pressed deep in the snow. The oldest are laid again as the newest.
export interface Treads {
  readonly mesh: Mesh;
  // Lays the next bit under wheel \`wheel\` (0 or 1): where, the way across it, how dark (0 to 1) and how far it is snow.
  lay(
    wheel: number,
    at: Vector3,
    across: Vector3,
    dark: number,
    snow: number,
    along: number,
  ): void;
  // The wheel has left the ground.
  lift(wheel: number): void;
}

const most = 340;
const wide = 0.125;
const every = 0.3;

export function createTreads(): Treads {
  const quads = most * 2;
  const position = new Float32BufferAttribute(
    new Float32Array(quads * 12),
    3,
  ).setUsage(DynamicDrawUsage);
  const mark = new Float32BufferAttribute(
    new Float32Array(quads * 16),
    4,
  ).setUsage(DynamicDrawUsage);
  const side = new Float32BufferAttribute(new Float32Array(quads * 4), 1);
  const index: number[] = [];
  for (let q = 0; q < quads; q += 1) {
    side.array.set([-1, 1, -1, 1], q * 4);
    index.push(q * 4, q * 4 + 1, q * 4 + 3, q * 4, q * 4 + 3, q * 4 + 2);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", position);
  shape.setAttribute("mark", mark);
  shape.setAttribute("side", side);
  shape.setIndex(index);
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `
varying vec4 vMark; varying float vSide; uniform float treasureTime;
void main() {
  float old_ = treasureTime - vMark.z;
  float chevron = smoothstep(0.25, 0.42, abs(fract(vMark.x * 5.5 + abs(vSide) * 0.9) - 0.5));
  float groove = smoothstep(0.02, 0.10, abs(abs(vSide) - 0.42));
  float tread = mix(0.45, 1.0, chevron * groove);
  float a = vMark.y * tread * (1.0 - smoothstep(0.86, 1.0, abs(vSide))) * exp(-max(0.0, old_ - 4.0) * 0.12);
  vec3 c = mix(vec3(0.012, 0.010, 0.010), vec3(0.20, 0.25, 0.36), vMark.w);
  gl_FragColor = vec4(c, clamp(a, 0.0, 0.94));
  #include <colorspace_fragment>
}`,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      transparent: true,
      uniforms: { treasureTime: treasureClock },
      vertexShader: `
attribute vec4 mark; attribute float side; varying vec4 vMark; varying float vSide;
void main() { vMark = mark; vSide = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  interface Last {
    readonly left: readonly [number, number, number];
    readonly right: readonly [number, number, number];
    readonly along: number;
    readonly dark: number;
  }
  const last: (Last | null)[] = [null, null];
  const next = [0, 0];
  return {
    lay(wheel, at, across, dark, snow, along) {
      const before = last[wheel] ?? null;
      if (before !== null && Math.abs(along - before.along) < every) return;
      const y = at.y + 0.022;
      const now: Last = {
        along,
        dark,
        left: [at.x - across.x * wide, y, at.z - across.z * wide],
        right: [at.x + across.x * wide, y, at.z + across.z * wide],
      };
      last[wheel] = now;
      if (before === null || Math.abs(along - before.along) > 4) return;
      const q = wheel * most + (next[wheel] ?? 0);
      next[wheel] = ((next[wheel] ?? 0) + 1) % most;
      position.array.set(
        [...before.left, ...before.right, ...now.left, ...now.right],
        q * 12,
      );
      const t = treasureClock.value;
      const row = (one: Last): number[] => [
        one.along,
        one.dark,
        t,
        snow,
        one.along,
        one.dark,
        t,
        snow,
      ];
      mark.array.set([...row(before), ...row(now)], q * 16);
      position.needsUpdate = true;
      mark.needsUpdate = true;
    },
    lift(wheel) {
      last[wheel] = null;
    },
    mesh,
  };
}
