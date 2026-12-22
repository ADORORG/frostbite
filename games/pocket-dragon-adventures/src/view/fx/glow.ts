import {
  AdditiveBlending,
  NormalBlending,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Vector3,
} from "three";

// Glowing billboards: flames, sparks, embers, motes and the fire's breath, all drawn as soft quads that always face the camera, added onto
// the picture so they glow (and bloom). One mesh holds a whole pool of them, so a thousand sparks cost one draw. Each has a place, a size,
// a colour with its strength, and a kind: 0 a soft round glow, 1 a flame tongue that licks upward.
const vertex = /* glsl */ `
  attribute vec4 spot;
  attribute vec4 tint;
  attribute float kind;
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vKind;
  varying float vSeed;
  void main() {
    vUv = uv;
    vTint = tint;
    vKind = kind;
    vSeed = fract(spot.x * 13.1 + spot.z * 7.7);
    vec4 centre = modelViewMatrix * vec4(spot.xyz, 1.0);
    centre.xy += position.xy * spot.w;
    gl_Position = projectionMatrix * centre;
  }
`;

const fragment = /* glsl */ `
  uniform float time;
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vKind;
  varying float vSeed;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float a;
    if (vKind < 0.5) {
      a = smoothstep(1.0, 0.0, length(p));
      a *= a;
    } else {
      float t = time * 2.6 + vSeed * 17.0;
      float n = noise(vec2(p.x * 2.5, p.y * 2.0 - t)) * 0.6 + noise(vec2(p.x * 5.0, p.y * 4.0 - t * 1.7)) * 0.4;
      // A teardrop: narrow at its foot, widest a third of the way up, drawn out to a point.
      float foot = smoothstep(-1.0, -0.35, p.y);
      float width = ((1.0 - (p.y + 1.0) * 0.5) * 0.9 + 0.1) * (0.22 + 0.78 * foot);
      float body = smoothstep(width, width * 0.2, abs(p.x + (n - 0.5) * 0.5 * (p.y + 1.0)));
      float height = smoothstep(1.0, -0.2, p.y + n * 0.7) * smoothstep(-1.0, -0.5, p.y);
      a = body * height;
      vec3 hot = mix(vTint.rgb, vec3(1.0, 0.8, 0.42), smoothstep(0.6, 1.0, a) * 0.5 * (1.0 - (p.y + 1.0) * 0.4));
      gl_FragColor = vec4(hot * a * vTint.a, 1.0);
      return;
    }
    #ifdef SMOKE
      gl_FragColor = vec4(vTint.rgb, a * vTint.a);
    #else
      gl_FragColor = vec4(vTint.rgb * a * vTint.a, 1.0);
    #endif
  }
`;

export interface Glows {
  readonly mesh: Mesh;
  // Sets one glow (index from 0 to the pool's size); `strength` 0 hides it.
  set(
    index: number,
    at: Vector3,
    size: number,
    colour: Color,
    strength: number,
    kind: 0 | 1,
  ): void;
  // Hides every glow from `from` on.
  clearFrom(from: number): void;
  // Sends the changes to the graphics and moves the flames on.
  commit(time: number): void;
  readonly size: number;
}

// `smoke` makes the pool darken and veil what is behind it (dust, smoke) instead of adding light.
export function createGlows(size: number, smoke = false): Glows {
  const base = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute("position", base.getAttribute("position"));
  geometry.setAttribute("uv", base.getAttribute("uv"));
  const spots = new InstancedBufferAttribute(
    new Float32Array(size * 4),
    4,
  ).setUsage(DynamicDrawUsage);
  const tints = new InstancedBufferAttribute(
    new Float32Array(size * 4),
    4,
  ).setUsage(DynamicDrawUsage);
  const kinds = new InstancedBufferAttribute(
    new Float32Array(size),
    1,
  ).setUsage(DynamicDrawUsage);
  geometry.setAttribute("spot", spots);
  geometry.setAttribute("tint", tints);
  geometry.setAttribute("kind", kinds);
  geometry.instanceCount = size;
  const material = new ShaderMaterial({
    blending: smoke ? NormalBlending : AdditiveBlending,
    defines: smoke ? { SMOKE: "" } : {},
    depthWrite: false,
    fragmentShader: fragment,
    transparent: true,
    uniforms: { time: { value: 0 } },
    vertexShader: vertex,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = smoke ? 9 : 10;
  return {
    clearFrom(from) {
      for (let i = from; i < size; i += 1) spots.setW(i, 0);
    },
    commit(time) {
      const uniform = material.uniforms.time;
      if (uniform !== undefined) uniform.value = time;
      spots.needsUpdate = true;
      tints.needsUpdate = true;
      kinds.needsUpdate = true;
    },
    mesh,
    set(index, at, scale, colour, strength, kind) {
      if (index < 0 || index >= size) return;
      spots.setXYZW(index, at.x, at.y, at.z, strength > 0 ? scale : 0);
      tints.setXYZW(index, colour.r, colour.g, colour.b, strength);
      kinds.setX(index, kind);
    },
    size,
  };
}
