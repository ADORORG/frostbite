import {
  AdditiveBlending,
  CircleGeometry,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

import { clock } from "../matter.ts";
import { type Bolts, createBolts } from "./bolts.ts";
import { crackle } from "./energy.ts";
import { createMotes, type Motes } from "./motes.ts";

// When something good happens, the ground knows: a wave of light runs out from where it was, its edge crackling, a flower of lines opening
// inside it, while stardust is thrown up and lightning leaps round the rim. A few may run at once; the oldest gives way.
export interface Shocks {
  readonly group: Group;
  burst(at: Vector3, size: number): void;
  update(dt: number): void;
}

interface Shock {
  readonly bolts: Bolts;
  readonly dust: Motes;
  readonly group: Group;
  readonly uniforms: { readonly age: { value: number } };
  size: number;
}

const lasts = 1.9;
const arcs = 5;

function made(seed: number): Shock {
  const group = new Group();
  group.visible = false;
  const uniforms = { age: { value: 9 }, savageClock: clock };
  const wave = new Mesh(
    new CircleGeometry(1, 64),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 vAt; uniform float age; uniform float savageClock;
${crackle}
void main() {
  float r = length(vAt); float a = atan(vAt.y, vAt.x); float go = 1.0 - pow(1.0 - clamp(age, 0.0, 1.0), 2.6);
  float rough = (n2_(vec2(a * 9.0, savageClock * 9.0)) - 0.5) * 0.05; float d = r - go * 0.93 - rough;
  float edge = exp(-abs(d) * 46.0) + exp(-max(0.0, -d) * 7.0) * step(d, 0.0) * 0.28;
  float petals = abs(sin(a * 6.0 + go * 2.0)); float flower = smoothstep(0.02, 0.0, abs(r - go * 0.8 * (0.45 + 0.55 * petals)) - 0.004);
  float inner = smoothstep(0.016, 0.0, abs(r - go * 0.55) - 0.002) + smoothstep(0.012, 0.0, abs(r - go * 0.38) - 0.002) * step(0.4, fract(a * 3.0 + savageClock));
  vec3 tint = mix(vec3(1.0, 0.66, 0.18), vec3(0.98, 0.35, 0.75), smoothstep(0.1, 0.6, age)); tint = mix(tint, vec3(0.25, 0.65, 1.0), smoothstep(0.5, 1.0, age) * r);
  gl_FragColor = vec4((tint * edge + vec3(1.0, 0.86, 0.5) * (flower * 0.55 + inner * 0.35)) * pow(1.0 - clamp(age, 0.0, 1.0), 1.3), 1.0);
  #include <colorspace_fragment>
}`,
      transparent: true,
      uniforms,
      vertexShader:
        "varying vec2 vAt; void main() { vAt = (uv - 0.5) * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  wave.rotation.x = -Math.PI / 2;
  wave.position.y = 0.05;
  const dust = createMotes({
    colours: ["#ffd25a", "#ff9ad0", "#9fe4ff", "#fff3cf"],
    count: 150,
    flow: "burst",
    high: 0.9,
    seed,
    size: 0.09,
    wide: 0.75,
  });
  const bolts = createBolts(arcs, { edge: "#ffc45a", wide: 0.03 });
  group.add(wave, dust.points, bolts.mesh);
  return { bolts, dust, group, size: 1, uniforms };
}

export function createShocks(): Shocks {
  const group = new Group();
  const all = [0, 1, 2].map((k) => made(500 + k * 13));
  for (const shock of all) group.add(shock.group);
  let next = 0;
  const from = new Vector3();
  const to = new Vector3();
  return {
    burst(at, size) {
      const shock = all[next % all.length];
      next += 1;
      if (shock === undefined) return;
      shock.uniforms.age.value = 0;
      shock.size = size * 1.6;
      shock.group.position.copy(at);
      shock.group.scale.setScalar(shock.size);
      shock.group.visible = true;
    },
    group,
    update(dt) {
      for (const { bolts, dust, group: one, uniforms } of all) {
        if (!one.visible) continue;
        uniforms.age.value += dt / lasts;
        const age = uniforms.age.value;
        dust.show(1, Math.min(1, age));
        const out = (1 - (1 - Math.min(1, age)) ** 2.6) * 0.9;
        for (let k = 0; k < arcs; k += 1) {
          const a = k * 1.2566 + Math.floor(age * 9) * 0.7;
          from.set(Math.cos(a) * out, 0.05, Math.sin(a) * out);
          to.set(Math.cos(a + 0.8) * out, 0.06, Math.sin(a + 0.8) * out);
          bolts.set(k, from, to, Math.max(0, 1 - age * 1.7));
        }
        if (age >= 1) one.visible = false;
      }
    },
  };
}
