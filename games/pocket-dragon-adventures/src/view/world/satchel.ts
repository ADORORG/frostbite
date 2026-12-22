import {
  Euler,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";

import { satchelSpot } from "../../rules/satchel.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Particles } from "../fx/particles.ts";
import { sprays } from "../fx/particles.ts";
import { loadTreasures, type Treasures } from "../treasures/load.ts";
import { halo } from "./relics.ts";
import { heightAt } from "./relief.ts";

// The hoard of $DUN in the shrine's corner: a great golden pot with dragons for handles, heaped over and spilling a hill of coins, with
// crowns, goblets and cut gems lying in it, all in a warm gold glow. Taken, the pot bursts and it rains coins: hundreds pour down round the
// dragon, bounce, ring and roll, and are gone (and the page flies some of them to the backpack).
export interface Satchel {
  readonly group: Group;
  update(
    state: PlayState,
    time: number,
    dt?: number,
    hero?: Vector3,
    fire?: Particles,
  ): void;
}

// How long the coins rain for, and how long each lies before it goes.
export const rainSeconds = 5.2;
const fallFrom = 2.6;
const gravity = 9.8;
const heaped = 460;
const raining = 260;

const wild = (n: number): number => {
  const s = Math.sin(n * 91.345 + 7.77) * 43758.5453;
  return s - Math.floor(s);
};
const hidden = new Matrix4().makeScale(0, 0, 0);
const matrix = new Matrix4();
const spot = new Vector3();
const push = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
const angles = new Euler();

// The hill of coins: how high it stands `r` metres out from under the pot.
const hill = (r: number, round: number): number =>
  0.42 *
  Math.max(0, 1 - r / 1.28) ** 1.25 *
  (0.86 + 0.14 * Math.sin(round * 3 + 1) + 0.05 * Math.sin(round * 7 + r * 9));

export function heap(
  treasures: Treasures,
  gold: MeshStandardMaterial,
): Object3D {
  const all = new Group();
  const { geometry } = treasures.mesh("Coin");
  const coins = new InstancedMesh(geometry, gold, heaped);
  coins.castShadow = true;
  for (let k = 0; k < heaped; k += 1) {
    const round = k * 2.39996;
    // Most in the hill round the pot, the rest heaped up in its mouth.
    const mouth = k % 6 === 0;
    const r = mouth
      ? 0.36 * Math.sqrt(wild(k))
      : 0.4 + 0.92 * Math.pow(wild(k), 0.75);
    spot.set(
      Math.cos(round) * r,
      mouth
        ? 0.8 + 0.2 * (1 - r / 0.36) + wild(k + 3) * 0.03
        : hill(r, round) + 0.012 + 0.03 * wild(k + 9),
      Math.sin(round) * r,
    );
    turn.setFromEuler(
      angles.set(
        (wild(k + 1) - 0.5) * 0.9,
        wild(k + 2) * 6,
        (wild(k + 4) - 0.5) * 0.9,
      ),
    );
    coins.setMatrixAt(k, matrix.compose(spot, turn, size.setScalar(1.35)));
  }
  // The mound itself, packed too deep to see into.
  const under = new PlaneGeometry(2.5, 2.5, 30, 30).rotateX(-Math.PI / 2);
  const top_ = under.getAttribute("position");
  const paint = new Float32Array(top_.count * 4);
  for (let i = 0; i < top_.count; i += 1) {
    const px = top_.getX(i);
    const pz = top_.getZ(i);
    const r = Math.hypot(px, pz);
    top_.setY(i, hill(r, Math.atan2(pz, px)) - 0.035 + 0.02 * wild(i));
    paint.set([0.13, 0.07, 0.015, 0], i * 4);
  }
  under.setAttribute("color", new Float32BufferAttribute(paint, 4));
  under.computeVertexNormals();
  all.add(coins, new Mesh(under, gold), treasures.copy("Pot"));
  // What else lies in it: a crown, goblets, gems.
  const lie = (
    name: Parameters<Treasures["copy"]>[0],
    round: number,
    r: number,
    lean: number,
    big: number,
  ): void => {
    const thing = treasures.copy(name);
    thing.position.set(
      Math.cos(round) * r,
      hill(r, round) + 0.03,
      Math.sin(round) * r,
    );
    thing.rotation.set(lean, round, lean * 0.6);
    thing.scale.setScalar(big);
    all.add(thing);
  };
  lie("Crown", 1.1, 0.74, 0.45, 1.6);
  lie("Goblet", 2.1, 0.8, 1.35, 1.5);
  lie("Goblet", 0.35, 0.9, 0.2, 1.5);
  lie("Heart", 1.62, 0.86, 1.1, 0.9);
  return all;
}

export function buildSatchel(): Satchel {
  const group = new Group();
  group.name = "satchel";
  const bag = new Group();
  const glow = halo("#ffcf5a");
  glow.scale.setScalar(3);
  glow.position.y = 0.6;
  bag.add(glow);
  group.add(bag);
  const x = satchelSpot.x / 1000;
  const z = satchelSpot.z / 1000;
  group.position.set(x, heightAt(x, z), z);
  // Its handles to either side as the dragon comes up to it.
  bag.rotation.y = -0.6;
  const grand = 1.4;
  let rain: InstancedMesh | null = null;
  void loadTreasures().then((treasures) => {
    const coin = treasures.mesh("Coin");
    const { material } = coin;
    if (!(material instanceof MeshStandardMaterial)) return;
    bag.add(heap(treasures, material));
    rain = new InstancedMesh(coin.geometry, material, raining);
    rain.frustumCulled = false;
    rain.visible = false;
    group.add(rain);
  });
  let takenAt = -1;
  let lastTick = -1;
  const from = new Vector3();
  // One coin of the rain, `t` seconds after the hoard was taken: when it lets go, where it comes down, its bounces, its roll.
  const falling = (k: number, t: number): void => {
    if (rain === null) return;
    const born = wild(k) * (rainSeconds - 2.6);
    const s = t - born;
    if (s < 0) {
      rain.setMatrixAt(k, hidden);
      return;
    }
    const round = k * 2.39996;
    const r = 0.25 + 2.4 * Math.sqrt(wild(k + 5));
    const height = fallFrom + wild(k + 6) * 0.9;
    const down = Math.sqrt((2 * height) / gravity);
    let y = 0;
    let along = 0;
    if (s < down) y = height - (gravity / 2) * s * s;
    else {
      // Three bounces, each lower, going outward.
      let left = s - down;
      let speed = gravity * down * (0.42 + 0.16 * wild(k + 7));
      for (let b = 0; b < 3 && y === 0; b += 1) {
        const air = (2 * speed) / gravity;
        if (left < air) {
          y = speed * left - (gravity / 2) * left * left;
          along += left * 0.5;
          break;
        }
        along += air * 0.5;
        left -= air;
        speed *= 0.42;
      }
    }
    const settled = y === 0 && s > down;
    const gone = Math.max(0, Math.min(1, (t - rainSeconds + 0.7) / 0.7));
    spot.set(
      from.x + Math.cos(round) * (r + along * 0.5),
      y + 0.02,
      from.z + Math.sin(round) * (r + along * 0.5),
    );
    turn.setFromEuler(
      settled
        ? angles.set(0.1 * wild(k), k, 0)
        : angles.set(s * (9 + 8 * wild(k + 8)) + k, k, s * 5),
    );
    rain.setMatrixAt(
      k,
      matrix.compose(spot, turn, size.setScalar(1.5 * (1 - gone))),
    );
  };
  return {
    group,
    update(state, time, dt = 0, hero, fire) {
      if (state.tick < lastTick || !state.satchel) takenAt = -1;
      lastTick = state.tick;
      if (state.satchel && takenAt < 0) {
        takenAt = time;
        from
          .copy(hero ?? group.position)
          .sub(group.position)
          .setY(0);
        if (fire !== undefined)
          for (let k = 0; k < 60; k += 1) {
            const round = k * 2.399;
            spot.copy(group.position).setY(group.position.y + 0.8);
            fire.emit(
              spot,
              push.set(
                Math.cos(round) * (1 + 2 * wild(k)),
                2.5 + 3 * wild(k + 2),
                Math.sin(round) * (1 + 2 * wild(k)),
              ),
              k % 3 === 0 ? sprays.spark : sprays.ember,
              0.3,
            );
          }
      }
      const t = takenAt < 0 ? -1 : time - takenAt;
      const burst = t < 0 ? 0 : Math.min(1, t / 0.45);
      group.visible = t < rainSeconds;
      bag.visible = burst < 1;
      bag.position.y = burst * 0.5;
      bag.scale.setScalar(
        grand * (1 + 0.35 * Math.sin(burst * Math.PI) - burst * burst),
      );
      glow.material.opacity = 0.45 + 0.12 * Math.sin(time * 3);
      if (rain === null) return;
      rain.visible = t >= 0 && t < rainSeconds;
      if (!rain.visible || dt === 0) return;
      for (let k = 0; k < raining; k += 1) falling(k, t);
      rain.instanceMatrix.needsUpdate = true;
    },
  };
}
