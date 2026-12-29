import { DataTexture, LinearFilter, RedFormat, RepeatWrapping } from "three";

// The numbers every shader of the scene reads, set once a frame: the time, how deep frost vision is, and how far the sky has been woken (the
// share of the round's treasure that has been taken: the more of it, the brighter the aurora, the ice under the snow and the lamps).
export const shaderTime = { value: 0 };
export const visionDepth = { value: 0 };
export const wake = { value: 0 };

// A square of whole numbers that look like chance, and are the same on every machine. Noise is read from it, one look for each point, which a
// phone does many times quicker than working it out.
const across = 256;
function makeGrain(): DataTexture {
  const dots = new Uint8Array(across * across);
  let state = 0x9e3779b9;
  for (let k = 0; k < dots.length; k += 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    dots[k] = state & 255;
  }
  const grain = new DataTexture(dots, across, across, RedFormat);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  grain.magFilter = grain.minFilter = LinearFilter;
  grain.unpackAlignment = 1;
  grain.needsUpdate = true;
  return grain;
}
export const grain = { value: makeGrain() };

export const noiseCode = `
  uniform sampler2D uGrain;
  float hashed(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 f = fract(p);
    return texture2D(uGrain, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / ${across.toFixed(1)}).r;
  }
  float cloudy(vec2 p) {
    return 0.55 * noise(p) + 0.28 * noise(p * 2.07 + 7.1) + 0.17 * noise(p * 4.3 + 19.7);
  }
`;

// The aurora, for whoever looks along \`way\`: curtains hung at several heights, each bent by slow noise and drawn in rays. The sky draws it in
// full, and the sea draws it again, broken by its waves.
export const auroraCode = (curtains: number): string => `
  vec3 aurora(vec3 way, vec3 low, vec3 high) {
    float up = max(way.y, 0.0) + 0.16;
    vec3 light = vec3(0.0);
    for (int k = 0; k < ${String(curtains)}; k += 1) {
      float step = float(k) / ${curtains.toFixed(1)};
      vec2 p = way.xz * (1.25 + step * 0.6) / up;
      float bend = noise(p * 0.55 + vec2(uTime * 0.021, step * 0.35)) * 3.0;
      float fold = abs(sin(p.x * 0.8 + p.y * 0.35 + bend + uTime * 0.05));
      float sheet = max(0.0, 1.0 - fold * 2.6);
      float rays = 0.55 + 0.45 * noise(vec2(p.x * 5.0 + bend * 2.0, step * 2.0 + uTime * 0.25));
      light += mix(low, high, step) * sheet * sheet * rays * (1.0 - step * 0.55);
    }
    return light * ${(3.4 / curtains).toFixed(3)} * smoothstep(0.0, 0.22, way.y);
  }
`;
