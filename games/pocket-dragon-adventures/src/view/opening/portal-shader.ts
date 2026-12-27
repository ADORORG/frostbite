// The portal's light, kept low enough to look into. Within the ring: a whirlpool of embers and burning threads winding in through dark teal
// water-light to a soft eye; `flare` (0 to 1) warms it to gold as a dragon leaps through. Round the ring: living flames, licking out from
// the stone and up, never the same twice.
const noises = /* glsl */ `
  float portalHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float portalNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(portalHash(i), portalHash(i + vec2(1.0, 0.0)), f.x),
      mix(portalHash(i + vec2(0.0, 1.0)), portalHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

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
  ${noises}
  // One layer of the whirlpool, its noise wound round without a seam.
  float whirl(float a, float r, float wind, float speed, float fine) {
    float turn = a + r * wind - time * speed;
    vec2 round = vec2(cos(turn), sin(turn)) * fine;
    return portalNoise(round + vec2(r * 3.0 + time * 0.5, 7.0)) * 0.6 + portalNoise(round * 2.3 + vec2(3.0, r * 6.0 + time * 0.8)) * 0.4;
  }
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float body = 1.0 - smoothstep(0.9, 1.0, r);
    float slow = whirl(a, r, 5.0, 0.9, 2.2);
    float fast = whirl(a, r, 7.5, 1.5, 3.4);
    float threads = pow(max(smoothstep(0.46, 0.9, fast), 0.0), 2.4);
    float eye = exp(-r * r * 11.0);
    vec3 colour = mix(vec3(0.004, 0.018, 0.026), vec3(0.010, 0.070, 0.085), slow);
    colour += vec3(0.42, 0.075, 0.008) * smoothstep(0.4, 0.85, slow) * (0.15 + 0.85 * r * r);
    colour += vec3(0.80, 0.27, 0.045) * threads * (0.22 + 0.42 * r);
    colour += vec3(0.10, 0.27, 0.27) * eye * (0.75 + 0.25 * sin(time * 1.7));
    colour += vec3(0.86, 0.34, 0.06) * flare * (0.2 + 0.5 * eye + 0.3 * threads);
    gl_FragColor = vec4(colour * body, 1.0);
  }
`;

// The flames, on a square about the ring: `across` is the square's half width over the ring's radius.
export const wreathFragment = /* glsl */ `
  uniform float time;
  uniform float flare;
  uniform float across;
  varying vec2 vUv;
  ${noises}
  void main() {
    vec2 p = (vUv * 2.0 - 1.0) * across;
    float r = length(p);
    if (r < 0.72 || r > across) discard;
    // The air the flames rise through, rippling them sideways more the farther they have come.
    vec2 air = vec2(p.x * 3.4, p.y * 2.6 - time * 1.9);
    float sway = portalNoise(air) - 0.5;
    float lick = portalNoise(air * 2.3 + 5.0) - 0.5;
    float fire = 0.0;
    float back = 0.0;
    // What burns here came off the ring a little way below, and a little way in.
    for (int k = 0; k < 7; k += 1) {
      float far = float(k) / 7.0;
      vec2 from = p - vec2((sway * 0.42 + lick * 0.2) * far, far * (0.46 + 0.44 * portalNoise(vec2(p.x * 2.2 + 3.0, time * 0.7))));
      from *= 1.0 - far * 0.05;
      float ring = 1.0 - smoothstep(0.0, 0.11 * (1.15 - far * 0.75), abs(length(from) - 1.03));
      fire += ring * (1.0 - far) * 0.42;
      back = max(back, ring * (1.0 - far));
    }
    float torn = 0.45 + 0.9 * portalNoise(air * 1.7 + vec2(9.0, -time * 1.3));
    fire = clamp(fire * torn, 0.0, 1.0);
    vec3 colour = mix(vec3(0.34, 0.035, 0.004), vec3(0.92, 0.27, 0.035), smoothstep(0.05, 0.5, fire));
    colour = mix(colour, vec3(1.0, 0.64, 0.2), smoothstep(0.5, 0.95, fire));
    gl_FragColor = vec4(colour * smoothstep(0.04, 0.45, fire) * (0.74 + 0.25 * flare) * (0.35 + 0.65 * back), 1.0);
  }
`;

// A low hedge of the same flames, on an upright band: `span` is its length in metres; it stands 1 metre of its own height tall.
export const hedgeFragment = /* glsl */ `
  uniform float time;
  uniform float span;
  varying vec2 vUv;
  ${noises}
  // Noise along the band that meets itself where the band closes.
  float along(float x, float y, float fine) {
    float a = x * 6.2831853;
    float r = span * fine / 6.2831853;
    return portalNoise(vec2(cos(a), sin(a)) * r + vec2(0.0, 11.0) + vec2(y, y * 0.7));
  }
  void main() {
    float up = vUv.y;
    float tongues = along(vUv.x + 0.0012 * sin(time * 3.0 + up * 5.0), time * 0.9, 5.0);
    float clumps = along(vUv.x, time * 0.25, 1.3);
// Never no height at all: a flame of none would fill the whole band.
    float tall = max(0.07, 0.16 + 0.95 * clumps * clumps + 0.5 * (tongues - 0.4));
    float torn = along(vUv.x + 0.004 * (tongues - 0.5) * up, up * 1.6 - time * 1.9, 8.0);
    float wisps = along(vUv.x - 0.003 * (torn - 0.5), up * 3.1 - time * 2.7, 17.0);
    float fire = (1.0 - smoothstep(tall * 0.05, tall, up + (torn - 0.5) * 0.5 + (wisps - 0.5) * 0.24)) * smoothstep(0.0, 0.1, up);
    // Darker hollows drifting up through it, so it is never one flat sheet.
    fire *= 0.35 + 0.95 * smoothstep(0.2, 0.75, torn * 0.6 + wisps * 0.5);
    vec3 colour = mix(vec3(0.34, 0.030, 0.003), vec3(0.86, 0.21, 0.022), smoothstep(0.08, 0.6, fire));
    colour = mix(colour, vec3(1.0, 0.52, 0.12), smoothstep(0.62, 1.1, fire));
    gl_FragColor = vec4(colour * smoothstep(0.0, 0.6, fire) * 0.62, 1.0);
  }
`;
