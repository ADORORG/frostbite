import {
  BufferGeometry,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import { acidPits, inAcid } from "../../rules/acid.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, type Spray, sprays } from "../fx/particles.ts";
import { dressed } from "../treasures/looks.ts";
import { laidFlat, surfaced } from "../world/works.ts";
import { groundNoise, metres } from "./build.ts";

// The pits of acid in the ground outside the Lair, where the rules have them: each a crater with a broken lip of crust, the acid lying in it
// churning and scummed at its edge, bubbles that swell, stretch and burst, and fumes rolling off it. What is in it smokes and spits.
export interface AcidPools {
  readonly group: Group;
  update(
    state: PlayState,
    time: number,
    dt: number,
    glows: Glows,
    from: number,
    dust: Particles,
    fire: Particles,
  ): number;
}

const green = new Color("#6dff3a");
const spot = new Vector3();
const push = new Vector3();
const chance = (k: number): number => {
  const v = Math.sin(k * 91.7 + 13.3) * 43758.5453;
  return v - Math.floor(v);
};
const fumes: Spray = {
  drag: 0.5,
  from: new Color("#7fae4a"),
  grow: 2.4,
  kind: 0,
  life: 3.2,
  rise: 0.25,
  size: 0.8,
  strength: 0.2,
  to: new Color("#3c4a34"),
};
const burnt: Spray = {
  ...fumes,
  from: new Color("#c9d8a0"),
  life: 1.5,
  rise: 1,
  size: 0.42,
  strength: 0.55,
};
const spit: Spray = {
  ...sprays.cinder,
  from: new Color("#e8ffb0"),
  size: 0.06,
  to: new Color("#4ad81e"),
};

// The crater's lip: crust heaved up round the pool and broken, falling away steeply inside.
function lip(r: number, seed: number): BufferGeometry {
  const round = 56;
  const profile = [
    [0.78, -0.42],
    [0.88, -0.2],
    [0.94, 0.05],
    [1, 0.17],
    [1.07, 0.15],
    [1.17, 0.07],
    [1.32, 0.02],
    [1.5, -0.03],
  ] as const;
  const at: number[] = [];
  const index: number[] = [];
  profile.forEach(([share, high], j) => {
    for (let k = 0; k <= round; k += 1) {
      const a = (k / round) * Math.PI * 2;
      const n = seed * 13 + (k % round);
      const broken =
        1 +
        0.07 * Math.sin(a * 3 + seed) +
        0.05 * Math.sin(a * 7 + seed * 2) +
        0.06 * (chance(n) - 0.5);
      const up =
        high > 0 ? high * (0.45 + 1.1 * chance(n + 200 + (j % 3) * 9)) : high;
      at.push(
        Math.cos(a) * r * share * broken,
        up,
        Math.sin(a) * r * share * broken,
      );
      if (j === profile.length - 1 || k === round) continue;
      const m = j * (round + 1) + k;
      index.push(m, m + 1, m + round + 1, m + 1, m + round + 2, m + round + 1);
    }
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setIndex(index);
  laidFlat(shape, "ground");
  shape.computeVertexNormals();
  return shape;
}

export function acidPools(): AcidPools {
  const group = new Group();
  const acid = dressed(
    new MeshStandardMaterial({
      color: "#173d08",
      envMapIntensity: 2.2,
      roughness: 0.08,
    }),
    `
  vec2 p = vOwn.xz;
  vec2 drift_ = vec2(wave_(p * 0.9 + treasureTime * 0.11), wave_(p * 0.9 + 7.0 - treasureTime * 0.09)) - 0.5;
  float roll_ = wave_(p * 1.7 + drift_ * 2.6) * 0.6 + wave_(p * 4.3 - drift_ * 3.0 - treasureTime * 0.16) * 0.4;
  // Threads of brighter acid turning over, and froth gathered along the edge.
  float thread = 1.0 - smoothstep(0.0, 0.09, abs(roll_ - 0.52));
  float edge_ = smoothstep(0.66, 0.92, length(vUvAt) + 0.12 * (roll_ - 0.5));
  float froth = smoothstep(0.50, 0.62, wave_(p * 13.0 + drift_ * 4.0) * 0.55 + wave_(p * 27.0) * 0.25 + edge_ * 0.35) * edge_;
  diffuseColor.rgb = mix(mix(vec3(0.015, 0.07, 0.006), vec3(0.10, 0.30, 0.02), roll_), vec3(0.42, 0.52, 0.20), froth);
  roughnessFactor = mix(0.07, 0.7, froth);
  totalEmissiveRadiance += (vec3(0.10, 0.42, 0.03) * roll_ + vec3(0.55, 1.0, 0.16) * thread * 0.9) * (1.0 - 0.7 * froth) * (0.55 + 0.45 * (1.0 - edge_));
  vec3 lean_ = vec3(wave_(p * 3.1 + treasureTime * 0.5) - 0.5, 0.0, wave_(p * 3.1 + 5.0 - treasureTime * 0.45) - 0.5);
  normal = normalize(normal + (viewMatrix * vec4(lean_ * 0.5, 0.0)).xyz);`,
    {},
    `${groundNoise}\n#define vUvAt (vUv * 2.0 - 1.0)`,
  );
  acid.defines = { ...acid.defines, USE_UV: "" };
  const crust = surfaced("ground", { emissiveIntensity: 0.5 });
  crust.emissive = green;
  const pools = acidPits.map(
    ({ at, wide }) => [metres(at.x), metres(at.z), metres(wide)] as const,
  );
  pools.forEach(([x, z, r], k) => {
    const pool = new Mesh(
      new CircleGeometry(r * 0.97, 40).rotateX(-Math.PI / 2),
      acid,
    );
    // The way it lies, it sits just clear of the crust it has eaten through.
    pool.position.set(x, 0.045, z);
    const rim = new Mesh(lip(r, k + 1), crust);
    rim.position.set(x, 0.01, z);
    rim.receiveShadow = true;
    rim.castShadow = true;
    group.add(pool, rim);
  });
  const skin = new MeshPhysicalMaterial({
    clearcoat: 1,
    color: "#6cc22a",
    emissive: "#2f8a0c",
    emissiveIntensity: 0.8,
    opacity: 0.62,
    roughness: 0.05,
    transparent: true,
  });
  const bubble = new Mesh(new SphereGeometry(1, 18, 12), skin);
  const bubbles = pools.flatMap(([x, z, r], k) =>
    Array.from({ length: 6 }, (_, j) => {
      const one = bubble.clone();
      group.add(one);
      return { one, r, seed: k * 6 + j, turn: -1, x, z };
    }),
  );
  return {
    group,
    update(state, time, dt, glows, from, dust, fire) {
      let glow = from;
      for (const each of bubbles) {
        const { one, r, seed, x, z } = each;
        const run = time * (0.3 + 0.4 * chance(seed)) + chance(seed + 9);
        const turn = Math.floor(run);
        const life = run - turn;
        const a = turn * 2.4 + seed;
        const far = r * (0.15 + 0.6 * chance(turn * 3 + seed));
        const big = 0.07 + 0.17 * chance(turn + seed * 5);
        one.position.set(x + Math.cos(a) * far, 0.04, z + Math.sin(a) * far);
        // It swells, wobbles, stands up tall, and is gone.
        const swell = Math.min(1, life / 0.86);
        const wide = big * Math.sqrt(swell);
        const wobble = 0.08 * Math.sin(time * 14 + seed);
        one.visible = life < 0.88;
        one.scale.set(
          wide * (1 + wobble),
          wide * (0.75 + 0.5 * swell - wobble),
          wide * (1 + wobble),
        );
        if (life >= 0.88 && each.turn !== turn) {
          each.turn = turn;
          for (let k = 0; k < 7; k += 1)
            fire.emit(
              spot.copy(one.position).setY(0.12),
              push.set(
                1.3 * Math.sin(k * 2.4),
                1.7 + chance(k + turn),
                1.3 * Math.cos(k * 2.4),
              ),
              spit,
              0.05,
            );
        }
      }
      pools.forEach(([x, z, r], k) => {
        glows.set(
          glow,
          spot.set(x, 0.5, z),
          r * 1.9,
          green,
          0.07 + 0.02 * Math.sin(time * 1.7 + x),
          0,
        );
        glow += 1;
        const beat = 1.7;
        if (
          Math.floor(time * beat + k * 0.37) !==
          Math.floor((time - dt) * beat + k * 0.37)
        ) {
          const n = Math.floor(time * beat) + k * 9;
          const a = chance(n) * Math.PI * 2;
          const far = r * 0.75 * Math.sqrt(chance(n + 3));
          dust.emit(
            spot.set(x + Math.cos(a) * far, 0.2, z + Math.sin(a) * far),
            push.set(0.2, 0.35, 0.1),
            fumes,
            0.4,
          );
        }
      });
      // A dragon that has waded in: it hisses, smokes and is spat at.
      if (inAcid(state)) {
        spot.set(metres(state.x), 0.18, metres(state.z));
        glows.set(glow, spot, 1.8, green, 0.42 + 0.2 * Math.sin(time * 37), 0);
        glow += 1;
        for (let k = 0; k < 2; k += 1) {
          const a = time * 47 + k * 3;
          fire.emit(
            spot,
            push.set(Math.cos(a) * 1.9, 2.6, Math.sin(a) * 1.9),
            spit,
            0.5,
          );
        }
        if (Math.floor(time * 16) % 2 === 0)
          dust.emit(spot, push.set(0, 0.9, 0), burnt, 0.6);
      }
      return glow;
    },
  };
}
