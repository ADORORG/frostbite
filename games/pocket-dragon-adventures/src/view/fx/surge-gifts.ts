import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import { filmOf } from "./glow.ts";
import type { Hero } from "../hero.ts";
import type { SurgeUniforms } from "./surge-ground.ts";

// What each skill looks like as it grows: for its wings, the wings it will have one day, of flame, opening out of its back; for its eyes, the
// sight blazing out of them, two beams with everything it sees in them. (Its speed is lightning, `lair/arcs.ts`.)
export interface Gifts {
  readonly group: Group;
  // `wings` and `sight`: how much of each shows (0 to 1); `beat`: how far open the wings are.
  update(hero: Hero, wings: number, beat: number, sight: number): void;
}

const fingers = [
  { long: 1, turn: 1.32 },
  { long: 1.12, turn: 0.86 },
  { long: 1.02, turn: 0.42 },
  { long: 0.8, turn: -0.02 },
  { long: 0.46, turn: -0.5 },
] as const;
const across = 48;
const out = 20;

// One wing, flat, its shoulder at the middle: five long fingers and the skin between them, cut in scallops along its edge. `uv.x` counts the
// fingers, `uv.y` runs out along them.
function wing(): BufferGeometry {
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= across; i += 1) {
    const f = (i / across) * (fingers.length - 1);
    const k = Math.min(fingers.length - 2, Math.floor(f));
    const part = f - k;
    const [a, b] = [fingers[k] ?? fingers[0], fingers[k + 1] ?? fingers[4]];
    const turn = a.turn + (b.turn - a.turn) * part;
    const long =
      (a.long + (b.long - a.long) * part) *
      (1 - 0.24 * Math.sin(Math.PI * part) ** 0.8);
    for (let j = 0; j <= out; j += 1) {
      const r = j / out;
      // The fingers spring from the wrist, up at the end of the arm, and the last of the skin from the shoulder itself.
      const arm =
        Math.min(1, r / 0.24) * (1 - (f / (fingers.length - 1)) ** 1.6);
      const past = Math.max(0, r - 0.24) / 0.76;
      at.push(
        0.24 * arm + Math.cos(turn) * long * past,
        0.26 * arm + Math.sin(turn) * long * past - 0.16 * past * past * long,
        0,
      );
      uv.push(f, r);
      if (i === across || j === out) continue;
      const n = i * (out + 1) + j;
      index.push(n, n + 1, n + out + 1, n + 1, n + out + 2, n + out + 1);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  return shape;
}

const film = `
uniform sampler2D film;
vec4 filmAt(vec2 at, float moment) {
  float a = floor(moment);
  vec2 cell = vec2(mod(a, 8.0), floor(mod(a, 64.0) / 8.0));
  return textureLod(film, (cell + clamp(vec2(at.x, 1.0 - at.y), 0.02, 0.98)) / 8.0, 0.0);
}`;

export function createGifts(uniforms: SurgeUniforms): Gifts {
  const group = new Group();
  const shown = { value: 0 };
  const seeing = { value: 0 };
  const skin = new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: `
varying vec2 vUv; varying vec3 vAt;
uniform vec3 tint; uniform float clock; uniform float shown;
${film}
void main() {
  float near = abs(fract(vUv.x + 0.5) - 0.5);
  float bone = exp(-near * near * 420.0 * (0.4 + vUv.y));
  float arm = exp(-pow(abs((vUv.x) * 7.0), 2.0)) * (1.0 - smoothstep(0.25, 0.4, vUv.y));
  // Fire running out through the skin of it.
  vec4 one = filmAt(vec2(fract(vUv.x * 0.62 + 0.13), fract(vUv.y * 0.9 - clock * 0.55)), mod(clock * 30.0, 64.0));
  vec4 two = filmAt(vec2(fract(vUv.x * 0.9 + 0.61), fract(vUv.y * 0.6 - clock * 0.8)), mod(clock * 26.0 + 31.0, 64.0));
  float fire = max(one.a * (0.35 + one.b), two.a * (0.3 + two.b));
  float edge = smoothstep(0.72, 1.0, vUv.y);
  float torn = 1.0 - smoothstep(0.86, 1.0, vUv.y + 0.22 * (0.5 - fire));
  float opened = smoothstep(vUv.y - 0.25, vUv.y, shown * 1.25);
  vec3 light = tint * (0.24 + 0.75 * fire + 0.3 * edge) * 0.62 + (tint + vec3(0.35, 0.22, 0.10)) * (bone + arm) * 0.62;
  gl_FragColor = vec4(light * torn * opened * min(1.0, shown * 2.0), 1.0);
}`,
    side: DoubleSide,
    transparent: true,
    uniforms: { ...uniforms, film: { value: filmOf("fire") }, shown },
    vertexShader: `
varying vec2 vUv; varying vec3 vAt;
void main() { vUv = uv; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  });
  const shape = wing();
  const wings = [1, -1].map((side) => {
    const mesh = new Mesh(shape, skin);
    mesh.scale.set(1.75 * side, 1.75, 1.75);
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    group.add(mesh);
    return mesh;
  });
  // A beam: a long flat sheet that always turns its face to the eye, narrow where it begins.
  const light = new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: `
varying vec2 vUv;
uniform vec3 tint; uniform float clock; uniform float seeing;
${film}
void main() {
  float side = vUv.y * 2.0 - 1.0;
  float core = exp(-side * side * (26.0 - 12.0 * vUv.x));
  float air = exp(-side * side * 5.0);
  float smoke = filmAt(vec2(vUv.y, fract(vUv.x * 1.6 - clock * 0.9)), mod(clock * 24.0, 64.0)).a;
  float far = (1.0 - vUv.x) * (1.0 - vUv.x);
  gl_FragColor = vec4((tint * air * (0.35 + 0.65 * smoke) * 0.6 + vec3(1.0, 0.92, 1.0) * core * 0.42) * far * seeing, 1.0);
}`,
    side: DoubleSide,
    transparent: true,
    uniforms: { ...uniforms, film: { value: filmOf("fire") }, seeing },
    vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 here = modelViewMatrix * vec4(0.0, 0.0, position.x + 0.5, 1.0);
  vec4 next = modelViewMatrix * vec4(0.0, 0.0, position.x + 0.52, 1.0);
  vec2 run = next.xy - here.xy;
  run = length(run) > 1e-4 ? normalize(run) : vec2(1.0, 0.0);
  here.xy += vec2(-run.y, run.x) * position.y * (0.08 + 0.7 * uv.x);
  gl_Position = projectionMatrix * here;
}`,
  });
  const beams = [0, 1].map(() => {
    const mesh = new Mesh(new PlaneGeometry(1, 1, 24, 1), light);
    mesh.scale.z = 4.2;
    mesh.frustumCulled = false;
    mesh.renderOrder = 13;
    group.add(mesh);
    return mesh;
  });
  const mouth = new Vector3();
  const way = new Vector3();
  const at = new Vector3();
  const ahead = new Vector3(0, 0, 1);
  const turn = new Quaternion();
  return {
    group,
    update(hero, wide, beat, sight) {
      const rig = hero.rig();
      shown.value = wide;
      seeing.value = sight;
      for (const mesh of wings) mesh.visible = wide > 0.01 && rig !== null;
      for (const mesh of beams) mesh.visible = sight > 0.01 && rig !== null;
      if (rig === null) return;
      if (wide > 0.01)
        wings.forEach((mesh, k) => {
          const bone = k === 0 ? rig.bones.wingL : rig.bones.wingR;
          bone.getWorldPosition(at);
          group.worldToLocal(at);
          mesh.position.copy(at);
          // Swept back a little, and beating.
          const side = k === 0 ? 1 : -1;
          mesh.rotation.set(
            -0.3,
            hero.group.rotation.y + side * (0.45 - 0.7 * beat),
            side * (0.28 * beat - 0.1),
            "YXZ",
          );
        });
      if (sight > 0.01) {
        hero.mouth(mouth, way);
        const eyes = rig.blink.filter(({ bone }) =>
          bone.name.startsWith("c_eyelid_corner"),
        );
        eyes.forEach((lid, k) => {
          const mesh = beams[k];
          if (mesh === undefined) return;
          lid.bone.getWorldPosition(at);
          group.worldToLocal(at);
          mesh.position.copy(at).addScaledVector(way, 0.12);
          mesh.quaternion.copy(turn.setFromUnitVectors(ahead, way));
        });
      }
    },
  };
}
