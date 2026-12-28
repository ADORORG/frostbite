import {
  AdditiveBlending,
  BackSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  type Vector3,
} from "three";

// The dark out there: stars every way; the sun as it is close to, boiling, spotted, its edge alight and its flames standing off it; and the
// ring that comes off it when the rocket goes in.
const noise = `
float bit(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float soft(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bit(i), bit(i + vec3(1, 0, 0)), f.x), mix(bit(i + vec3(0, 1, 0)), bit(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(bit(i + vec3(0, 0, 1)), bit(i + vec3(1, 0, 1)), f.x), mix(bit(i + vec3(0, 1, 1)), bit(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float many(vec3 p) { float s = 0.0; float a = 0.5; for (int k = 0; k < 5; k += 1) { s += a * soft(p); p = p * 2.03 + 17.1; a *= 0.52; } return s; }`;
const ends = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

export interface LostSky {
  readonly group: Group;
  // The sun where it is and as big as it looks; how far the ring has come (0 to 1); seen from `eye`.
  update(
    time: number,
    sun: Vector3,
    size: number,
    ring: number,
    eye: Vector3,
  ): void;
}

const nearer = 0.42;
export function createLostSky(): LostSky {
  const group = new Group();
  const clock = { value: 0 };
  const wave = { value: 0 };
  const stars = new Mesh(
    new SphereGeometry(390, 32, 20),
    new ShaderMaterial({
      depthWrite: false,
      fog: false,
      fragmentShader: `
varying vec3 vWay; uniform float clock;${noise}
void main() {
  vec3 w = normalize(vWay);
  float band = exp(-pow(abs(dot(w, normalize(vec3(0.4, 0.8, 0.45))) * 2.4), 2.0));
  float drift = many(w * 3.0 + 4.0);
  vec3 colour = vec3(0.002, 0.003, 0.010) + (vec3(0.10, 0.05, 0.22) * drift * drift + vec3(0.02, 0.08, 0.14) * many(w * 5.0)) * band * 0.7;
  for (int k = 0; k < 3; k += 1) {
    vec3 q = w * (70.0 + 75.0 * float(k));
    vec3 cell = floor(q);
    float there = step(0.988 - 0.022 * band, bit(cell));
    colour += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.70), bit(cell + 2.0)) * there * smoothstep(0.30, 0.0, length(fract(q) - 0.5)) * (0.5 + 1.1 * bit(cell + 1.0));
  }
  gl_FragColor = vec4(colour, 1.0);${ends}
}`,
      side: BackSide,
      uniforms: { clock },
      vertexShader:
        "varying vec3 vWay;\nvoid main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  stars.frustumCulled = false;
  stars.renderOrder = -12;
  const sun = new Mesh(
    new SphereGeometry(1, 96, 64),
    new ShaderMaterial({
      fog: false,
      fragmentShader: `
varying vec3 vAt; varying vec3 vFacing; varying vec3 vEye; uniform float clock;${noise}
void main() {
  vec3 w = normalize(vAt);
  vec3 bent = w + 0.10 * vec3(many(w * 4.0 + clock * 0.03), many(w * 4.0 + 9.0 - clock * 0.03), many(w * 4.0 + 19.0));
  float cells = many(bent * 9.0 + clock * 0.05);
  float fine = many(bent * 34.0 - clock * 0.12);
  float veins = 1.0 - abs(2.0 * many(bent * 6.0 - clock * 0.04) - 1.0);
  float spots = smoothstep(0.66, 0.74, many(w * 3.2 + 31.0));
  float face = clamp(dot(normalize(vFacing), normalize(vEye)), 0.0, 1.0);
  float hot = cells * 0.62 + fine * 0.34 + pow(max(veins, 0.0), 9.0) * 0.45 - spots * 0.45;
  vec3 colour = mix(vec3(0.10, 0.008, 0.0), vec3(0.50, 0.085, 0.004), smoothstep(0.24, 0.50, hot));
  colour = mix(colour, vec3(0.92, 0.36, 0.035), smoothstep(0.48, 0.72, hot));
  colour = mix(colour, vec3(1.25, 0.86, 0.36), smoothstep(0.74, 0.98, hot));
  colour *= 0.42 + 0.62 * face;
  colour += vec3(0.95, 0.24, 0.03) * pow(max(1.0 - face, 0.0), 3.4) * 0.9;
  gl_FragColor = vec4(colour * 0.78, 1.0);${ends}
}`,
      uniforms: { clock },
      vertexShader:
        "varying vec3 vAt; varying vec3 vFacing; varying vec3 vEye;\nvoid main() { vAt = position; vec4 e = modelViewMatrix * vec4(position, 1.0); vFacing = normalMatrix * normal; vEye = -e.xyz; gl_Position = projectionMatrix * e; }",
    }),
  );
  sun.frustumCulled = false;
  sun.renderOrder = -10;
  // Round it, facing whoever looks: the glow, and the flames that stand off its edge.
  const crown = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
      fragmentShader: `
varying vec2 vUv; uniform float clock; uniform float wave;${noise}
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * 2.6;
  float r = length(p);
  float a = atan(p.y, p.x);
  float off = r - 1.0;
  float glow = exp(-max(off, 0.0) * 4.2) * 0.34;
  float tongue = many(vec3(cos(a) * 3.0, sin(a) * 3.0, off * 2.5 - clock * 0.16)) ;
  float flames = smoothstep(0.42, 0.86, tongue + 0.30 - off * 1.9) * smoothstep(-0.02, 0.03, off);
  float rays = 0.6 + 0.4 * many(vec3(cos(a) * 7.0, sin(a) * 7.0, clock * 0.08));
  vec3 colour = vec3(1.0, 0.40, 0.08) * glow * rays * step(0.985, r) + vec3(1.0, 0.36, 0.07) * flames * 0.7;
  // The ring: thin, white at its lip, coming out through all of it.
  float at = wave * 2.7;
  float lip = exp(-pow(abs((r - at) * (26.0 - 14.0 * wave)), 2.0)) + 0.35 * smoothstep(at - 0.5, at, r) * step(r, at);
  colour += mix(vec3(1.0, 0.92, 0.75), vec3(0.55, 0.85, 1.0), smoothstep(0.0, 1.0, wave)) * lip * 2.2 * step(0.001, wave) * (1.0 - 0.35 * wave);
  gl_FragColor = vec4(colour * smoothstep(2.6, 2.0, r), 1.0);
}`,
      transparent: true,
      uniforms: { clock, wave },
      vertexShader:
        "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  crown.frustumCulled = false;
  crown.renderOrder = -9;
  group.add(stars, sun, crown);
  return {
    group,
    update(time, at, size, ring, eye) {
      clock.value = time;
      wave.value = ring;
      stars.position.copy(eye);
      sun.visible = size > 0;
      crown.visible = size > 0;
      sun.position.copy(at);
      sun.scale.setScalar(Math.max(0.01, size));
      sun.rotation.y = time * 0.01;
      // Nearer than the sun, and as much smaller, so that all of it is within sight; and as wide as the sun's edge looks from here.
      const far = Math.max(at.distanceTo(eye), size * 1.02);
      const wide = size / Math.sqrt(1 - (size / far) ** 2);
      crown.position.copy(eye).lerp(at, nearer);
      crown.scale.setScalar(Math.max(0.01, wide) * 2.6 * nearer);
      crown.lookAt(eye);
    },
  };
}
