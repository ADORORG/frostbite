import {
  BackSide,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  type Vector3,
} from "three";

import {
  auroraCode,
  noiseCode,
  grain,
  shaderTime,
  visionDepth,
  wake,
} from "../shaders.ts";
import type { Place } from "./places.ts";
import { placeAt } from "./places.ts";

// The sky: night above, the last of the day along the horizon, stars, far mountains, and the aurora, faint until the player wakes it.
export interface Sky {
  readonly mesh: Mesh<SphereGeometry, ShaderMaterial>;
  readonly show: (place: Place) => void;
  readonly follow: (eye: Vector3) => void;
}

const fragment = (curtains: number): string => `
  uniform float uTime; uniform float uVision; uniform float uWake;
  uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uSun;
  varying vec3 vWay;
  ${noiseCode}
  ${auroraCode(curtains)}
  void main() {
    vec3 way = normalize(vWay);
    float up = max(way.y, 0.0);
    vec3 colour = mix(uHorizon, uZenith, smoothstep(0.0, 0.55, up));
    // The day's last light, low down and round where the sun went.
    float toSun = max(0.0, dot(normalize(way.xz + 0.0001), normalize(uSun.xz)));
    colour = mix(colour, uGlow, exp(-up * 7.0) * (0.25 + 0.65 * toSun * toSun));
    // Stars, each with a twinkle of its own.
    vec2 cell = vec2(atan(way.x, way.z) * 57.29578, way.y * 90.0);
    float seed = hashed(floor(cell));
    float star = step(0.972, seed) * smoothstep(0.42, 0.05, length(fract(cell) - 0.5));
    colour += vec3(0.8, 0.9, 1.0) * star * smoothstep(0.12, 0.5, up) * (0.55 + 0.45 * sin(uTime * 2.0 + seed * 400.0));
    colour += aurora(way, uLow, uHigh) * (0.32 + 0.85 * uWake + 0.7 * uVision);
    // Mountains, far off, snow on their heads.
    // (Told by where the way points and not by its angle, which would leave a seam where the angle starts again.)
    vec2 round = normalize(way.xz + 0.00001);
    float ridge = 0.035 + 0.085 * cloudy(round * 4.6 + 9.0) + 0.018 * noise(round * 31.0 + 40.0);
    float far = smoothstep(ridge + 0.003, ridge - 0.003, way.y);
    float cap = smoothstep(ridge - 0.045, ridge - 0.004, way.y + 0.014 * noise(round * 55.0 + way.y * 80.0));
    vec3 hill = mix(uHorizon * 0.62 + uZenith * 0.25, uHorizon * 0.9 + uGlow * 0.32, cap);
    colour = mix(colour, mix(hill, uHorizon, smoothstep(0.05, 0.0, way.y) * 0.8), far);
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSky(curtains: number): Sky {
  const first = placeAt(0);
  const uniforms = {
    uGlow: { value: first.glow },
    uGrain: grain,
    uHigh: { value: first.auroraHigh },
    uHorizon: { value: first.horizon },
    uLow: { value: first.auroraLow },
    uSun: { value: first.sun },
    uTime: shaderTime,
    uVision: visionDepth,
    uWake: wake,
    uZenith: { value: first.zenith },
  };
  const material = new ShaderMaterial({
    depthWrite: false,
    fragmentShader: fragment(curtains),
    side: BackSide,
    uniforms,
    vertexShader: `
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
  });
  const mesh = new Mesh(new SphereGeometry(150, 32, 20), material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return {
    follow: (eye) => void mesh.position.copy(eye),
    mesh,
    show(place) {
      uniforms.uGlow.value = place.glow;
      uniforms.uHigh.value = place.auroraHigh;
      uniforms.uHorizon.value = place.horizon;
      uniforms.uLow.value = place.auroraLow;
      uniforms.uSun.value = place.sun;
      uniforms.uZenith.value = place.zenith;
    },
  };
}
