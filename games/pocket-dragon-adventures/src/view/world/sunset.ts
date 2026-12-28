import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";

// The sky over the savanna as the sun goes down: gold along the horizon round a low red sun, rose and then violet overhead, long torn
// clouds lit from beneath, the first stars, and far flat-topped hills one behind another in the haze.
const vertexShader = `
varying vec3 vWay;
void main() {
  vWay = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const fragmentShader = `
varying vec3 vWay;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 3.7) * 0.26 + noise(p * 4.3 + 9.1) * 0.15 + noise(p * 8.9 + 1.3) * 0.09; }
// How high the hills stand along the horizon, rank by rank: flat tops with steep, broken sides.
float hills(float round, float rank) {
  float n = noise(vec2(round * (5.0 + rank * 3.0) + rank * 17.0, rank));
  float mesa = smoothstep(0.44, 0.52, n) * 0.6 + smoothstep(0.62, 0.68, n) * 0.4;
  return (0.030 + 0.055 * mesa + 0.010 * noise(vec2(round * 60.0, rank * 5.0))) * (1.25 - 0.3 * rank);
}
void main() {
  vec3 way = normalize(vWay);
  float up = way.y;
  // The sun is low in the west, past the incubator.
  vec3 sunward = normalize(vec3(-0.93, 0.095, 0.30));
  float toSun = max(0.0, dot(way, sunward));
  vec3 colour = mix(vec3(1.0, 0.46, 0.15), vec3(0.78, 0.27, 0.27), smoothstep(0.0, 0.17, up));
  colour = mix(colour, vec3(0.30, 0.14, 0.32), smoothstep(0.12, 0.42, up));
  colour = mix(colour, vec3(0.055, 0.045, 0.16), smoothstep(0.36, 0.95, up));
  colour += vec3(1.0, 0.42, 0.10) * pow(max(toSun, 0.0), 7.0) * 0.55 * (1.0 - smoothstep(0.0, 0.5, up));
  // Clouds in long streaks, flattening toward the horizon; their undersides burn.
  float round = atan(way.z, way.x);
  vec2 sheet = way.xz / (up + 0.16);
  float torn = cloud(sheet * vec2(1.1, 2.6) + vec2(3.0, 0.0));
  float body = smoothstep(0.50, 0.74, torn) * smoothstep(0.02, 0.16, up);
  float under = smoothstep(0.50, 0.60, torn) - smoothstep(0.60, 0.80, torn);
  vec3 lit = mix(vec3(0.42, 0.15, 0.22), vec3(1.25, 0.48, 0.20), clamp(under * 0.9 + pow(max(toSun, 0.0), 3.0) * 0.5, 0.0, 1.0));
  colour = mix(colour, lit, body * 0.8 * (1.0 - 0.5 * smoothstep(0.4, 1.0, up)));
  // The sun itself, and stars where it is dark enough.
  float disc = smoothstep(0.99935, 0.99965, toSun);
  colour = mix(colour, vec3(3.2, 1.5, 0.5), disc);
  vec2 cell = vec2(round * 60.0, up * 70.0);
  float star = step(0.985, hash(floor(cell))) * smoothstep(0.32, 0.0, length(fract(cell) - 0.5));
  colour += star * smoothstep(0.42, 0.8, up) * (1.0 - body) * 0.7;
  // The hills, bluer and paler the farther off.
  float turn = round / 6.2832;
  for (int k = 0; k < 3; k += 1) {
    float rank = float(k);
    float high = hills(abs(turn), 2.0 - rank) - 0.012 * rank;
    vec3 haze = mix(vec3(0.62, 0.27, 0.24), vec3(0.17, 0.065, 0.075), rank / 2.0);
    haze += vec3(0.5, 0.19, 0.05) * pow(max(toSun, 0.0), 6.0) * (1.0 - rank * 0.35);
    colour = mix(colour, haze, 1.0 - smoothstep(high - 0.0015, high + 0.0015, up));
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function sunsetSky(): Mesh {
  const mesh = new Mesh(
    new SphereGeometry(90, 32, 20),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader,
      side: BackSide,
      vertexShader,
    }),
  );
  mesh.renderOrder = -10;
  return mesh;
}
