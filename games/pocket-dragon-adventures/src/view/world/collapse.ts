import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  Vector3,
} from "three";

import { novaReach, rockWarning } from "../../rules/constants.ts";
import { exitLine } from "../../rules/level.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { rockShape } from "../fx/rocks.ts";
import type { Kit } from "./kit.ts";
import { rubbleSpots } from "./rubble.ts";
import { overGround } from "./relief.ts";

// The Depths coming down: each rock that will fall in the Fire Run shows first as a red warning ring and a darkening shadow on the floor,
// then drops from the roof in its last moment and lands in a burst of dust, staying where it fell. Where the collapse has reached, the
// passage behind the dragon fills with heaped rubble, and at its front stones rain from the roof in a wall of dust.
export interface Collapse {
  readonly group: Group;
  // Moves everything on; returns how hard the ground shakes (metres of camera shake).
  update(
    state: PlayState,
    alpha: number,
    dt: number,
    hero: Vector3,
    particles: Particles,
  ): number;
}

const metres = (mm: number): number => mm / 1000;
const random = (n: number): number => {
  const s = Math.sin(n * 91.7 + 13.1) * 43758.5453;
  return s - Math.floor(s);
};
const hide = new Matrix4().makeScale(0, 0, 0);
const matrix = new Matrix4();
const turn = new Quaternion();
const size = new Vector3();
const spot = new Vector3();
const angles = new Euler();
const red = new Color("#ff2a10");

export function createCollapse(kit: Kit): Collapse {
  const group = new Group();
  group.name = "collapse";
  const rock = rockShape(1, 4, 0.6);
  const falling = new InstancedMesh(rock, kit.darkStone, 16);
  const landed = new InstancedMesh(rock, kit.darkStone, 40);
  const rain = new InstancedMesh(rock, kit.stone, 24);
  const heap = rubbleSpots();
  const rubble = new InstancedMesh(rock, kit.stone, heap.length);
  const ringMaterial = new MeshBasicMaterial({
    blending: AdditiveBlending,
    color: "#ff2a10",
    depthWrite: false,
    transparent: true,
  });
  const rings = new InstancedMesh(
    new RingGeometry(0.78, 0.95, 32).rotateX(-Math.PI / 2),
    ringMaterial,
    16,
  );
  const shadowMaterial = new MeshBasicMaterial({
    color: "#000000",
    depthWrite: false,
    opacity: 0.55,
    transparent: true,
  });
  const shadows = new InstancedMesh(
    new CircleGeometry(0.8, 24).rotateX(-Math.PI / 2),
    shadowMaterial,
    16,
  );
  for (const mesh of [falling, landed, rain, rubble, rings, shadows]) {
    for (let i = 0; i < mesh.count; i += 1) mesh.setMatrixAt(i, hide);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  for (const mesh of [falling, landed, rain, rubble]) mesh.castShadow = true;
  rings.renderOrder = 7;
  shadows.renderOrder = 6;
  const seen = new Map<string, { x: number; z: number; lands: number }>();
  let landedCount = 0;
  // Where each heap of fallen rock lies (null once cleared), and how many novas had been let loose.
  const heaps: ({ x: number; z: number } | null)[] = [];
  let novas = 0;
  let lastFront = Number.NaN;
  let quake = 0;
  let clock = 0;
  return {
    group,
    update(state, alpha, dt, hero, particles) {
      clock += dt;
      // Rocks keep the world's clock (a fifth of its speed in dragon vision).
      const now = state.world + alpha * (state.vision > 0 ? 0.2 : 1);
      const escaping = state.phase === "escape";
      // Warnings and falling rocks.
      const live = new Set<string>();
      for (let i = 0; i < 16; i += 1) {
        const dropping = state.rocks[i];
        if (dropping === undefined || !escaping) {
          falling.setMatrixAt(i, hide);
          rings.setMatrixAt(i, hide);
          shadows.setMatrixAt(i, hide);
          continue;
        }
        const key = `${String(dropping.lands)}:${String(dropping.x)}:${String(dropping.z)}`;
        live.add(key);
        seen.set(key, { lands: dropping.lands, x: dropping.x, z: dropping.z });
        const left = Math.max(0, dropping.lands - now);
        const near = 1 - left / rockWarning;
        spot.set(metres(dropping.x), overGround + 0.01, metres(dropping.z));
        rings.setMatrixAt(
          i,
          matrix.compose(
            spot,
            turn.identity(),
            size.setScalar(
              0.6 + 0.5 * (1 - near) + 0.08 * Math.sin(clock * 20),
            ),
          ),
        );
        shadows.setMatrixAt(
          i,
          matrix.compose(
            spot.setY(overGround),
            turn.identity(),
            size.setScalar(0.25 + 0.75 * near),
          ),
        );
        const drop = left < 10 ? (left / 10) ** 2 * 4.2 : -1;
        if (drop < 0) falling.setMatrixAt(i, hide);
        else {
          spot.set(metres(dropping.x), 0.4 + drop, metres(dropping.z));
          turn.setFromEuler(angles.set(clock * 3 + i, clock * 2, 0));
          falling.setMatrixAt(
            i,
            matrix.compose(spot, turn, size.setScalar(0.45)),
          );
        }
      }
      // A nova blows away the heaps of fallen rock within its reach.
      if (state.novas > novas)
        heaps.forEach((heap, index) => {
          if (heap === null) return;
          const away = Math.hypot(heap.x - state.x, heap.z - state.z);
          if (away > novaReach) return;
          heaps[index] = null;
          landed.setMatrixAt(index, hide);
          spot.set(metres(heap.x), 0.3, metres(heap.z));
          for (let k = 0; k < 10; k += 1)
            particles.emit(
              spot,
              new Vector3(Math.cos(k * 0.7) * 3, 1.2, Math.sin(k * 0.7) * 3),
              sprays.dust,
              0.4,
            );
        });
      novas = state.novas;
      // Rocks that have landed since the last frame: a heap where each fell, a burst of dust, the ground shaking.
      for (const [key, where] of seen) {
        if (live.has(key)) continue;
        seen.delete(key);
        if (!escaping && state.phase !== "out") continue;
        // Smashed in the air by a blast or a nova: it bursts into dust and grit, and nothing lands.
        if (where.lands > state.world + 1) {
          spot.set(metres(where.x), 1.2, metres(where.z));
          for (let k = 0; k < 12; k += 1)
            particles.emit(
              spot,
              new Vector3(
                Math.cos(k) * 2.4,
                1 + random(k) * 1.5,
                Math.sin(k) * 2.4,
              ),
              sprays.dust,
              0.4,
            );
          continue;
        }
        heaps[landedCount % landed.count] = { x: where.x, z: where.z };
        spot.set(metres(where.x), 0.25, metres(where.z));
        turn.setFromEuler(
          angles.set(random(where.x) * 6, random(where.z) * 6, 0),
        );
        landed.setMatrixAt(
          landedCount % landed.count,
          matrix.compose(spot, turn, size.set(0.5, 0.32, 0.45)),
        );
        landedCount += 1;
        for (let k = 0; k < 8; k += 1)
          particles.emit(
            spot,
            new Vector3(
              Math.cos(k * 0.8) * 1.6,
              0.6 + random(k) * 0.8,
              Math.sin(k * 0.8) * 1.6,
            ),
            sprays.dust,
            0.3,
          );
        const away = Math.hypot(spot.x - hero.x, spot.z - hero.z);
        quake = Math.max(quake, Math.max(0, 0.09 - away * 0.012));
      }
      // The rubble filling the passage behind the collapse's front.
      const front =
        escaping || state.phase === "out" || state.phase === "hatching"
          ? state.front
          : Number.POSITIVE_INFINITY;
      if (front !== lastFront) {
        lastFront = front;
        heap.forEach(([x, z, scale, seed], index) => {
          if (x < front + 1_200) {
            rubble.setMatrixAt(index, hide);
            return;
          }
          turn.setFromEuler(angles.set(seed, seed * 2, seed * 3));
          spot.set(metres(x), scale * 0.5, metres(z));
          rubble.setMatrixAt(
            index,
            matrix.compose(spot, turn, size.set(scale, scale * 0.8, scale)),
          );
        });
        rubble.instanceMatrix.needsUpdate = true;
      }
      // Stones raining from the roof at the front, in a wall of dust.
      const raining = escaping && state.front > exitLine;
      for (let i = 0; i < rain.count; i += 1) {
        if (!raining) {
          rain.setMatrixAt(i, hide);
          continue;
        }
        const cycle = (clock * 1.3 + random(i)) % 1;
        const x = metres(state.front) + 0.2 + random(i * 3) * 1.6;
        const z = hero.z + (random(i * 5) - 0.5) * 5;
        spot.set(x, 4.2 - cycle * cycle * 4.2, z);
        turn.setFromEuler(angles.set(cycle * 9 + i, i, 0));
        rain.setMatrixAt(
          i,
          matrix.compose(
            spot,
            turn,
            size.setScalar(0.12 + random(i * 7) * 0.22),
          ),
        );
      }
      if (raining && random(clock * 60) < 0.5)
        particles.emit(
          new Vector3(
            metres(state.front) + 0.6,
            0.4 + random(clock) * 2.5,
            hero.z + (random(clock * 3) - 0.5) * 4,
          ),
          new Vector3(-0.8, 0.3, 0),
          sprays.dust,
          0.6,
        );
      if (raining)
        quake = Math.max(
          quake,
          Math.max(0, 0.06 - Math.abs(metres(state.front) - hero.x) * 0.006),
        );
      for (const mesh of [falling, landed, rain, rings, shadows])
        mesh.instanceMatrix.needsUpdate = true;
      const shake = quake;
      quake *= Math.exp(-6 * dt);
      ringMaterial.color
        .copy(red)
        .multiplyScalar(0.7 + 0.3 * Math.sin(clock * 18));
      return shake;
    },
  };
}
