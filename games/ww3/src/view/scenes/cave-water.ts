import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
} from "three";

import { scatter } from "../../world/scatter.ts";
import { floorOf } from "./cave-shape.ts";

// Black water lying in the hollows of the floor, with the fires in it.
export function pools(): {
  readonly mesh: InstancedMesh;
  readonly time: { value: number };
} {
  const time = { value: 0 };
  const mesh = new InstancedMesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `varying vec2 vAt; varying vec3 vPlace; uniform float time;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
        float s(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() {
          float edge = length(vAt) + (s(vPlace.xz * 1.6) - 0.5) * 0.7;
          float in2 = 1.0 - smoothstep(0.78, 0.86, edge);
          if (in2 < 0.01) discard;
          vec3 eye = normalize(cameraPosition - vPlace);
          float ring = sin(length(vAt) * 26.0 - time * 3.0) * exp(-length(vAt) * 3.0);
          vec3 n = normalize(vec3((s(vPlace.xz * 2.4 + time * 0.3) - 0.5) * 0.16 + ring * 0.05, 1.0, (s(vPlace.zx * 2.6 - time * 0.24) - 0.5) * 0.16));
          vec3 r = reflect(-eye, n);
          // The torches stand every so often down the way; each lays a long, broken streak of itself on the water.
          float fire = 0.0;
          for (int k = 0; k < 12; k++) {
            vec3 t = vec3((mod(float(k), 2.0) < 0.5 ? 7.6 : -7.6), 5.2, 42.0 + float(k) * 12.4);
            vec3 to = t - vPlace;
            vec2 one = normalize(to.xz), two = normalize(r.xz + 1e-5);
            float side = one.x * two.y - one.y * two.x;
            float up = normalize(to).y - r.y;
            if (dot(one, two) > 0.0) fire += exp(-side * side * 420.0 - up * up * 26.0) / (1.0 + 0.004 * dot(to, to));
          }
          float glance = 0.05 + 0.95 * pow(1.0 - max(dot(n, eye), 0.0), 4.0);
          vec3 c = vec3(0.012, 0.014, 0.02) + vec3(0.16, 0.1, 0.05) * glance + vec3(1.7, 0.62, 0.15) * (1.0 - exp(-fire * 1.3));
          gl_FragColor = vec4(c, in2 * 0.92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      uniforms: { time },
      vertexShader: `varying vec2 vAt; varying vec3 vPlace;
        void main() { vAt = uv * 2.0 - 1.0; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    }),
    13,
  );
  const place = new Object3D();
  for (let n = 0; n < 13; n += 1) {
    const x = (scatter(n, 151) - 0.5) * 7;
    const z = 40 + n * 11.6;
    place.position.set(x, floorOf(x, z) + 0.12, z);
    place.scale.set(3 + scatter(n, 152) * 4, 1, 4 + scatter(n, 153) * 5);
    place.updateMatrix();
    mesh.setMatrixAt(n, place.matrix);
  }
  mesh.frustumCulled = false;
  return { mesh, time };
}

// The daylight falling through the crack in the hall's roof, dust turning in it.
export function shaft(): Mesh {
  return new Mesh(
    new CylinderGeometry(3.4, 11, 46, 32, 1, true),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 vAt; varying vec3 vOut; varying vec3 vEye;
        void main() {
          float facing = pow(abs(dot(normalize(vOut + 1e-5), normalize(vEye))), 1.6);
          float down = smoothstep(0.0, 0.5, vAt.y);
          gl_FragColor = vec4(vec3(0.62, 0.74, 1.0) * facing * down * 0.16, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: DoubleSide,
      transparent: true,
      vertexShader: `varying vec2 vAt; varying vec3 vOut; varying vec3 vEye;
        void main() { vAt = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); vOut = normalMatrix * normal; vEye = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    }),
  );
}
