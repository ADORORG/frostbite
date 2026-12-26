import {
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";

import { createFlame } from "../fx/flame.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { neon } from "../world/eggs.ts";
import type { Elder } from "./elder.ts";

// The ancient dragon's fire: a jet as long as a bus from between its jaws, with old light in every colour torn off its edges; and where it
// meets the floor it splashes, throws sparks and smoke, and leaves the plates scorched, red-hot cracks running through them as they cool.
export interface ElderBreath {
  readonly group: Group;
  // How hard it breathes (0 for not at all); returns the glows after its own.
  update(
    much: number,
    time: number,
    dt: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
    fire: Particles,
    dust: Particles,
  ): number;
}

const colours = neon.map(([r, g, b]) => new Color().setRGB(r, g, b, "srgb"));
const white = new Color("#fff6e0");
const marks = 40;
// So many times the little dragon's own flame, and how far that goes.
const big = 4.6;
const reach = 13;
const smoke = {
  ...sprays.dust,
  from: new Color("#3b2f2a"),
  grow: 2.2,
  life: 2.4,
  rise: 1.5,
  size: 1.1,
  strength: 0.4,
};

function scorches(): InstancedMesh<PlaneGeometry, ShaderMaterial> {
  const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  flat.setAttribute(
    "born",
    new InstancedBufferAttribute(new Float32Array(marks).fill(-999), 1),
  );
  const mesh = new InstancedMesh(
    flat,
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `
varying vec2 vUv; varying float vAge; varying float vSeed;
float sBit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float sSoft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sBit(i), sBit(i + vec2(1.0, 0.0)), f.x), mix(sBit(i + vec2(0.0, 1.0)), sBit(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  if (vAge < 0.0 || vAge > 26.0) discard;
  vec2 p = vUv * 2.0 - 1.0;
  float rough = sSoft(p * 3.0 + vSeed) * 0.6 + sSoft(p * 8.0 + vSeed) * 0.4;
  float spot = smoothstep(1.0, 0.35, length(p) + (rough - 0.5) * 0.7);
  float crack = smoothstep(0.10, 0.0, abs(sSoft(p * 5.0 + vSeed * 3.0) - 0.5)) + 0.7 * smoothstep(0.08, 0.0, abs(sSoft(p * 11.0 - vSeed) - 0.5));
  float hot = exp(-vAge * 0.42);
  vec3 ember = mix(vec3(0.55, 0.03, 0.0), vec3(1.6, 0.52, 0.08), hot);
  vec3 colour = vec3(0.012, 0.009, 0.008) + ember * hot * (crack + 0.5 * hot * hot) * spot;
  gl_FragColor = vec4(colour, spot * 0.88 * smoothstep(26.0, 16.0, vAge));
}`,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      transparent: true,
      uniforms: { clock: { value: 0 } },
      vertexShader: `
attribute float born; varying vec2 vUv; varying float vAge; varying float vSeed; uniform float clock;
void main() {
  vUv = uv; vAge = clock - born; vSeed = fract(born * 7.31) * 40.0;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
}`,
    }),
    marks,
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

export function createElderBreath(elder: Elder): ElderBreath {
  const group = new Group();
  const jet = createFlame();
  jet.mesh.scale.setScalar(big);
  const burnt = scorches();
  const bornAt = burnt.geometry.getAttribute("born");
  group.add(jet.mesh, burnt);
  const mouth = new Vector3();
  const way = new Vector3();
  const lands = new Vector3();
  const spot = new Vector3();
  const push = new Vector3();
  const last = new Vector3(0, -99, 0);
  const matrix = new Matrix4();
  let next = 0;
  let lastAt = -999;
  const lamp = {
    at: new Vector3(),
    colour: new Color("#ff8a2a"),
    flicker: 0.8,
    power: 0,
    reach: 15,
  };
  // Where it comes down on the floor, if it does before it is spent: how far on that is.
  const falls = (): number => {
    const far = way.y < -0.05 ? mouth.y / -way.y : reach + 1;
    lands.copy(mouth).addScaledVector(way, far);
    return far;
  };
  const splash = (much: number, time: number, dt: number, fire: Particles) => {
    for (let k = 0; k < 4; k += 1) {
      const a = time * 37 + k * 1.7;
      push.set(
        Math.cos(a) * 4 + way.x * 3,
        2.4 + 1.6 * Math.sin(time * 23 + k),
        Math.sin(a) * 4 + way.z * 3,
      );
      spot.copy(lands).setY(0.15);
      fire.emit(spot, push, sprays.jet, 2 * much);
      fire.emit(spot, push.multiplyScalar(1.4), sprays.cinder, 1.2 * much);
    }
    if (dt <= 0 || (time - lastAt < 0.7 && last.distanceTo(spot.setY(0)) < 0.7))
      return;
    lastAt = time;
    last.copy(spot);
    const size = 2.7 + 0.9 * Math.sin(next * 2.4);
    matrix
      .makeRotationY(next * 1.9)
      .scale(push.set(size, 1, size))
      .setPosition(spot.x, 0.025 + 0.0006 * next, spot.z);
    burnt.setMatrixAt(next, matrix);
    burnt.instanceMatrix.needsUpdate = true;
    bornAt.setX(next, time);
    bornAt.needsUpdate = true;
    next = (next + 1) % marks;
  };
  return {
    group,
    update(much, time, dt, glows, from, lamps, fire, dust) {
      const clock = burnt.material.uniforms.clock;
      if (clock !== undefined) clock.value = time;
      if (much <= 0.05) {
        jet.rest(dt);
        return from;
      }
      elder.mouth(mouth, way);
      const far = falls();
      const hits = far < reach;
      jet.blow(mouth, way, time);
      jet.rest(dt);
      if (hits) {
        splash(much, time, dt, fire);
        if (Math.floor(time * 14) !== Math.floor((time - dt) * 14))
          dust.emit(
            spot.copy(lands).setY(0.8),
            push.set(way.x, 2, way.z),
            smoke,
            2,
          );
      }
      const on = Math.min(far, 7);
      lamp.at.copy(mouth).addScaledVector(way, on * 0.8);
      lamp.at.y = Math.max(1.2, lamp.at.y);
      lamp.power = 150 * much;
      lamps.unshift(lamp);
      // Old light off its edges.
      const long = hits ? far : reach;
      for (let k = 0; k < 12; k += 1) {
        const t = (time * 1.7 + k / 12) % 1;
        const wild = 0.25 + 1.5 * t;
        spot
          .copy(mouth)
          .addScaledVector(way, 0.4 + t * (long - 0.6))
          .add(
            push.set(
              Math.sin(k * 2.4 + time * 5) * wild,
              Math.cos(k * 1.7 + time * 4) * wild + 0.5 * t,
              Math.cos(k * 2.4 + time * 6) * wild,
            ),
          );
        glows.set(
          from + k,
          spot,
          0.35 + 1.1 * t,
          colours[k % colours.length] ?? white,
          0.75 * much * Math.sin(Math.PI * Math.min(1, t * 1.05)),
          0,
        );
      }
      for (let k = 0; k < 2; k += 1)
        fire.emit(
          mouth,
          push
            .copy(way)
            .multiplyScalar(10)
            .add(
              spot.set(
                Math.sin(time * 31 + k) * 2,
                1.2,
                Math.cos(time * 29 + k) * 2,
              ),
            ),
          sprays.cinder,
          0.8 * much,
        );
      return from + 12;
    },
  };
}
