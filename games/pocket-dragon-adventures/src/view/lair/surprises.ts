import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from "three";

import { dropSpots, type DropName, dropNames } from "../../encore.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { loadHoard } from "../treasures/hoard.ts";
import { type Machine, machineLook, machineShape } from "../world/works.ts";
import { createHung, hangs } from "./chariot.ts";
import { giantBeats } from "./giant-beats.ts";

// What Defu had up her sleeves, all over the floor: her codex, a teddy dragon much loved, her mirror, the rocket's plans and a sack of
// $DUN, shaken out of her chariot as she is carried off. Each comes down where it will lie, bounces, rolls and settles, coins ringing after them; and
// each lies there till the little dragon walks up to it, when it leaps up, turns once in the light, and is gone into the backpack.
export interface Surprises {
  readonly group: Group;
  prepare(): void;
  // `s` seconds since the rocket cracked; `got` which have been picked up (bits), and how long ago the last was. Returns the glows after.
  update(
    s: number,
    time: number,
    dt: number,
    got: number,
    glows: Glows,
    from: number,
    fire: Particles,
  ): number;
  hide(): void;
}

const big: Readonly<Record<DropName, number>> = {
  codex: 1.25,
  mirror: 1.1,
  plans: 1.15,
  sack: 1.2,
  teddy: 1.35,
};
// How each lies when it is still: tipped, and which way round.
const lies: Readonly<
  Record<DropName, readonly [number, number, number, number]>
> = {
  codex: [0.12, 0.7, 0.05, 0.1],
  mirror: [-1.45, 0.4, 0, 0.04],
  plans: [0, -0.5, 0, 0.0],
  sack: [0.1, 0.3, 0.06, 0],
  teddy: [-0.12, 0.5, 0.1, 0],
};
const machines: Readonly<Record<DropName, Machine>> = {
  codex: "codex",
  mirror: "mirror",
  plans: "plans",
  sack: "sack",
  teddy: "teddy",
};
const coins = 46;
const chance = (n: number): number => {
  const v = Math.sin(n * 73.3 + 1.9) * 43758.5453;
  return v - Math.floor(v);
};

// How high a thing is that was let go from `high`, `t` seconds ago: down, and up again less each time.
export function bounced(high: number, t: number, spring = 0.36): number {
  if (t <= 0) return high;
  const gravity = 9.8;
  let v = 0;
  let from = high;
  let left = t;
  for (let k = 0; k < 7; k += 1) {
    const down =
      (v + Math.sqrt(v * v + 2 * gravity * Math.max(0, from))) / gravity;
    if (left < down)
      return Math.max(0, from + v * left - (gravity / 2) * left * left);
    left -= down;
    v = (gravity * down - v) * spring;
    from = 0;
    if (v < 0.25) break;
  }
  return 0;
}

export function createSurprises(): Surprises {
  const group = new Group();
  group.name = "surprises";
  group.visible = false;
  const things = dropNames.map((name, k) => {
    const mesh = new Mesh();
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = false;
    group.add(mesh);
    return {
      // When it falls out of her, and how long since it was picked up.
      falls: giantBeats.drops + 0.25 + k * 0.42,
      mesh,
      name,
      rang: 0,
      taken: Number.NaN,
    };
  });
  const purse = new Group();
  group.add(purse);
  let rain: InstancedMesh | null = null;
  let asked = false;
  const spot = new Vector3();
  const hung = createHung();
  const from = new Vector3();
  const push = new Vector3();
  const turn = new Quaternion();
  const laid = new Quaternion();
  const axis = new Vector3();
  const size = new Vector3();
  const matrix = new Matrix4();
  const gold = new Color("#ffd27a");
  const drawCoins = (s: number): void => {
    if (rain === null) return;
    const at = dropSpots.sack;
    for (let k = 0; k < coins; k += 1) {
      const a = chance(k) * Math.PI * 2;
      const r = 0.45 + 1.7 * Math.sqrt(chance(k + 60));
      const falls = giantBeats.drops + 1.7 + 0.9 * chance(k + 20);
      const t = s - falls;
      const out = Math.max(0, Math.min(1, t / 1.5));
      const flat = Math.max(0, Math.min(1, (t - 1.9) / 0.35));
      spot.set(
        at.x / 1000 + Math.cos(a) * r * (0.3 + 0.7 * out),
        0.02 + bounced(5.5 + 2 * chance(k + 9), t, 0.42),
        at.z / 1000 + Math.sin(a) * r * (0.3 + 0.7 * out),
      );
      // Spinning on its edge until it falls over.
      axis.set(Math.cos(a), 0, Math.sin(a));
      turn
        .setFromAxisAngle(axis, (1 - flat) * (1.2 + 9 * Math.max(0, t)))
        .multiply(laid.setFromAxisAngle(push.set(0, 1, 0), k));
      rain.setMatrixAt(
        k,
        matrix.compose(spot, turn, size.setScalar(t > 0 ? 1.15 : 0)),
      );
    }
    rain.instanceMatrix.needsUpdate = true;
  };
  return {
    group,
    hide() {
      group.visible = false;
      for (const thing of things) {
        thing.taken = Number.NaN;
        thing.rang = 0;
      }
    },
    prepare() {
      if (asked) return;
      asked = true;
      for (const { mesh, name } of things) {
        mesh.material = machineLook(machines[name]);
        void machineShape(machines[name]).then((shape) => {
          if (shape !== null) mesh.geometry = shape;
        });
      }
      void loadHoard().then(({ coin }) => {
        rain = new InstancedMesh(coin.geometry, coin.material, coins);
        rain.castShadow = true;
        rain.frustumCulled = false;
        purse.add(rain);
      });
    },
    update(s, time, dt, got, glows, first, fire) {
      group.visible = s > giantBeats.drops;
      if (!group.visible) return first;
      let glow = first;
      things.forEach((thing, k) => {
        const { falls, mesh, name } = thing;
        const t = s - falls;
        const at = dropSpots[name];
        const mine = ((got >> k) & 1) === 1;
        if (!mine) thing.taken = Number.NaN;
        else if (Number.isNaN(thing.taken)) thing.taken = 0;
        else thing.taken += dt;
        const taken = Number.isNaN(thing.taken) ? 0 : thing.taken;
        mesh.visible = t > 0 && !(mine && taken > 0.9);
        if (!mesh.visible) return;
        const far = Math.min(1, t / 1.55);
        // Flung out of her chariot as it swings.
        hangs(falls, falls, hung);
        from.set(hung.at.x, 0, hung.at.z);
        spot
          .set(at.x / 1000, 0, at.z / 1000)
          .sub(from)
          .multiplyScalar(1 - (1 - far) ** 1.6)
          .add(from);
        const high = hung.at.y + 0.7 + 0.5 * chance(k);
        const [tip, round, roll, sunk] = lies[name];
        const y = bounced(high, t, 0.34);
        const still = Math.max(0, Math.min(1, (t - 1.5) / 1.1));
        const tumble = (1 - still) ** 2 * (7 + 2 * chance(k + 3));
        mesh.position.set(spot.x, sunk + y + 0.02 + 0.16 * (1 - still), spot.z);
        mesh.rotation.set(tip + tumble, round + tumble * 0.4, roll, "YXZ");
        mesh.scale.setScalar(big[name]);
        // It rings where it lands.
        const landed = Math.sqrt((2 * high) / 9.8);
        if (t > landed && thing.rang === 0) {
          thing.rang = 1;
          for (let j = 0; j < 8; j += 1)
            fire.emit(
              mesh.position,
              push.set(Math.cos(j * 0.8) * 1.6, 2, Math.sin(j * 0.8) * 1.6),
              sprays.ember,
              0.6,
            );
        }
        if (mine) {
          const u = Math.min(1, taken / 0.9);
          mesh.position.y += 1.5 * Math.sin(u * Math.PI * 0.6);
          mesh.rotation.y += taken * 9;
          mesh.scale.multiplyScalar(1 - u ** 4);
        } else if (s > giantBeats.gone) {
          mesh.position.y += 0.05 + 0.04 * Math.sin(time * 2 + k * 1.7);
          // A light over it, so it is found.
          glows.set(
            glow,
            spot.setY(0.55 + 0.05 * Math.sin(time * 2 + k)),
            1.5 + 0.2 * Math.sin(time * 3 + k),
            gold,
            0.32,
            0,
          );
          glow += 1;
        }
      });
      drawCoins(s);
      return glow;
    },
  };
}
