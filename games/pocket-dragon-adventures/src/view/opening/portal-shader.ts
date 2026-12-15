// The portal's light: a whirlpool of cyan and white winding in toward a bright eye, streaked by noise that turns with it, brightest at its
// rim and its middle. `flare` (0 to 1) floods it with white as the dragon leaps through.
export const portalVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const portalFragment = /* glsl */ `
  uniform float time;
  uniform float flare;
  varying vec2 vUv;
  float portalHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float portalNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(portalHash(i), portalHash(i + vec2(1.0, 0.0)), f.x),
      mix(portalHash(i + vec2(0.0, 1.0)), portalHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float swirl = a + r * 5.5 - time * 2.4;
    float arms = portalNoise(vec2(swirl * 2.2, r * 3.0 - time * 1.5)) * 0.65 + portalNoise(vec2(swirl * 5.0, r * 9.0)) * 0.35;
    float bands = smoothstep(0.35, 0.95, arms);
    float eye = exp(-r * r * 9.0);
    float rim = smoothstep(0.78, 0.98, r) * smoothstep(1.0, 0.97, r);
    float body = smoothstep(1.0, 0.85, r);
    vec3 deep = vec3(0.02, 0.18, 0.32);
    vec3 cyan = vec3(0.25, 0.92, 1.0);
    vec3 colour = deep * body + cyan * bands * body * (0.4 + r * 0.8) + vec3(0.85, 1.0, 1.0) * (eye * 1.1 + rim * 0.9);
    colour += vec3(1.0) * flare * body;
    gl_FragColor = vec4(colour * (0.56 + 0.06 * sin(time * 9.0)), 1.0);
  }
`;
