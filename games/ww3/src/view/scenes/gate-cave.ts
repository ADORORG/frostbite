import {
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  type MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { scatter } from "../../world/scatter.ts";
import { metal } from "../clay.ts";
import { createFlames, type Fire, flicker } from "../flames.ts";
import { caveArt } from "./cave-art.ts";
import { crystalField, type CrystalSpot } from "./crystals.ts";
import { floorOf, hall, radius, tunnel, wallAt } from "./cave-shape.ts";
import { pools, shaft } from "./cave-water.ts";
import { rockPaint, weather } from "./rock.ts";

// The cave the Fate Gate stands in, as old as the island: a long winding-walled way through the rock, stone teeth hanging from its roof and
// standing up to meet them, torches on its walls with what people painted by them long ago, black pools on its floor that hold the fire;
// and at its end a hall as high as a church, a crack in its roof letting one shaft of daylight down on the gate. A few crystals grow in
// the dark between.

function wayWalls(paint: MeshStandardMaterial): Mesh {
  const [round, long] = [56, 150];
  const places = new Float32Array((round + 1) * (long + 1) * 3);
  const order: number[] = [];
  const from = tunnel.mouth + 4;
  for (let j = 0; j <= long; j += 1)
    for (let i = 0; i <= round; i += 1) {
      const a = (i / round) * Math.PI * 2;
      const z = from + (j / long) * (tunnel.far - from);
      const far = wallAt(a, z);
      const x = Math.cos(a) * far;
      const y = tunnel.y + Math.sin(a) * far;
      places.set([x, y, z], (j * (round + 1) + i) * 3);
      if (i === round || j === long) continue;
      const at = j * (round + 1) + i;
      order.push(
        at,
        at + round + 1,
        at + 1,
        at + 1,
        at + round + 1,
        at + round + 2,
      );
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(places, 3));
  shape.setIndex(order);
  shape.computeVertexNormals();
  const made = new Mesh(shape, paint);
  // (For the great shadows of the opening's titles.)
  made.receiveShadow = true;
  return made;
}

function ground(): Mesh {
  const shape = new PlaneGeometry(110, 260, 74, 170).rotateX(-Math.PI / 2);
  shape.translate(0, 0, tunnel.far / 2 - 25);
  const at = shape.getAttribute("position");
  for (let n = 0; n < at.count; n += 1)
    at.setY(n, floorOf(at.getX(n), at.getZ(n)) - 0.04);
  shape.computeVertexNormals();
  const made = new Mesh(
    shape,
    rockPaint({ bright: "#75675a", dark: "#2e2721" }),
  );
  made.receiveShadow = true;
  return made;
}

// A tooth of stone, its foot on the origin and its point up.
function tooth(): BufferGeometry {
  const shape = new ConeGeometry(0.62, 4, 12, 9, true).translate(0, 2, 0);
  const at = shape.getAttribute("position");
  for (let n = 0; n < at.count; n += 1) {
    const y = at.getY(n);
    const much =
      (1 - (y / 4) * 0.35) *
      (1 + 0.2 * Math.sin(y * 5 + Math.atan2(at.getZ(n), at.getX(n)) * 2));
    at.setXYZ(n, at.getX(n) * much, y, at.getZ(n) * much);
  }
  shape.computeVertexNormals();
  return shape;
}

function teeth(): InstancedMesh {
  const many = 170;
  const made = new InstancedMesh(
    tooth(),
    rockPaint({ bright: "#9a8a74", dark: "#40362c" }),
    many,
  );
  const place = new Object3D();
  for (let n = 0; n < many; n += 1) {
    const inWay = n < 104;
    const hang = n % 3 !== 0;
    const z = inWay
      ? tunnel.mouth + 8 + scatter(n, 141) * (tunnel.far - tunnel.mouth - 14)
      : hall.z + (scatter(n, 141) - 0.5) * 62;
    const x = inWay
      ? hang
        ? (scatter(n, 142) - 0.5) * 13
        : (n % 2 === 0 ? 1 : -1) * (5.4 + scatter(n, 142) * 2)
      : (n % 2 === 0 ? 1 : -1) * (19 + scatter(n, 142) * 16);
    const roof = inWay
      ? tunnel.y + Math.sqrt(Math.max(4, tunnel.radius ** 2 - x * x)) + 0.9
      : hall.high *
          Math.sqrt(Math.max(9, radius ** 2 - x * x - (z - hall.z) ** 2)) -
        0.5;
    const big = (inWay ? 0.35 : 1) + scatter(n, 143) * (inWay ? 0.75 : 1.8);
    place.position.set(x, hang ? roof : floorOf(x, z) - 0.2, z);
    place.rotation.set(hang ? Math.PI : 0, n, (scatter(n, 144) - 0.5) * 0.14);
    place.scale.set(
      big,
      big * (hang ? 0.7 + scatter(n, 145) : 0.5 + scatter(n, 145) * 0.5),
      big,
    );
    place.updateMatrix();
    made.setMatrixAt(n, place.matrix);
  }
  made.frustumCulled = false;
  return made;
}

// The torches down the way: on the walls, turn and turn about.
const torches: readonly Fire[] = Array.from({ length: 12 }, (_, n) => {
  const z = 42 + n * 12.4;
  const wall = wallAt(n % 2 === 0 ? 0 : Math.PI, z);
  return {
    high: 1.7,
    wide: 0.95,
    x: (n % 2 === 0 ? 1 : -1) * (wall - 1.6),
    y: 4.5,
    z,
  };
});

function brackets(): Group {
  const made = new Group();
  const shaft = new CylinderGeometry(0.1, 0.06, 1.5, 8).translate(0, -0.7, 0);
  const bowl = new CylinderGeometry(0.3, 0.14, 0.4, 10, 1, true).translate(
    0,
    0.05,
    0,
  );
  const arm = new CylinderGeometry(0.05, 0.05, 1.9, 6)
    .rotateZ(Math.PI / 2)
    .translate(0.9, -0.75, 0);
  const shape = mergeGeometries([shaft, bowl, arm]);
  const iron = metal("#3a3432");
  for (const { x, y, z } of torches) {
    const one = new Mesh(shape, iron);
    one.position.set(x, y, z);
    one.rotation.y = x > 0 ? 0 : Math.PI;
    made.add(one);
  }
  return made;
}

// Crystals, a few, where the torchlight does not reach.
const hues = ["#7ff0ff", "#b89cff"] as const;
const crystalSpots = (hue: number): readonly CrystalSpot[] =>
  Array.from({ length: 9 }, (_, n) => {
    const seed = n * 7 + hue * 31;
    const side = n % 2 === 0 ? 1 : -1;
    const z = 47 + n * 15 + hue * 6;
    // Out of the wall, a little below its middle.
    const low = -0.32 + scatter(seed, 162) * 0.2;
    const far = wallAt(side > 0 ? low : Math.PI - low, z) - 0.1;
    return {
      at: new Vector3(
        side * Math.cos(low) * far,
        tunnel.y + Math.sin(low) * far,
        z,
      ),
      out: new Vector3(-side, 0.7, (scatter(seed, 163) - 0.5) * 0.6),
      size: 0.8 + scatter(seed, 164) * 1.1,
    };
  });

export interface Cave {
  readonly group: Group;
  // Moves the fires on, the light of the nearest falling on whatever is by the camera (at `z` down the way),
  // kept down by `dark` (0 to 1).
  update(time: number, z: number, dark: number): void;
}

export function createCave(): Cave {
  const group = new Group();
  const art = caveArt();
  const walls = rockPaint({
    side: DoubleSide,
    ...(art === null ? {} : { frieze: { high: 5.2, low: 1.9, map: art } }),
  });
  const shell = new SphereGeometry(
    radius,
    110,
    46,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  );
  shell.scale(1, hall.high, 1);
  weather(shell, 6.5, (at) => at.clone().normalize());
  shell.translate(0, 0, hall.z);
  const dome = new Mesh(
    shell,
    rockPaint({
      bright: "#84735f",
      hole: { from: 18, r: tunnel.radius + 0.6, y: tunnel.y },
      side: DoubleSide,
    }),
  );
  const water = pools();
  const fires = createFlames(torches);
  const day = shaft();
  day.position.set(3, 22, 2);
  day.rotation.z = 0.12;
  // The light of the torches nearest the camera, and one more for the crystals' own.
  const near = [0, 1, 2].map(() => {
    const light = new PointLight("#ff9a4a", 0, 26, 1.5);
    group.add(light);
    return light;
  });
  group.add(
    dome,
    wayWalls(walls),
    ground(),
    teeth(),
    brackets(),
    water.mesh,
    fires.mesh,
    day,
    ...hues.map((hue, at) => crystalField(crystalSpots(at), hue, 0.22)),
  );
  return {
    group,
    update(time, z, dark) {
      water.time.value = time;
      fires.update(time, 1.05);
      const order = torches
        .map((one, n) => ({ far: Math.abs(one.z - (z - 6)), n, one }))
        .sort((a, b) => a.far - b.far);
      near.forEach((light, at) => {
        const lit = order[at];
        if (lit === undefined) return;
        light.position.set(lit.one.x * 0.82, lit.one.y + 0.9, lit.one.z);
        // (Fading before it goes to the next, so no wall jumps.)
        const fade = Math.max(0, Math.min(1, (26 - lit.far) / 12));
        light.intensity = 62 * flicker(time, lit.n) * fade * (1 - 0.72 * dark);
      });
    },
  };
}
