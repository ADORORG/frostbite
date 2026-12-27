import {
  BackSide,
  BoxGeometry,
  MeshBasicMaterial,
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { pits } from "../../rules/level.ts";
import { goneFor } from "../../rules/pits.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { rockShape } from "../fx/rocks.ts";
import type { Lamp } from "../lights.ts";
import { holes } from "./holes.ts";
import { heightAt } from "./relief.ts";
import { heightOn, spans } from "./stone.ts";

// The floor falling away, as it looks: the ground cracks along a ragged line, slabs of it tip and drop, one after another, dust jetting
// up between them, and what is left is a shaft of raw rock going down into the dark, a red glow at the very bottom of it. The floor's own
// material leaves out whatever has gone (`holes.ts`), so the edge is the floor's own.
const metres = (mm: number): number => mm / 1000;
const deep = 9;

// The shaft's four walls, raw rock standing out of true, going darker and then redder as they go down.
function shaftWalls(index: number): BufferGeometry {
  const pit = pits[index];
  if (pit === undefined) throw new Error("no such pit");
  const [x0, x1, z0, z1] = [pit.x0, pit.x1, pit.z0, pit.z1].map(metres) as [
    number,
    number,
    number,
    number,
  ];
  const wide = x1 - x0;
  const long = z1 - z0;
  const sides: readonly (readonly [number, number, number, number])[] = [
    [x0, (z0 + z1) / 2, long, Math.PI / 2],
    [x1, (z0 + z1) / 2, long, -Math.PI / 2],
    [(x0 + x1) / 2, z0, wide, 0],
    [(x0 + x1) / 2, z1, wide, Math.PI],
  ];
  return mergeGeometries(
    sides.map(([x, z, span, turn], side) => {
      const wall = new PlaneGeometry(
        span + 0.9,
        deep,
        Math.max(4, Math.round(span / 0.22)),
        26,
      );
      const at = wall.getAttribute("position");
      const uv = wall.getAttribute("uv");
      for (let i = 0; i < at.count; i += 1) {
        const u = (at.getX(i) + side * 3.1) / spans.rock;
        const v = at.getY(i) / spans.rock;
        // Leaning out under the lip, so the edge overhangs.
        const down = deep / 2 - at.getY(i);
        const under = Math.min(0.24, down * 0.5) + down * 0.02;
        at.setZ(
          i,
          2.4 * heightOn("rock", u, v) +
            0.12 * Math.sin(at.getX(i) * 2.3 + down * 1.7) -
            under -
            0.05,
        );
        uv.setXY(i, u, v);
      }
      wall.computeVertexNormals();
      return wall.rotateY(turn).translate(x, -deep / 2, z);
    }),
  );
}

export interface Pits {
  readonly group: Group;
  // The red light coming up out of whichever is open and nearest.
  readonly lamp: Lamp;
  // Opens and drops them as the run goes; returns how hard the camera should shake.
  update(
    state: PlayState,
    alpha: number,
    time: number,
    dt: number,
    dust: Particles,
    hero: Vector3,
  ): number;
}

const slabsEach = 34;
const dropSeconds = 1.5;
const hidden = new Matrix4().makeScale(0, 0, 0);
const matrix = new Matrix4();
const spot = new Vector3();
const push = new Vector3();
const turn = new Quaternion();
const axis = new Vector3();
const size = new Vector3();
const wild = (n: number): number => {
  const s = Math.sin(n * 57.31 + 3.7) * 43758.5453;
  return s - Math.floor(s);
};

export function buildPits(stone: MeshStandardMaterial): Pits {
  const group = new Group();
  group.name = "pits";
  const raw = stone.clone();
  raw.color = new Color("#8d8a84");
  const glowing = { value: 0 };
  raw.onBeforeCompile = (shader) => {
    shader.uniforms.pitTime = glowing;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vDown;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvDown = -position.y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vDown;\nuniform float pitTime;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
float low = clamp(vDown / ${deep.toFixed(1)}, 0.0, 1.0);
diffuseColor.rgb *= 1.0 - 0.72 * smoothstep(0.05, 0.6, low);
totalEmissiveRadiance += vec3(1.0, 0.26, 0.05) * (pow(abs(low), 2.0) * 1.3 + 0.06 * smoothstep(0.0, 0.3, low)) * (0.85 + 0.15 * sin(pitTime * 1.7)) * (0.35 + diffuseColor.g * 3.0);`,
      );
  };
  const shafts = pits.map((pit, index) => {
    const shaft = new Group();
    const walls = new Mesh(shaftWalls(index), raw);
    walls.receiveShadow = true;
    const wide = metres(pit.x1 - pit.x0) + 1;
    const long = metres(pit.z1 - pit.z0) + 1;
    const fire = new Mesh(
      new PlaneGeometry(wide, long).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        fragmentShader: `
varying vec2 vAt; uniform float pitTime;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float n(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 p = vAt * 1.3 + vec2(pitTime * 0.06, 0.0);
  float crust = n(p * 2.0 + n(p * 3.0 + pitTime * 0.1) * 1.4) * 0.65 + n(p * 6.0) * 0.35;
  float hot = 1.0 - smoothstep(0.32, 0.62, crust);
  gl_FragColor = vec4(mix(vec3(0.05, 0.008, 0.004), mix(vec3(1.2, 0.18, 0.02), vec3(2.2, 1.1, 0.35), hot), hot), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
        uniforms: { pitTime: glowing },
        vertexShader: `varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      }),
    );
    fire.position.set(
      metres(pit.x0 + pit.x1) / 2,
      -deep + 0.2,
      metres(pit.z0 + pit.z1) / 2,
    );
    // The dark behind the walls, so no corner ever shows the sky.
    const behind = new Mesh(
      new BoxGeometry(wide + 0.5, deep, long + 0.5),
      new MeshBasicMaterial({ color: "#060403", side: BackSide }),
    );
    behind.position.set(fire.position.x, -deep / 2 - 0.12, fire.position.z);
    shaft.add(walls, fire, behind);
    shaft.visible = false;
    group.add(shaft);
    return shaft;
  });
  const slabs = new InstancedMesh(
    rockShape(0.5),
    stone,
    slabsEach * pits.length,
  );
  slabs.castShadow = true;
  slabs.frustumCulled = false;
  for (let k = 0; k < slabs.count; k += 1) slabs.setMatrixAt(k, hidden);
  group.add(slabs);
  const thrown = pits.map(() => -1);
  let shake = 0;
  const lamp = {
    at: new Vector3(),
    colour: new Color("#ff4a14"),
    flicker: 0.6,
    power: 0,
    reach: 7,
  };
  return {
    group,
    lamp,
    update(state, alpha, time, dt, dust, hero) {
      let nearest = 14;
      lamp.power = 0;
      glowing.value = time;
      shake *= Math.exp(-3 * dt);
      pits.forEach((pit, index) => {
        const s = goneFor(state, index, alpha);
        const shaft = shafts[index];
        if (shaft !== undefined) shaft.visible = s > 0;
        const mid = metres(pit.x0 + pit.x1) / 2;
        const far =
          Math.abs(mid - hero.x) +
          Math.abs(metres(pit.z0 + pit.z1) / 2 - hero.z);
        if (s > 0 && far < nearest) {
          nearest = far;
          lamp.at.set(mid, -0.9, hero.z);
          lamp.power = 9 * Math.min(1, s);
        }
        holes.pitOpen.value[index] =
          s <= 0 ? 0 : s < 0.3 ? Math.max(0.05, s / 0.62) : 1;
        if (s <= 0) thrown[index] = -1;
        const going = s > 0 && s < dropSeconds + 1.2;
        if (going) {
          shake = Math.max(shake, 0.045 * (1 - s / (dropSeconds + 1.2)));
          // Dust jetting up as each slab goes.
          const now = Math.floor(s * 14);
          if (now !== thrown[index] && s < dropSeconds) {
            thrown[index] = now;
            for (let k = 0; k < 3; k += 1) {
              spot.set(
                metres(pit.x0 + (pit.x1 - pit.x0) * wild(now * 3 + k)),
                0.25,
                metres(pit.z0 + (pit.z1 - pit.z0) * wild(now * 5 + k + 9)),
              );
              dust.emit(
                spot,
                push.set(
                  (wild(now + k) - 0.5) * 1.2,
                  1.3 + wild(now + k + 2),
                  (wild(now + k + 5) - 0.5) * 1.2,
                ),
                sprays.dust,
                0.3,
              );
            }
          }
        }
        for (let k = 0; k < slabsEach; k += 1) {
          const slot = index * slabsEach + k;
          if (!going) {
            slabs.setMatrixAt(slot, hidden);
            continue;
          }
          const u = wild(slot * 1.3);
          const v = (k + wild(slot * 2.1)) / slabsEach;
          const born = 0.3 + 0.75 * wild(slot * 3.7);
          const fallen = Math.max(0, s - born);
          const x = metres(pit.x0 + (pit.x1 - pit.x0) * u);
          const z = metres(pit.z0 + (pit.z1 - pit.z0) * v);
          spot.set(x, heightAt(x, z) - 0.14 - 4.9 * fallen * fallen, z);
          axis.set(wild(slot) - 0.5, 0.1, wild(slot + 7) - 0.5).normalize();
          turn.setFromAxisAngle(
            axis,
            Math.min(0.25, s * 0.3) * (wild(slot + 1) - 0.3) + fallen * 2.6,
          );
          const big = 0.75 + 0.8 * wild(slot + 4);
          slabs.setMatrixAt(
            slot,
            matrix.compose(spot, turn, size.set(big, 0.32 * big, big * 1.1)),
          );
        }
      });
      slabs.instanceMatrix.needsUpdate = true;
      return shake;
    },
  };
}
