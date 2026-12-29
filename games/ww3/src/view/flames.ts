import {
  AdditiveBlending,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
} from "three";

// Fire with a body: tongues that climb, split and go out at their edges, white at the heart and red at the tips, each always turned to
// whoever looks. All the fires of a place are one drawing.

export interface Fire {
  readonly high: number;
  readonly wide: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Flames {
  readonly mesh: InstancedMesh;
  // `strong`: 0 out, 1 burning, more roaring.
  update(time: number, strong: number): void;
}

export function createFlames(fires: readonly Fire[]): Flames {
  const shape = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const seeds = new Float32Array(fires.length).map((_, n) => 1.7 + n * 2.31);
  shape.setAttribute("seed", new InstancedBufferAttribute(seeds, 1));
  const uniforms = { strong: { value: 1 }, time: { value: 0 } };
  const mesh = new InstancedMesh(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: /* glsl */ `
        varying vec2 at; varying float own; uniform float time; uniform float strong;
        float spot(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(spot(i), spot(i + vec2(1.0, 0.0)), f.x), mix(spot(i + vec2(0.0, 1.0)), spot(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() {
          float up = at.y;
          vec2 p = vec2((at.x - 0.5) * 2.0, up);
          // The higher, the more the air throws it about.
          p.x += (soft(vec2(up * 2.6 - time * 2.1, own * 7.0)) - 0.5) * up * 1.1;
          float lick = soft(vec2(p.x * 3.2 + own, up * 2.4 - time * 2.9)) * 0.62 + soft(vec2(p.x * 7.0 - own, up * 5.0 - time * 4.6)) * 0.38;
          float body = 1.0 - abs(p.x) / (0.62 * pow(max(0.0, 1.0 - up), 0.55) + 0.06);
          float hot = smoothstep(0.0, 0.9, body) * smoothstep(0.0, 0.07, up) * 1.5 - up * 0.72 - (1.0 - lick) * (0.25 + up * 1.35);
          hot = clamp(hot * 0.86 * strong + (strong - 1.0) * 0.4, 0.0, 1.0);
          vec3 fire = mix(vec3(0.75, 0.05, 0.01), vec3(1.0, 0.36, 0.05), smoothstep(0.05, 0.35, hot));
          fire = mix(fire, vec3(1.3, 0.95, 0.4), smoothstep(0.42, 0.9, hot));
          fire = mix(fire, vec3(1.9, 1.7, 1.3), smoothstep(0.88, 1.0, hot) * 0.8);
          gl_FragColor = vec4(fire * 1.5, smoothstep(0.0, 0.3, hot) * 0.92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      uniforms,
      vertexShader: /* glsl */ `
        attribute float seed; varying vec2 at; varying float own;
        void main() {
          at = uv; own = seed;
          vec3 foot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec2 size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
          vec3 out3 = normalize(vec3(cameraPosition.x - foot.x, 0.0, cameraPosition.z - foot.z) + 1e-5);
          vec3 side = vec3(out3.z, 0.0, -out3.x);
          vec3 place = foot + side * position.x * size.x + vec3(0.0, position.y * size.y, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
        }`,
    }),
    fires.length,
  );
  const matrix = new Matrix4();
  fires.forEach(({ high, wide, x, y, z }, n) => {
    mesh.setMatrixAt(n, matrix.makeScale(wide, high, 1).setPosition(x, y, z));
  });
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return {
    mesh,
    update(time, strong) {
      uniforms.time.value = time;
      uniforms.strong.value = strong;
      mesh.visible = strong > 0.01;
    },
  };
}

// How bright a fire's light is now, about 1: never still, never the same as the next one's.
export const flicker = (time: number, n: number): number =>
  1 +
  0.12 * Math.sin(time * 11 + n * 5.1) +
  0.09 * Math.sin(time * 17.3 + n * 2.7) +
  0.07 * Math.sin(time * 5.1 + n);
