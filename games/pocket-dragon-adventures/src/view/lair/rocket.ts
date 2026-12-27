import {
  Color,
  type Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { dressed, treasureClock } from "../treasures/looks.ts";
import { bakedLook } from "../world/baked.ts";
import shells from "../world/data/eggs.json" with { type: "json" };
import { eggShape, neon } from "../world/eggs.ts";
import { neonColours } from "./build.ts";
import { belly, bellyWide, buildHull } from "./rocket-shape.ts";

// Defu's rocket (its shape is in `rocket-shape.ts`): three floors of it, its glass belly filling with stolen eggs from the bottom up, the
// shield round its upper part while the power cores stand, and its fire when it goes.
export const bellyEggs = 91;
const perLayer = 7;
const shieldAt = 25.4;
const chance = (k: number): number => {
  const v = Math.sin(k * 78.2 + 3.1) * 43758.5453;
  return v - Math.floor(v);
};

// A pile of eggs, each its own neon, that glow by themselves. `place` puts them.
export function eggPile(count: number): InstancedMesh {
  const pile = new InstancedMesh(
    eggShape(18),
    dressed(
      bakedLook(shells.scales, { envMapIntensity: 1.8 }),
      `
  // The pictures give the shell; its own colour is in the light between its scales.
  float dark_ = dot(texture2D(map, vMapUv).rgb, vec3(0.4));
  diffuseColor.rgb = texture2D(map, vMapUv).rgb * 1.3;
  totalEmissiveRadiance = vColor.rgb * (emissiveColor.rgb * (1.7 + 0.5 * sin(treasureTime * 1.3 + vSeed * 30.0)) + 0.10 + 0.5 * dark_);`,
    ),
    count,
  );
  pile.frustumCulled = false;
  const colour = new Color();
  for (let k = 0; k < count; k += 1) {
    const [r, g, b] = neon[k % neon.length] ?? [1, 1, 1];
    pile.setColorAt(k, colour.setRGB(r, g, b).convertSRGBToLinear());
  }
  return pile;
}

export interface Rocket {
  readonly group: Group;
  // How full its belly is (0 to 1), how strong its shield is (0 gone to 1), whether it has been cracked open, how hot it is there (0 to
  // 1), and how hard its engine burns (0 to 1).
  update(
    time: number,
    now: {
      readonly full: number;
      readonly shield: number;
      readonly cracked: boolean;
      readonly hot: number;
      readonly thrust: number;
    },
    glows: Glows,
    from: number,
    fire: Particles,
  ): number;
}

const matrix = new Matrix4();
const at = new Vector3();
const turn = new Quaternion();
const size = new Vector3();
const push = new Vector3();
const flame = new Color("#ffb04a");
const hotWhite = new Color("#fff2c8");
const axis = new Vector3();

export function buildRocket(): Rocket {
  const { glass, group, heat } = buildHull();
  const eggs = eggPile(bellyEggs);
  group.add(eggs);
  const strength = { value: 1 };
  const shield = new Mesh(
    new SphereGeometry(3.95, 64, 40),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `
varying vec3 vAt; varying vec3 vFacing; varying vec3 vEye;
uniform float clock; uniform float strength;
void main() {
  float face = abs(dot(normalize(vFacing), normalize(vEye)));
  float rim = pow(abs(1.0 - face), 2.0);
  vec3 w = normalize(vAt);
  vec2 p = vec2(atan(w.z, w.x) * 7.0, w.y * 12.0);
  p.x += 0.5 * mod(floor(p.y), 2.0);
  vec2 f = abs(fract(p) - 0.5);
  float net = smoothstep(0.40, 0.49, max(f.x * 0.9 + f.y * 0.5, f.y));
  float run = 0.5 + 0.5 * sin(w.y * 9.0 - clock * 3.0);
  vec3 colour = mix(vec3(1.0, 0.18, 0.62), vec3(0.25, 0.75, 1.0), run);
  float weak = 1.0 - strength;
  float flicker = 1.0 - weak * step(0.6, fract(sin(floor(clock * 14.0) * 12.9) * 43758.5)) * 0.8;
  gl_FragColor = vec4(colour * (rim * 1.2 + net * (0.18 + 0.4 * run)), (rim * 0.75 + net * 0.35 + 0.04) * strength * flicker);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      side: 2,
      transparent: true,
      uniforms: { clock: treasureClock, strength },
      vertexShader: `
varying vec3 vAt; varying vec3 vFacing; varying vec3 vEye;
void main() { vAt = position; vec4 e = modelViewMatrix * vec4(position, 1.0); vFacing = normalMatrix * normal; vEye = -e.xyz; gl_Position = projectionMatrix * e; }`,
    }),
  );
  shield.position.y = shieldAt;
  shield.scale.y = 1.42;
  shield.renderOrder = 8;
  group.add(shield);
  const cracksAt = new Color(neonColours.gold);
  return {
    group,
    update(time, now, glows, from, fire) {
      const many = now.cracked ? 0 : Math.round(now.full * bellyEggs);
      for (let k = 0; k < bellyEggs; k += 1) {
        const layer = Math.floor(k / perLayer);
        const inLayer = k % perLayer;
        const a = (inLayer / 6) * Math.PI * 2 + layer * 0.5;
        const y = belly.from + 0.25 + layer * 1.1;
        const r = inLayer === 6 ? 0 : bellyWide(y) - 1.12;
        // The newest drops in from the top.
        const settle =
          k === many - 1 ? 1 - ((now.full * bellyEggs + 0.5) % 1) : 0;
        at.set(Math.cos(a) * r, y + Math.max(0, settle) * 3, Math.sin(a) * r);
        turn.setFromAxisAngle(
          axis.set(chance(k) - 0.5, 0.2, chance(k + 3) - 0.5).normalize(),
          0.7 * chance(k + 5) + 0.05 * Math.sin(time * 2 + k),
        );
        eggs.setMatrixAt(
          k,
          matrix.compose(at, turn, size.setScalar(k < many ? 1.32 : 0)),
        );
      }
      eggs.instanceMatrix.needsUpdate = true;
      strength.value = now.shield;
      shield.visible = now.shield > 0.01;
      glass.visible = !now.cracked;
      let glow = from;
      group.updateMatrixWorld();
      if (now.hot > 0 && !now.cracked) {
        group.localToWorld(at.set(0, 22, 2.8));
        glows.set(glow, at, 2.4 + 2.6 * now.hot, cracksAt, 0.5 * now.hot, 0);
        glow += 1;
      }
      heat.value = 0.32 + 0.08 * Math.sin(time * 13) + 1.6 * now.thrust;
      if (now.thrust > 0) {
        for (let k = 0; k < 26; k += 1) {
          const down = (time * 4 + k * 0.137) % 1;
          group.localToWorld(
            at.set(
              0.6 * Math.sin(k * 2.4 + time * 31) * (0.5 + down),
              0.6 - down * 9 * now.thrust,
              0.6 * Math.cos(k * 2.9 + time * 27) * (0.5 + down),
            ),
          );
          glows.set(
            glow,
            at,
            (4.6 - 1.6 * down) * (0.6 + now.thrust * 0.6),
            down < 0.3 ? hotWhite : flame,
            0.75 * (1 - down * 0.7) * now.thrust,
            1,
          );
          glow += 1;
        }
        group.localToWorld(at.set(0, 0, 0));
        for (let k = 0; k < 4; k += 1)
          fire.emit(
            at,
            push.set(
              Math.sin(time * 91 + k * 1.6) * 11,
              1.2,
              Math.cos(time * 77 + k * 1.6) * 11,
            ),
            sprays.ember,
            0.3,
          );
      }
      return glow;
    },
  };
}
