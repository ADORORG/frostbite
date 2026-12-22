import {
  Color,
  ConeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";

import {
  grounds,
  groundRocks,
  lairGate,
  lamps,
  riddleStone,
} from "../../rules/places.ts";
import { lampOrder } from "../../rules/riddles.ts";
import { has } from "../../rules/state.ts";
import type { Lair, PlayState } from "../../rules/types.ts";
import { lampSigns } from "../../script/riddles.ts";
import type { Glows } from "../fx/glow.ts";
import { rockShape } from "../fx/rocks.ts";
import type { Lamp } from "../lights.ts";
import { dressed } from "../treasures/looks.ts";
import { floorOf, metres, neonColours, setDown } from "./build.ts";
import { acidPools } from "./acid-pools.ts";
import { ground } from "./grounds-look.ts";
import { nightSky } from "./night.ts";
import { buildOutsideTower } from "./outside-tower.ts";
import { buildSign } from "./signs.ts";

// Outside Defu's Lair, by night: cracked black ground with acid glowing down in its cracks, pools of it round the edges, crooked crystals,
// and across the north the Lair itself, all bulges and horns, its windows alight and its mouth shut. The riddle stone stands in the middle,
// its four lamps round it, and the door's lock waits for three keys.
export interface Place {
  readonly group: Group;
  // Moves it on; adds its lamps and its glows (from `from`, returning how many).
  update(
    state: PlayState,
    lair: Lair,
    time: number,
    dt: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
  ): number;
}

const chance = (k: number): number => {
  const v = Math.sin(k * 91.7 + 13.3) * 43758.5453;
  return v - Math.floor(v);
};
const flameTop = new Color("#ffd88a");
const lampLight = new Color("#ffb45a");
const spot = new Vector3();

export function buildGrounds(detail: number): Place & {
  // How far open the door stands (0 to 1).
  open(share: number): void;
} {
  const group = new Group();
  group.name = "grounds";
  const middle = new Vector3(0, 0, metres(grounds.z0 + grounds.z1) / 2);
  const sky = nightSky("#24103c", "#8a3aff", new Vector3(-0.5, 0.52, -0.72));
  sky.position.copy(middle);
  const wide = {
    x0: -60_000,
    x1: 60_000,
    z0: grounds.z0 - 30_000,
    z1: grounds.z1 + 40_000,
  };
  const floor = floorOf(wide, "vec3(0.0)", ground);
  group.add(sky, floor);
  // The Lair's front, its mouth over the door.
  const front = setDown("Fortress", { x: 0, z: lairGate.z - 1_600 });
  const doors = [
    setDown("DoorL", { x: 0, z: lairGate.z - 900 }),
    setDown("DoorR", { x: 0, z: lairGate.z - 900 }),
  ] as const;
  const lock = setDown("Lock", { x: 0, z: lairGate.z - 640 });
  group.add(front, ...doors, lock, buildOutsideTower());
  const keysIn = (["KeyMoon", "KeyDrop", "KeyStar"] as const).map((name, k) => {
    const key = setDown(name, null, 0, 0.7);
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    key.position.set(Math.cos(a) * 0.33, 2.5 + Math.sin(a) * 0.33, 0.24);
    key.rotation.x = Math.PI / 2 - 1.2;
    key.visible = false;
    lock.add(key);
    return key;
  });
  const stone = setDown("Monolith", riddleStone);
  group.add(stone);
  const dark = dressed(
    new MeshStandardMaterial({ color: "#2a2440", roughness: 0.5 }),
    "float lean_ = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.2);\n  totalEmissiveRadiance += vec3(0.35, 0.18, 0.7) * lean_ * 0.35;",
  );
  // The rocks nothing walks through, and a jagged rim of more beyond the edge of the ground.
  groundRocks.forEach((box, k) => {
    for (let j = 0; j < 4; j += 1) {
      const rock = new Mesh(
        rockShape(0.9 + 0.5 * chance(k * 9 + j), k * 5 + j, 1, 2),
        dark,
      );
      rock.position.set(
        metres(box.x0 + box.x1) / 2 + (chance(k * 7 + j) - 0.5) * 1.9,
        0.35 + 0.3 * j * chance(j + k),
        metres(box.z0 + box.z1) / 2 + (chance(k * 3 + j + 5) - 0.5) * 1.9,
      );
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    }
  });
  const shards = new InstancedMesh(
    new ConeGeometry(0.5, 1, 5),
    dark,
    Math.round(90 + 60 * detail),
  );
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const size = new Vector3();
  for (let k = 0; k < shards.count; k += 1) {
    // Along the west, south and east sides, just outside the ground.
    const t = k / shards.count;
    const side = Math.floor(t * 3);
    const u = (t * 3) % 1;
    const off = 0.6 + chance(k) * 7;
    const x = side === 0 ? -18 - off : side === 1 ? 18 + off : -20 + 40 * u;
    const z =
      side === 2 ? metres(grounds.z1) + off : metres(grounds.z0) + 36 * u;
    if (side === 2 && Math.abs(x) < 3) continue;
    const tall = 1.2 + 3.6 * chance(k + 40) * Math.min(1, off / 3 + 0.4);
    turn.setFromAxisAngle(
      spot.set(chance(k + 2) - 0.5, 0, chance(k + 3) - 0.5).normalize(),
      0.5 * chance(k + 4),
    );
    shards.setMatrixAt(
      k,
      matrix.compose(
        new Vector3(x, tall * 0.42, z),
        turn,
        size.set(0.8 + chance(k + 5), tall, 0.8 + chance(k + 6)),
      ),
    );
  }
  group.add(shards);
  const pools = acidPools();
  group.add(pools.group);
  // The four lamps, each with its sign, and whether it burns.
  const signs: Object3D[] = lamps.map((at, k) => {
    // Turned to face the middle of the ground.
    const facing = Math.atan2(-at.x, riddleStone.z + 6_000 - at.z);
    const lamp = setDown("Lamp", at, facing);
    const sign = buildSign(lampSigns[k] ?? "star", 0.44);
    sign.position.set(0, 0.82, 0.26);
    lamp.add(sign);
    group.add(lamp);
    return sign;
  });
  const burning = lamps.map((at) => ({
    at: new Vector3(metres(at.x), 1.75, metres(at.z)),
    colour: lampLight,
    flicker: 1,
    power: 0,
    reach: 9,
  }));
  const doorLamp = {
    at: new Vector3(0, 3, metres(lairGate.z) + 2.4),
    colour: new Color(neonColours.pink),
    flicker: 0,
    power: 7,
    reach: 12,
  };
  const stoneLamp = {
    at: new Vector3(metres(riddleStone.x), 1.4, metres(riddleStone.z) + 1),
    colour: new Color(neonColours.teal),
    flicker: 0.2,
    power: 3.4,
    reach: 6,
  };
  return {
    group,
    open(share) {
      doors[0].position.x = -2.3 * share;
      doors[1].position.x = 2.3 * share;
      lock.position.y = 3.6 * share;
      lock.visible = share < 0.95;
    },
    update(state, lair, time, _dt, glows, from, lights) {
      let glow = from;
      lamps.forEach((_, k) => {
        const lit = has(lair.lamps, k);
        const lamp = burning[k];
        if (lamp === undefined) return;
        lamp.power = lit ? 7 + Math.sin(time * 11 + k) * 0.8 : 0;
        if (lit)
          for (let j = 0; j < 5; j += 1) {
            const up = (time * 1.3 + j * 0.2) % 1;
            spot
              .copy(lamp.at)
              .add(
                size.set(
                  0.1 * Math.sin(time * 7 + j * 2),
                  0.05 + 0.5 * up,
                  0.1 * Math.cos(time * 6 + j),
                ),
              );
            glows.set(
              glow,
              spot,
              0.75 * (1 - 0.6 * up),
              flameTop,
              0.7 * (1 - up),
              1,
            );
            glow += 1;
          }
        // The one whose turn it is says nothing: that would give the riddle away. All of them shine a little.
        const sign = signs[k];
        if (sign !== undefined)
          sign.scale.setScalar(
            0.44 * (1 + (lit ? 0.12 : 0.04) * Math.sin(time * 3 + k)),
          );
        if (lamp.power > 0) lights.push(lamp);
      });
      keysIn.forEach((key, k) => {
        key.visible = has(lair.keys, k);
      });
      glow = pools.update(time, glows, glow);
      lights.push(doorLamp, stoneLamp);
      // All three lamps lit, the riddle is done with.
      stoneLamp.power =
        lair.lamps === lampOrder.reduce((all: number, k) => all | (1 << k), 0)
          ? 1
          : 3.4 + 0.6 * Math.sin(time * 2);
      doorLamp.power =
        6 + (lair.keys === 7 ? 4 * Math.abs(Math.sin(time * 3)) : 0);
      void state;
      return glow;
    },
  };
}
