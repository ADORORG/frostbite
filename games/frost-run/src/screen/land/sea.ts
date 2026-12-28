import { CircleGeometry, Mesh, ShaderMaterial, Vector2, Vector4 } from "three";

import type { Level } from "../../rules/levels.ts";
import {
  auroraCode,
  noiseCode,
  grain,
  shaderTime,
  visionDepth,
  wake,
} from "../shaders.ts";
import { type Place, placeAt } from "./places.ts";

// What lies round the ice: night water that shows the sky and breaks white along every shore, with rings running out from whatever falls in;
// or, round the Crown, a sea of cloud a long way down. It knows the shores from the rules' own circles.
const shores = 6;
const rings = 6;

export interface Sea {
  readonly mesh: Mesh<CircleGeometry, ShaderMaterial>;
  readonly show: (level: Level, place: Place) => void;
  // Something went in at (x, z), this hard.
  readonly ring: (x: number, z: number, hard: number) => void;
}

const fragment = `
  uniform float uTime; uniform float uVision; uniform float uWake; uniform float uCloud;
  uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uSun;
  uniform vec4 uShore[${String(shores)}]; uniform vec4 uRing[${String(rings)}]; uniform vec2 uFog;
  varying vec3 vAt;
  ${noiseCode}
  ${auroraCode(3)}
  void main() {
    vec2 p = vAt.xz;
    float away = length(cameraPosition - vAt);
    float shore = 99.0;
    for (int k = 0; k < ${String(shores)}; k += 1) shore = min(shore, length(p - uShore[k].xy) - uShore[k].z);
    vec3 colour;
    if (uCloud > 0.5) {
      float billow = cloudy(p * 0.09 + vec2(uTime * 0.03, 0.0)) * 0.7 + cloudy(p * 0.27 - uTime * 0.02) * 0.3;
      float lit = cloudy(p * 0.09 + vec2(uTime * 0.03, 0.0) + 0.22);
      colour = mix(uDeep, uShallow, smoothstep(0.25, 0.75, billow));
      colour += uGlow * 0.55 * clamp((billow - lit) * 3.0 + 0.25, 0.0, 1.0);
      colour += (uLow * 0.35 + uHigh * 0.2) * uWake * smoothstep(0.45, 0.8, billow);
    } else {
      // Two swells crossing, and their slope.
      vec2 a = p * vec2(0.55, 0.95) + vec2(uTime * 0.16, uTime * 0.11);
      vec2 b = p * vec2(1.9, 2.9) - vec2(uTime * 0.27, uTime * 0.19);
      float e = 0.35;
      vec2 slope = vec2(noise(a + vec2(e, 0.0)) - noise(a - vec2(e, 0.0)), noise(a + vec2(0.0, e)) - noise(a - vec2(0.0, e))) * 0.34
        + vec2(noise(b + vec2(e, 0.0)) - noise(b - vec2(e, 0.0)), noise(b + vec2(0.0, e)) - noise(b - vec2(0.0, e))) * 0.26 * smoothstep(60.0, 8.0, away);
      float circle = 0.0;
      for (int k = 0; k < ${String(rings)}; k += 1) {
        float age = uTime - uRing[k].z;
        if (age < 0.0 || age > 2.6) continue;
        float far = length(p - uRing[k].xy);
        float band = exp(-pow(abs(far - age * 2.6) * 3.2, 2.0)) * (1.0 - age / 2.6) * uRing[k].w;
        circle += band;
        slope += normalize(p - uRing[k].xy + 0.001) * band * 0.7;
      }
      vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
      vec3 look = normalize(vAt - cameraPosition);
      vec3 back = reflect(look, normal);
      back.y = abs(back.y) + 0.02;
      float glance = pow(clamp(1.0 - max(0.0, dot(-look, normal)), 0.0, 1.0), 4.0);
      vec3 sky = mix(uHorizon, uDeep * 0.8, smoothstep(0.0, 0.7, back.y)) + aurora(back, uLow, uHigh) * (0.2 + 0.5 * uWake + 0.4 * uVision);
      colour = mix(uDeep, uShallow, smoothstep(3.2, 0.0, shore) * 0.8 + 0.12 * noise(b));
      colour = mix(colour, sky, 0.16 + 0.66 * glance);
      float sun = pow(max(0.0, dot(back, normalize(uSun))), 420.0);
      colour += (uGlow + 0.35) * sun * 1.2;
      // Foam: a line that breathes on every shore, broken up, with another fainter one behind it.
      float breath = 0.22 + 0.10 * sin(uTime * 0.9 + p.x * 0.4 + p.y * 0.5);
      float torn = cloudy(p * 2.6 + uTime * 0.12);
      float foam = smoothstep(breath + 0.32 * torn, 0.0, shore - 0.12);
      foam += 0.45 * smoothstep(0.11, 0.0, abs(shore - 1.0 - 0.45 * sin(uTime * 0.55) - 0.5 * torn));
      colour = mix(colour, vec3(0.86, 0.95, 1.0), clamp(foam + circle * 0.8, 0.0, 0.92));
    }
    colour = mix(colour, uHorizon, smoothstep(uFog.x, uFog.y, away));
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSea(): Sea {
  const first = placeAt(0);
  const shore = Array.from({ length: shores }, () => new Vector4(0, 0, -99, 0));
  const ring = Array.from({ length: rings }, () => new Vector4(0, 0, -99, 0));
  let next = 0;
  const uniforms = {
    uCloud: { value: 0 },
    uDeep: { value: first.deep },
    uFog: { value: new Vector2(20, 80) },
    uGlow: { value: first.glow },
    uGrain: grain,
    uHigh: { value: first.auroraHigh },
    uHorizon: { value: first.horizon },
    uLow: { value: first.auroraLow },
    uRing: { value: ring },
    uShallow: { value: first.shallow },
    uShore: { value: shore },
    uSun: { value: first.sun },
    uTime: shaderTime,
    uVision: visionDepth,
    uWake: wake,
  };
  const mesh = new Mesh(
    new CircleGeometry(140, 48).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      fragmentShader: fragment,
      uniforms,
      vertexShader: `
        varying vec3 vAt;
        void main() {
          vAt = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
        }
      `,
    }),
  );
  return {
    mesh,
    ring(x, z, hard) {
      ring[next % rings]?.set(x, z, shaderTime.value, hard);
      next += 1;
    },
    show(level, place) {
      const plunge = level.drop === "plunge";
      mesh.position.y = plunge ? -7 : -0.55;
      uniforms.uCloud.value = plunge ? 1 : 0;
      shore.forEach((each, k) => {
        const [x, y, r] = level.land[k] ?? [0, 0, -99_000];
        each.set(x / 1000, y / 1000, r / 1000 + 0.3, 0);
      });
      uniforms.uDeep.value = place.deep;
      uniforms.uFog.value.set(...place.fog);
      uniforms.uGlow.value = place.glow;
      uniforms.uHigh.value = place.auroraHigh;
      uniforms.uHorizon.value = place.horizon;
      uniforms.uLow.value = place.auroraLow;
      uniforms.uShallow.value = place.shallow;
      uniforms.uSun.value = place.sun;
    },
  };
}
