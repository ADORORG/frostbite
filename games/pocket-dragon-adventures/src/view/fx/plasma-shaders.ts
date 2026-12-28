// The nova's shaders: the ring of light that races out across the floor (bright at its leading edge, a fading wash behind it, torn by
// noise so it reads as energy rather than a disc) and the dome of light over the blast (bright at its rim, clear in the middle). `age`
// runs from 0 to 1 over each one's life.
export const shellVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 world = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-world.xyz);
    gl_Position = projectionMatrix * world;
  }
`;

const noise = /* glsl */ `
  float plasmaHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float plasmaNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(plasmaHash(i), plasmaHash(i + vec2(1.0, 0.0)), f.x),
      mix(plasmaHash(i + vec2(0.0, 1.0)), plasmaHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

export const ringFragment = /* glsl */ `
  uniform float age;
  uniform float time;
  varying vec2 vUv;
  ${noise}
  void main() {
    // RingGeometry's uv runs across the ring's square: the distance from the middle is the radius.
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float torn = plasmaNoise(vec2(a * 9.0, time * 6.0)) * 0.5 + plasmaNoise(vec2(a * 23.0, time * 11.0)) * 0.5;
    float edge = smoothstep(0.86, 0.985, r) * smoothstep(1.0, 0.975, r);
    float wash = smoothstep(0.0, 0.95, r) * (1.0 - smoothstep(0.9, 1.0, r)) * 0.35;
    float glow = (edge * (0.7 + torn * 0.6) + wash * torn) * (1.0 - age) * (1.0 - age);
    vec3 colour = mix(vec3(0.12, 0.72, 1.0), vec3(0.85, 1.0, 1.0), edge);
    gl_FragColor = vec4(colour * glow * 1.5, 1.0);
  }
`;

export const shellFragment = /* glsl */ `
  uniform float age;
  uniform float time;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  ${noise}
  void main() {
    float rim = pow(max(1.0 - abs(dot(vNormal, vView)), 0.0), 2.2);
    float streaks = plasmaNoise(vec2(vUv.x * 40.0, vUv.y * 6.0 - time * 8.0));
    float glow = rim * (0.6 + streaks * 0.8) * (1.0 - age) * (1.0 - age);
    gl_FragColor = vec4(vec3(0.3, 0.9, 1.0) * glow * 0.45, 1.0);
  }
`;
