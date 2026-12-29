import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector3,
} from "three";

import { paintedTexture } from "../canvas.ts";
import { cut, glyphCount } from "./glyphs.ts";

// The parts of the great hologram (`hologram.ts`): the symbol as a solid body of light, the bars of the hypercube round it, the lightning
// that crawls over it and down to the floor, and the wheel of signs it rises from.

// The symbol with a body: many thin slices of it, one behind another, hot at the front and burning away at the edges, with lines of light
// running down it and tears going across it as it changes.
export interface Body {
  readonly mesh: InstancedMesh;
  readonly uniforms: {
    readonly uFace: { value: Texture | null };
    readonly uGlitch: { value: number };
    readonly uHeat: { value: number };
    readonly uShown: { value: number };
    readonly uTime: { value: number };
  };
}

const slices = 22;
export function createBody(): Body {
  const shape = new PlaneGeometry(1, 1, 24, 24);
  const depth = new Float32Array(slices).map((_, n) => n / (slices - 1));
  shape.setAttribute("slice", new InstancedBufferAttribute(depth, 1));
  const uniforms = {
    uFace: { value: null as Texture | null },
    uGlitch: { value: 0 },
    uHeat: { value: 0 },
    uShown: { value: 1 },
    uTime: { value: 0 },
  };
  const mesh = new InstancedMesh(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: /* glsl */ `
        varying vec2 at; varying float back; uniform sampler2D uFace; uniform float uTime; uniform float uGlitch; uniform float uShown; uniform float uHeat;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() {
          // Torn sideways in bands as it changes.
          float band = floor(at.y * 22.0);
          vec2 p = at + vec2((h(vec2(band, floor(uTime * 24.0))) - 0.5) * uGlitch * 0.35, 0.0);
          // Its edges burn: eaten at by fire that climbs it.
          float burn = n(vec2(p.x * 9.0, p.y * 9.0 - uTime * 2.4) + back * 3.0) * 0.6 + n(vec2(p.x * 21.0, p.y * 21.0 - uTime * 4.2)) * 0.4;
          vec2 wobble = vec2(n(p * 6.0 + uTime * 0.8) - 0.5, n(p * 6.0 - uTime * 0.9) - 0.5) * (0.012 + 0.03 * uHeat);
          vec2 face = texture2D(uFace, p + wobble).rg;
          float body = smoothstep(0.32, 0.6, face.r);
          float rim = smoothstep(0.04, 0.4, face.g + (burn - 0.5) * 0.5) - body * 0.6;
          float line = 0.72 + 0.28 * sin(at.y * 210.0 - uTime * 9.0);
          float front = 1.0 - back;
          vec3 heart = mix(vec3(0.5, 0.95, 1.0), vec3(0.72, 1.0, 0.98), pow(max(0.0, front), 6.0));
          heart = mix(heart, vec3(1.6, 0.85, 0.3), uHeat * 0.7);
          vec3 flame = mix(vec3(0.1, 0.55, 1.0), vec3(1.0, 0.35, 0.75), burn);
          flame = mix(flame, vec3(1.5, 0.45, 0.08), uHeat * 0.8);
          float veil = 0.007 + 0.993 * pow(max(0.0, front), 14.0);
          vec3 lit = heart * body * veil * 0.42 * line + flame * max(rim, 0.0) * (0.002 + 0.05 * pow(max(0.0, front), 9.0)) * (0.6 + burn);
          gl_FragColor = vec4(lit * uShown, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: DoubleSide,
      transparent: true,
      uniforms,
      vertexShader: /* glsl */ `
        attribute float slice; varying vec2 at; varying float back; uniform float uHeat; uniform float uTime;
        void main() {
          at = uv; back = 1.0 - slice;
          // Swelled out in the middle, toward whoever looks.
          float dome = pow(max(0.0, 1.0 - length(position.xy) * 1.7), 1.4);
          vec3 p = vec3(position.xy * (0.9 + 0.1 * slice), (slice - 0.5) * 0.32 + dome * slice * (0.2 + uHeat * 0.35));
          p.xy += 0.004 * vec2(sin(uTime * 5.0 + position.y * 20.0), cos(uTime * 4.0 + position.x * 18.0));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
    }),
    slices,
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, uniforms };
}

// A symbol's face: crisp in red, and spread soft round itself in green for the fire to eat.
const faces = new Map<number, Texture | null>();
export function faceOf(symbol: number): Texture | null {
  const known = faces.get(symbol);
  if (known !== undefined) return known;
  const made = paintedTexture(384, 384, (ink, size) => {
    ink.fillStyle = "#000000";
    ink.fillRect(0, 0, size, size);
    ink.globalCompositeOperation = "lighter";
    for (const [wide, green] of [
      [26, 22],
      [21, 30],
      [16, 44],
      [12, 60],
    ] as const)
      cut(
        ink,
        symbol,
        size / 2,
        size / 2,
        size * 0.68,
        `rgb(0, ${String(green)}, 0)`,
        wide,
      );
    cut(ink, symbol, size / 2, size / 2, size * 0.68, "#ff0000", 7.5);
  });
  if (made !== null) made.colorSpace = "";
  faces.set(symbol, made);
  return made;
}

const light = (colour: string, opacity: number): MeshBasicMaterial =>
  new MeshBasicMaterial({
    blending: AdditiveBlending,
    color: colour,
    depthWrite: false,
    fog: false,
    opacity,
    side: DoubleSide,
    transparent: true,
  });

// Bars of light between points: each a thin rod laid from one to the other.
export interface Bars {
  readonly mesh: InstancedMesh<CylinderGeometry, MeshBasicMaterial>;
  lay(at: number, from: Vector3, to: Vector3, thick: number): void;
  done(): void;
}
export function createBars(many: number, colour: string): Bars {
  const mesh = new InstancedMesh(
    new CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2),
    light(colour, 0.8),
    many,
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  const place = new Object3D();
  return {
    done() {
      mesh.instanceMatrix.needsUpdate = true;
    },
    lay(at, from, to, thick) {
      place.position.copy(from).lerp(to, 0.5);
      place.lookAt(to);
      place.scale.set(thick, thick, from.distanceTo(to));
      place.updateMatrix();
      mesh.setMatrixAt(at, place.matrix);
    },
    mesh,
  };
}

// Lightning from one place to another: a ribbon that jumps to a new path many times a second.
const joints = 15;
export interface Lightning {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  strike(
    at: number,
    from: Vector3,
    to: Vector3,
    wild: number,
    seed: number,
    wide: number,
  ): void;
  done(): void;
}
export function createLightning(many: number, colour: string): Lightning {
  const places = new Float32Array(many * joints * 2 * 3);
  const order: number[] = [];
  for (let bolt = 0; bolt < many; bolt += 1)
    for (let k = 0; k < joints - 1; k += 1) {
      const a = (bolt * joints + k) * 2;
      order.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(places, 3));
  shape.setIndex(order);
  const mesh = new Mesh(shape, light(colour, 1));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  const at = new Vector3();
  const roll = (n: number): number => {
    const v = Math.sin(n * 12.9898) * 43_758.5453;
    return v - Math.floor(v) - 0.5;
  };
  return {
    done() {
      shape.getAttribute("position").needsUpdate = true;
    },
    mesh,
    strike(bolt, from, to, wild, seed, wide) {
      for (let k = 0; k < joints; k += 1) {
        const t = k / (joints - 1);
        const off = Math.sin(t * Math.PI) * wild;
        at.copy(from).lerp(to, t);
        at.x += roll(seed + k * 3.7) * off;
        at.y += roll(seed + k * 5.3 + 9) * off * 0.7;
        at.z += roll(seed + k * 7.1 + 4) * off;
        const half = wide * (1 - t * 0.6) * 0.5;
        const base = (bolt * joints + k) * 6;
        places.set(
          [at.x - half, at.y, at.z, at.x + half, at.y + half * 0.5, at.z],
          base,
        );
      }
    },
  };
}

// The wheel on the floor the hologram rises from: all the signs in a ring, turning.
export function signWheel(
  colour: string,
): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const paint = light(colour, 0.9);
  paint.map = paintedTexture(1024, 1024, (ink, size) => {
    ink.clearRect(0, 0, size, size);
    const middle = size / 2;
    ink.strokeStyle = "#ffffff";
    for (const [far, wide] of [
      [500, 5],
      [470, 2],
      [372, 3],
      [230, 5],
      [215, 2],
    ] as const) {
      ink.lineWidth = wide;
      ink.beginPath();
      ink.arc(middle, middle, far, 0, Math.PI * 2);
      ink.stroke();
    }
    for (let n = 0; n < glyphCount; n += 1) {
      const a = (n / glyphCount) * Math.PI * 2;
      cut(
        ink,
        n,
        middle + Math.cos(a) * 421,
        middle + Math.sin(a) * 421,
        74,
        "#ffffff",
        8,
      );
    }
    ink.lineWidth = 2;
    for (let n = 0; n < 7; n += 1) {
      const a = (n / 7) * Math.PI * 2;
      const b = ((n + 3) / 7) * Math.PI * 2;
      ink.beginPath();
      ink.moveTo(middle + Math.cos(a) * 368, middle + Math.sin(a) * 368);
      ink.lineTo(middle + Math.cos(b) * 368, middle + Math.sin(b) * 368);
      ink.stroke();
    }
  });
  const made = new Mesh(new PlaneGeometry(1, 1), paint);
  made.rotation.x = -Math.PI / 2;
  made.renderOrder = 4;
  return made;
}
