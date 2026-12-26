import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import { clock, matter, tall } from "../matter.ts";
import { noise, type Tone } from "../palette.ts";

// The galaxy caught in Mama's and Zora's hair. Between the curls you look into deep space: clouds of violet, rose and blue light with an
// arm of stars across them, set at three depths that slide past each other as the eye moves; and in front, stars that hang among the curls
// and twinkle.

// The clouds, for a place `p` (the middle of the hair at 0, its edge at 1): used by the space behind the curls and by the curls themselves.
export const nebula = `
vec3 nebula_(vec3 p, float t) {
  float a = cloud_(p * 1.7 + vec3(0.0, t * 0.035, 3.0));
  float b = cloud_(p * 2.6 + vec3(11.0, 0.0, -t * 0.03));
  float c = cloud_(p * 1.25 + vec3(23.0, t * 0.02, 0.0));
  vec3 sky = mix(vec3(0.09, 0.025, 0.42), vec3(0.66, 0.07, 0.48), smoothstep(0.42, 0.66, a));
  sky = mix(sky, vec3(0.03, 0.34, 0.86), smoothstep(0.47, 0.7, b));
  sky += vec3(1.0, 0.4, 0.14) * pow(smoothstep(0.5, 0.78, c), 2.0) * 0.55;
  // The arm of the galaxy: a bright band leaning across.
  float arm = dot(p, normalize(vec3(-0.35, 0.86, 0.36))) - 0.16 + 0.22 * (a - 0.5);
  float band = exp(-arm * arm * 13.0);
  return sky * (0.16 + 1.5 * pow(smoothstep(0.28, 0.75, a * 0.6 + b * 0.5), 2.0) + 0.75 * band) + vec3(0.95, 0.75, 0.9) * band * band * 0.12;
}`;

const starField = `
float starsAt_(vec3 p, float often, float t) {
  vec3 q = p * often; vec3 i = floor(q); vec3 f = fract(q) - 0.5;
  float n = hash_(i); vec3 off = vec3(hash_(i + 3.1), hash_(i + 5.7), hash_(i + 9.2)) - 0.5;
  float d = length(f - off * 0.6);
  return step(0.55, n) * smoothstep(0.16 * n, 0.0, d) * (0.55 + 0.45 * sin(t * (1.0 + n * 3.0) + n * 40.0));
}`;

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

// Deep space itself, seen between the curls.
export function deepSpace(
  radii: Vector3,
  tone: Tone,
  keep: (at: Vector3) => boolean,
  lit: { value: number },
): Mesh {
  const look = matter(
    new MeshStandardMaterial({ color: "#050209", roughness: 1 }),
    tone,
    {
      glow: `
  {
    vec3 into = normalize(vInto);
    vec3 p = vRest / spread;
    vec3 far_ = nebula_(p + into * 0.35, savageClock) * 0.5 + nebula_(p + into * 0.05, savageClock) * 0.5;
    float stars = starsAt_(p + into * 0.05, 9.0, savageClock) + starsAt_(p + into * 0.3, 14.0, savageClock) * 0.8 + starsAt_(p + into * 0.6, 21.0, savageClock) * 0.6;
    totalEmissiveRadiance += far_ * (0.05 + 0.13 * lit) + vec3(1.0, 0.95, 0.88) * stars * 0.9;
  }`,
      head: `varying vec3 vInto;\nuniform vec3 spread;\nuniform float lit;\n${nebula}\n${starField}`,
      key: "deep-space",
      move: "vInto = position - (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;",
      uniforms: { lit, spread: { value: radii } },
      vertexHead: "varying vec3 vInto;",
    },
  );
  const made = new Mesh(heartOf(radii, keep), look);
  made.name = "deep space";
  return made;
}

const starTones = [
  [1, 0.96, 0.88],
  [0.72, 0.84, 1],
  [1, 0.76, 0.94],
  [1, 0.83, 0.5],
] as const;

// Stars among the curls: each a spark with four fine rays, breathing at its own pace.
export function hangingStars(
  radii: Vector3,
  count: number,
  size: number,
  keep: (at: Vector3) => boolean,
  seed: number,
  tone: Tone,
): Points {
  const random = noise(seed);
  const at: number[] = [];
  const own: number[] = [];
  const colours: number[] = [];
  const place = new Vector3();
  for (let tries = 0; at.length < count * 3 && tries < count * 20; tries += 1) {
    const high = random() * 2 - 1;
    const turn = random() * Math.PI * 2;
    const flat = Math.sqrt(1 - high * high);
    place
      .set(Math.cos(turn) * flat, high, Math.sin(turn) * flat)
      .multiply(radii)
      .multiplyScalar(0.93 + random() * 0.13);
    if (!keep(place)) continue;
    at.push(place.x, place.y, place.z);
    own.push(random(), 0.35 + random() ** 3 * 1.5);
    colours.push(
      ...(starTones[Math.floor(random() * starTones.length)] ?? starTones[0]),
    );
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("own", new Float32BufferAttribute(own, 2));
  shape.setAttribute("tint", new Float32BufferAttribute(colours, 3));
  const made = new Points(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec3 vTint; varying float vBright; uniform float savageFade;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q);
  float heart = exp(-d * d * 26.0) * 1.6 + exp(-d * 5.0) * 0.28;
  float rays = exp(-abs(q.x) * 26.0) * max(0.0, 1.0 - abs(q.y)) + exp(-abs(q.y) * 26.0) * max(0.0, 1.0 - abs(q.x));
  float light = (heart + rays * 0.55 * vBright) * vBright * smoothstep(1.0, 0.7, d) * savageFade;
  gl_FragColor = vec4(mix(vTint, vec3(1.0), clamp(heart - 0.4, 0.0, 1.0)) * max(light, 1.0), min(light, 1.0));
  #include <colorspace_fragment>
}`,
      transparent: true,
      uniforms: {
        savageClock: clock,
        savageFade: tone.fade ?? { value: 1 },
        size: { value: size },
        tall,
      },
      vertexShader: `attribute vec2 own; attribute vec3 tint; uniform float savageClock; uniform float size; uniform float tall; varying vec3 vTint; varying float vBright;
void main() {
  vTint = tint; vBright = 0.3 + 0.45 * pow(0.5 + 0.5 * sin(savageClock * (0.7 + own.x * 2.2) + own.x * 60.0), 2.0);
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * at;
  gl_PointSize = clamp(size * own.y * projectionMatrix[1][1] * tall / max(0.1, -at.z), 1.0, 0.1 * tall);
}`,
    }),
  );
  made.name = "hair stars";
  return made;
}
