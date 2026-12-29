import { BackSide, CylinderGeometry, Mesh, ShaderMaterial } from "three";

// What stands behind the forest: the glow of the wider fire along the horizon, smoke rolling up through it and closing over the sky, and
// far ranks of trees black against it. One wide drum round the set, drawn before everything and untouched by the fog.
// Tall enough that its top is never seen, even on a phone held upright.
const tall = 240;
const vertex = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  uniform float time;
  uniform float power;
  varying vec2 vAt;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float cloud(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 3.7) * 0.28 + noise(p * 4.3 + 9.1) * 0.22; }
  // A rank of bare trunks and ragged crowns, its feet at the horizon.
  float rank(float x, float y, float many, float tall) {
    float i = floor(x * many);
    float at = fract(x * many) - 0.5 + (hash(vec2(i, 3.0)) - 0.5) * 0.5;
    float high = tall * (0.55 + 0.6 * hash(vec2(i, 7.0)));
    float up = y / high;
    float bent = at + (noise(vec2(y * 22.0, i)) - 0.5) * 0.16;
    float trunk = smoothstep(0.02, 0.0, abs(bent) - 0.075 * (1.0 - 0.75 * up));
    // Bare boughs, reaching up and out from the trunk.
    float reach = abs(bent);
    float bough = abs(fract((y - reach * 0.10) * 26.0 + hash(vec2(i, sign(bent)))) - 0.5);
    float crown = smoothstep(0.17, 0.10, bough + reach * 0.22) * step(0.4, up) * step(reach, 0.42 * (1.15 - up));
    return max(trunk, crown) * step(y, high);
  }
  void main() {
    // Its picture is told in twenty-two metre heights.
    float y = vAt.y * ${(tall / 22).toFixed(4)};
    float smoke = cloud(vec2(vAt.x * 26.0, y * 7.0 - time * 0.16));
    float blaze = exp(-y * 9.0) * (0.6 + 0.6 * cloud(vec2(vAt.x * 40.0 + time * 0.1, y * 12.0 - time * 0.5)));
    vec3 colour = mix(vec3(0.007, 0.006, 0.010), vec3(0.055, 0.022, 0.016), smoke * exp(-y * 2.2));
    colour += vec3(0.62, 0.17, 0.035) * blaze * (0.25 + 0.75 * smoke);
    float far = rank(vAt.x + 0.13, y - 0.02, 84.0, 0.34);
    float mid = rank(vAt.x, y, 52.0, 0.46);
    colour = mix(colour, vec3(0.040, 0.013, 0.008), far * 0.7);
    colour = mix(colour, vec3(0.008, 0.005, 0.005), mid * 0.94);
    gl_FragColor = vec4(colour * power, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface Sky {
  readonly mesh: Mesh;
  readonly time: { value: number };
}

// `power` dims it, for a quieter glade than the forest on fire.
export function buildSky(power = 1): Sky {
  const time = { value: 0 };
  const mesh = new Mesh(
    new CylinderGeometry(24, 24, tall, 48, 1, true).translate(
      0,
      tall / 2 - 0.6,
      -3,
    ),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: fragment,
      side: BackSide,
      uniforms: { power: { value: power }, time },
      vertexShader: vertex,
    }),
  );
  mesh.renderOrder = -10;
  return { mesh, time };
}
