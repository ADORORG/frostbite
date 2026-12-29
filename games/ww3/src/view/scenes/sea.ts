import { type DataTexture, Mesh, PlaneGeometry, ShaderMaterial } from "three";

import { seaLevel, sheet } from "../../world/land.ts";
import { outside } from "../daylight.ts";
import { noiseGlsl } from "../noise-glsl.ts";

// The sea all round: clear and pale over the sand, deep blue further out, waves that run in and break white along the beach, the sky in it
// and the sun or the moon glittering across it.

export function createSea(land: DataTexture): Mesh {
  const wide = sheet.across * sheet.step + sheet.step;
  const long = sheet.deep * sheet.step + sheet.step;
  const made = new Mesh(
    new PlaneGeometry(1_600, 1_600),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: /* glsl */ `
        uniform sampler2D uLand;
        uniform vec3 uHigh; uniform vec3 uLow; uniform vec3 uLight; uniform vec3 uSun; uniform float uNight; uniform float uTime;
        varying vec3 vPlace;
        varying vec3 vWorld;
        ${noiseGlsl}
        float swellAt(vec2 p) {
          return noiseOf(p * 0.32 + vec2(uTime * 0.32, uTime * 0.2)) * 0.6
            + noiseOf(p * 0.9 - vec2(uTime * 0.5, -uTime * 0.28)) * 0.28
            + noiseOf(p * 2.7 + vec2(uTime * 0.9, uTime * 0.7)) * 0.12;
        }
        void main() {
          vec2 p = vPlace.xz;
          vec2 at = (p - vec2(${(sheet.x - 1).toFixed(1)}, ${(sheet.z - 1).toFixed(1)})) / vec2(${wide.toFixed(1)}, ${long.toFixed(1)});
          bool known = at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0;
          float floorAt = known ? texture2D(uLand, at).r : -2.6;
          float wash = 0.09 * sin(uTime * 0.7 + p.x * 0.09 + p.y * 0.07);
          float deep = ${seaLevel.toFixed(2)} + wash - floorAt;
          if (deep < 0.0) discard;
          vec3 toEye = cameraPosition - vWorld;
          float far = length(toEye);
          toEye /= far;
          float e = 0.12 + far * 0.004;
          float h = swellAt(p);
          float calm = 1.0 / (1.0 + far * 0.012);
          vec3 n = normalize(vec3((h - swellAt(p + vec2(e, 0.0))) / e * 0.62 * calm, 1.0, (h - swellAt(p + vec2(0.0, e))) / e * 0.62 * calm));
          float facing = max(dot(n, toEye), 0.0);
          float glance = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
          vec3 bounced = reflect(-toEye, n);
          vec3 sky = mix(uLow, uHigh, pow(clamp(bounced.y, 0.0, 1.0), 0.55));
          float day = 1.0 - uNight * 0.86;
          vec3 body = mix(vec3(0.1, 0.42, 0.42), vec3(0.008, 0.06, 0.13), smoothstep(0.1, 2.0, deep)) * day * (0.35 + 0.5 * uLight.g);
          body = mix(body, vec3(0.01, 0.025, 0.06), uNight * 0.6);
          vec3 colour = mix(body, sky * 0.92, glance);
          vec3 lamp = uSun.y > 0.03 ? uSun : normalize(vec3(-0.35, 0.42, -0.6));
          float glitter = pow(max(dot(bounced, lamp), 0.0), 260.0) * 7.0 + pow(max(dot(bounced, lamp), 0.0), 28.0) * 0.22;
          colour += uLight * glitter * (uSun.y > 0.03 ? 1.0 : 0.6);
          // White water: along the edge, and in lines running in over the shallows.
          float lace = cloudy(p * 1.7 + vec2(uTime * 0.12, 0.0));
          float edge = 1.0 - smoothstep(0.0, 0.16, deep);
          float run = sin(deep * 7.0 + uTime * 0.9 + noiseOf(p * 0.12) * 5.0);
          float rolling = smoothstep(0.93, 1.0, run) * (1.0 - smoothstep(0.25, 1.35, deep));
          float white = clamp(max(edge * smoothstep(0.24, 0.55, lace), rolling * smoothstep(0.4, 0.62, lace)), 0.0, 1.0);
          colour = mix(colour, vec3(0.86, 0.9, 0.92) * (0.25 + 0.3 * uLight.g + 0.25 * day), white * 0.85);
          float alpha = mix(0.32, 0.97, smoothstep(0.0, 1.5, deep));
          alpha = clamp(max(alpha, max(glance, white)), 0.0, 1.0) * smoothstep(0.0, 0.05, deep);
          colour = mix(colour, mix(uLow, uHigh, 0.35), 1.0 - exp(-far * far * 0.0000045));
          gl_FragColor = vec4(colour, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      uniforms: { ...outside, uLand: { value: land } },
      vertexShader: /* glsl */ `
        varying vec3 vPlace;
        varying vec3 vWorld;
        void main() {
          vPlace = position;
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
    }),
  );
  made.geometry.rotateX(-Math.PI / 2);
  made.geometry.translate(0, seaLevel, 0);
  made.name = "sea";
  made.frustumCulled = false;
  made.renderOrder = 1;
  return made;
}
