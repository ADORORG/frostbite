import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";

import { outside } from "../daylight.ts";
import { noiseGlsl } from "../noise-glsl.ts";

// The sky over the island: its colours from the horizon up, the sun's disc and glow, clouds drifting and lit from under at sunset, and at
// night the moon and stars. A dome round the camera, drawn behind everything.

export function createSky(): Mesh {
  const dome = new Mesh(
    new SphereGeometry(340, 32, 20),
    new ShaderMaterial({
      depthWrite: false,
      fog: false,
      fragmentShader: /* glsl */ `
        uniform vec3 uHigh; uniform vec3 uLow; uniform vec3 uLight; uniform vec3 uSun; uniform float uNight; uniform float uTime;
        varying vec3 vWay;
        ${noiseGlsl}
        void main() {
          vec3 way = normalize(vWay);
          float up = max(way.y, 0.0);
          vec3 colour = mix(uLow, uHigh, pow(smoothstep(0.0, 0.62, up), 0.62));
          float toSun = max(dot(way, uSun), 0.0);
          vec3 warm = uLight / max(0.6, max(uLight.r, uLight.b));
          float down = smoothstep(-0.2, 0.05, uSun.y);
          colour += warm * (pow(toSun, 6.0) * 0.28 + pow(toSun, 60.0) * 0.5) * down;
          colour += warm * smoothstep(0.9994, 0.9998, toSun) * 9.0 * down;
          // Stars, each with a twinkle of its own, and the moon.
          vec2 spot = vec2(atan(way.z, way.x) * 90.0, asin(clamp(way.y, -1.0, 1.0)) * 120.0);
          vec2 cell = floor(spot);
          float lucky = rnd(cell);
          float far = length(fract(spot) - vec2(0.3 + 0.4 * rnd(cell + 3.1), 0.3 + 0.4 * rnd(cell + 8.7)));
          float star = step(0.985, lucky) * smoothstep(0.16, 0.0, far) * (0.6 + 0.4 * sin(uTime * 2.0 + lucky * 900.0));
          float dark = smoothstep(0.6, 1.0, uNight) * smoothstep(0.02, 0.25, up);
          colour += vec3(0.9, 0.95, 1.0) * star * dark * 1.6;
          vec3 moonWay = normalize(vec3(-0.35, 0.42, -0.6));
          float moon = max(dot(way, moonWay), 0.0);
          float disc = smoothstep(0.9983, 0.9987, moon);
          float seas = 0.75 + 0.25 * noiseOf(way.xy * 90.0);
          colour = mix(colour, vec3(1.0, 0.97, 0.88) * 1.5 * seas, disc * dark);
          colour += vec3(0.5, 0.6, 1.0) * pow(moon, 220.0) * 0.35 * dark;
          // Clouds on a flat sheet high up, thicker toward the sun's side, their undersides taking its colour.
          if (way.y > 0.015) {
            vec2 sheet = way.xz / (way.y + 0.12) * 1.25 + vec2(uTime * 0.004, uTime * 0.0015);
            float thick = cloudy(sheet * 1.3) * 0.7 + cloudy(sheet * 3.7 + 11.0) * 0.3;
            float cover = smoothstep(0.5, 0.78, thick) * smoothstep(0.015, 0.14, way.y);
            vec3 lit = mix(uLow * 0.95 + warm * 0.18 * down, vec3(1.0) * (0.25 + 0.8 * (1.0 - uNight)), 0.4);
            lit = mix(lit, lit * 0.62 + uHigh * 0.12, smoothstep(0.62, 0.92, thick));
            colour = mix(colour, lit * mix(1.0, 0.45, uNight), cover * 0.86);
          }
          gl_FragColor = vec4(colour, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: BackSide,
      uniforms: outside,
      vertexShader: /* glsl */ `
        varying vec3 vWay;
        void main() {
          vWay = position;
          vec4 seen = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
          gl_Position = seen.xyww;
        }`,
    }),
  );
  dome.name = "sky";
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  return dome;
}
