import {
  CustomBlending,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import { treasureClock } from "../treasures/looks.ts";
import { bends, burnFrom, burnt, flightBeats } from "./path.ts";

// The fire it leaves standing on the land: a wall of flame that springs up where its breath has just been, roars, and dies back to a line of
// low tongues, all the way along the way it flew.
export interface Flames {
  readonly group: Group;
  update(s: number): void;
}

const chance = (n: number): number => {
  const v = Math.sin(n * 91.7 + 13.3) * 43758.5453;
  return v - Math.floor(v);
};

export function buildFlames(
  height: (x: number, d: number) => number,
  many: number,
): Flames {
  const group = new Group();
  const front = { value: 0 };
  const long = burnt(flightBeats.spent) - burnFrom;
  const card = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const look = new ShaderMaterial({
    // Laid over one another it hides what is behind it a little, so a long line of it does not burn the picture white.
    blending: CustomBlending,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrc: OneFactor,
    depthWrite: false,
    fog: false,
    fragmentShader: `
varying vec2 vUv; varying float vAge; varying float vSeed; varying float vStrong; uniform float clock;
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit(i), bit(i + vec2(1.0, 0.0)), f.x), mix(bit(i + vec2(0.0, 1.0)), bit(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  if (vAge < 0.0) discard;
  vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
  float t = clock * 1.7 + vSeed * 40.0;
  float lick = soft(vec2(p.x * 2.6 + vSeed * 9.0, p.y * 2.4 - t)) * 0.55 + soft(vec2(p.x * 6.1, p.y * 5.0 - t * 1.7)) * 0.30 + soft(vec2(p.x * 13.0, p.y * 11.0 - t * 2.6)) * 0.15;
  float body = 1.0 - abs(p.x) * (0.9 + 1.5 * p.y) - p.y * 0.92;
  float fire = smoothstep(0.02, 0.52, body + (lick - 0.42) * 1.15) * smoothstep(0.0, 0.20, p.y) * smoothstep(1.0, 0.72, abs(p.x));
  vec3 colour = mix(vec3(0.85, 0.10, 0.012), vec3(1.0, 0.46, 0.06), smoothstep(0.12, 0.5, fire));
  colour = mix(colour, vec3(1.0, 0.78, 0.32), smoothstep(0.62, 1.05, fire * (1.10 - 0.6 * p.y)));
  // Old light in it, at its edges.
  colour += 0.35 * (0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + vSeed * 9.0 + p.y * 3.0)) * smoothstep(0.35, 0.05, fire) * step(0.01, fire);
  gl_FragColor = vec4(colour * fire * 0.72 * vStrong, fire * 0.62 * vStrong);
}`,
    transparent: true,
    uniforms: { clock: treasureClock, front },
    vertexShader: `
attribute float along; attribute float seed;
varying vec2 vUv; varying float vAge; varying float vSeed; varying float vStrong; uniform float front;
void main() {
  vUv = uv; vSeed = seed;
  // Metres since the front of the fire went by.
  vAge = front - along;
  float grown = clamp(vAge / 7.0, 0.0, 1.0);
  float low = mix(1.0, 0.30, smoothstep(40.0, 110.0, vAge));
  vStrong = mix(1.0, 0.55, smoothstep(40.0, 140.0, vAge));
  vec4 foot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float big = length(instanceMatrix[1].xyz);
  vec3 side = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  vec3 spot = foot.xyz + side * position.x * big * 0.82 * (0.5 + 0.5 * grown) + vec3(0.0, position.y * big * grown * grown * (3.0 - 2.0 * grown) * low, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0);
}`,
  });
  const all = new InstancedMesh(card, look, many);
  all.name = "flames";
  all.frustumCulled = false;
  const along = new Float32Array(many);
  const seed = new Float32Array(many);
  const matrix = new Matrix4();
  const spot = new Vector3();
  const turn = new Quaternion();
  const size = new Vector3();
  for (let k = 0; k < many; k += 1) {
    const d = burnFrom + long * ((k + chance(k)) / many);
    const x =
      bends(d) + (chance(k + 31) - 0.5) * 9 * (0.4 + 0.6 * chance(k + 7));
    along[k] = d;
    seed[k] = chance(k + 90);
    const big = 3.2 + 5.4 * chance(k + 55) ** 1.6;
    all.setMatrixAt(
      k,
      matrix.compose(
        spot.set(x, height(x, d) - 0.8, -d),
        turn,
        size.setScalar(big),
      ),
    );
  }
  card.setAttribute("along", new InstancedBufferAttribute(along, 1));
  card.setAttribute("seed", new InstancedBufferAttribute(seed, 1));
  group.add(all);
  return {
    group,
    update(s) {
      front.value = burnt(s);
      // The fire goes on growing up behind the last of it.
      if (s > flightBeats.spent) front.value += (s - flightBeats.spent) * 18;
    },
  };
}
