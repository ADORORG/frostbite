// The beam-in's shaders (see beam.ts): the falling streaks, the column, the disc with its dashed rings, and the square motes. All of them
// add light (no depth written), so they glow and bloom over whatever is behind them.
export const beamVertex = `
attribute vec4 lane;
uniform float beamTime;
varying vec2 vUv;
varying float vPhase;
void main() {
  vUv = uv;
  vPhase = lane.w;
  vec4 base = modelMatrix * vec4(lane.x, 0.0, lane.y, 1.0);
  vec3 toEye = cameraPosition - base.xyz;
  toEye.y = 0.0;
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(toEye + vec3(0.0001, 0.0, 0.0))));
  float width = lane.z * (0.7 + 0.3 * sin(beamTime * 9.0 + lane.w * 30.0));
  vec3 p = base.xyz + side * position.x * width + vec3(0.0, position.y * 7.0, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

export const beamFragment = `
uniform float beamGlow;
uniform float beamFall;
uniform float beamTime;
uniform vec3 beamCol;
varying vec2 vUv;
varying float vPhase;
void main() {
  float y = vUv.y;
  float fallen = step(1.0 - beamFall * 1.05, y);
  float core = 1.0 - abs(vUv.x - 0.5) * 2.0;
  core *= core;
  float flick = 0.6 + 0.4 * sin(beamTime * 23.0 + vPhase * 40.0 + y * 6.0);
  float fade = smoothstep(0.0, 0.06, y) * (0.3 + 0.7 * (1.0 - y));
  gl_FragColor = vec4(beamCol * core * flick * fade * fallen * beamGlow * 1.5, 1.0);
}`;

export const plainVertex = `
varying vec2 vUv;
varying vec3 vLocal;
varying vec3 vWorldNormal;
varying vec3 vToEye;
void main() {
  vUv = uv;
  vLocal = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vToEye = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const columnFragment = `
uniform float beamGlow;
uniform float beamTime;
uniform vec3 beamCol;
varying vec3 vLocal;
varying vec3 vWorldNormal;
varying vec3 vToEye;
void main() {
  float rim = 1.0 - abs(dot(normalize(vWorldNormal), vToEye));
  float y = vLocal.y / 7.0;
  float scan = 0.75 + 0.25 * sin(vLocal.y * 38.0 - beamTime * 6.0);
  vec3 c = beamCol * (0.015 + rim * rim * 0.09) * (1.0 - y) * smoothstep(0.0, 0.04, y) * scan * beamGlow;
  gl_FragColor = vec4(c, 1.0);
}`;

export const discFragment = `
uniform float beamGlow;
uniform float beamTime;
uniform vec3 beamCol;
varying vec3 vLocal;
void main() {
  float r = length(vLocal.xz);
  float glow = exp(-r * r * 9.0) * 0.7 + exp(-r * 3.0) * 0.1;
  float ang = atan(vLocal.z, vLocal.x);
  float dash = step(0.42, fract(ang * 18.0 / 6.28318 + beamTime * 0.15));
  float ring = smoothstep(0.014, 0.0, abs(r - 0.66)) * dash + smoothstep(0.006, 0.0, abs(r - 0.6)) * 0.6;
  ring += smoothstep(0.004, 0.0, abs(r - 0.46)) * 0.45;
  float ticks = smoothstep(0.022, 0.0, abs(r - 0.53)) * step(0.84, fract(ang * 36.0 / 6.28318 - beamTime * 0.25));
  float fade = smoothstep(1.05, 0.7, r);
  gl_FragColor = vec4(beamCol * (glow + ring * 1.6 + ticks) * fade * beamGlow * 1.1, 1.0);
}`;

export const moteVertex = `
attribute vec4 seed;
uniform float beamTime;
varying vec2 vUv;
varying float vAlpha;
void main() {
  vUv = uv - 0.5;
  float t = beamTime;
  float gather = smoothstep(0.25, 0.9, t);
  float u = max(0.0, t - 1.55);
  float ang = seed.x + t * 0.7 + u * (1.4 + seed.w * 1.6);
  float r = (0.12 + seed.y * 0.34) * (0.75 + 0.25 * gather) + u * (0.32 + seed.y * 0.3);
  float h = seed.z * 1.25 + t * 0.1 + u * (0.45 + seed.z * 0.7) + 0.05 * sin(t * 3.0 + seed.x);
  vec3 centre = (modelMatrix * vec4(cos(ang) * r, h, sin(ang) * r, 1.0)).xyz;
  float size = 0.018 + 0.022 * fract(seed.y * 7.0 + seed.z * 3.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 p = centre + (right * position.x + up * position.y) * size;
  vAlpha = gather * (1.0 - smoothstep(2.4 + seed.w * 0.9, 3.6 + seed.w * 0.4, t)) * (0.6 + 0.4 * sin(t * 9.0 + seed.x * 5.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

export const moteFragment = `
uniform vec3 beamCol;
uniform float beamMotes;
varying vec2 vUv;
varying float vAlpha;
void main() {
  float d = max(abs(vUv.x), abs(vUv.y));
  float core = 1.0 - smoothstep(0.26, 0.32, d);
  float halo = exp(-d * 7.0) * 0.6;
  gl_FragColor = vec4(beamCol * (core * 1.8 + halo) * vAlpha * beamMotes, 1.0);
}`;
