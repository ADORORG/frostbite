import {
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";

import { glowing, noise, painted, type Tone } from "../palette.ts";
import { bluebell, daisy, flowerPaint, lupin, poppy } from "./flowers.ts";
import { grass, type Growing } from "./grass.ts";
import { groundAt, lawnAt, onPorch, pond, steps } from "./ground.ts";
import { sheet } from "./house-shell.ts";
import { onRoad, road, roadWide } from "./road.ts";
import { stairAt } from "./stair.ts";
import { forest, hedges } from "./woods.ts";

export { groundAt, pond } from "./ground.ts";

// The meadow at the red rim of town: rolling ground (level with the house beside it, lower before the porch, rising to the hill where the
// giant sly snake gathers) under real grass that moves in waves, the book's wildflowers in drifts, the winding road of warm stone, the
// hedges, and the wood standing all along its edges. (The night sky over it is the sky's own.)
export interface Meadow {
  readonly group: Group;
}

function terrain(tone: Tone): Mesh {
  // The grass goes all round the house (and dips out of the way under its floors and its porch).
  const geometry = new PlaneGeometry(64, 58, 192, 174);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute("position");
  for (let at = 0; at < position.count; at += 1) {
    const x = position.getX(at);
    const z = position.getZ(at) - 4.5;
    const house = Math.abs(x) < 11.6 && z > 0.5 && z < 13.5;
    const porch =
      onPorch(x, z) ||
      (Math.abs(x) < steps.wide && z < -5.4 && z > steps.from - 1.5);
    position.setXYZ(
      at,
      x,
      house ? -0.06 : lawnAt(x, z) - (porch ? 0.25 : 0),
      z,
    );
  }
  geometry.computeVertexNormals();
  const ground = new Mesh(
    geometry,
    painted(tone, { color: "#3f6e36", stuff: "turf" }),
  );
  ground.receiveShadow = true;
  return ground;
}

// The pond's shore: river stones, large and small, half in the water.
function shore(tone: Tone, amount: number): InstancedMesh {
  const random = noise(63);
  const count = Math.round(110 * Math.max(0.4, amount));
  const mesh = new InstancedMesh(
    new SphereGeometry(1, 14, 10),
    painted(tone, { color: "#8d8798", stuff: "stone" }),
    count,
  );
  const tints = ["#ffffff", "#cbb9a8", "#a9a2c0", "#d9cbb8"];
  for (let k = 0; k < count; k += 1) {
    const a = (k / count) * Math.PI * 2 + random() * 0.12;
    const out = 0.74 + random() * 0.2;
    const x = pond.x + Math.cos(a) * pond.wide * out;
    const z = pond.z + Math.sin(a) * pond.deep * out;
    const size = 0.07 + random() ** 2 * 0.17;
    mesh.setMatrixAt(
      k,
      new Matrix4().compose(
        new Vector3(x, pond.level + size * 0.12, z),
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), random() * 6),
        new Vector3(size * (1 + random() * 0.6), size * 0.55, size),
      ),
    );
    mesh.setColorAt(k, new Color(tints[k % tints.length] ?? "#ffffff"));
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// The road itself (road.ts), laid with stone, a small light let into its edge every few paces.
function lane(tone: Tone): Group {
  const group = new Group();
  const lights: Vector3[] = [];
  const rows = Array.from({ length: 111 }, (_, k) => {
    const t = k / 110;
    const at = road.getPointAt(t);
    const way = road.getTangentAt(t);
    if (k % 5 === 2)
      for (const s of [-1, 1])
        lights.push(
          new Vector3(
            at.x - way.z * s * (roadWide + 0.05),
            0,
            at.z + way.x * s * (roadWide + 0.05),
          ),
        );
    return Array.from({ length: 9 }, (_unused, q): [number, number, number] => {
      const off = ((q / 8) * 2 - 1) * roadWide * (1 + 0.05 * Math.sin(k * 1.7));
      const [x, z] = [at.x - way.z * off, at.z + way.x * off];
      return [x, groundAt(x, z) + (Math.abs(q - 4) === 4 ? -0.04 : 0.035), z];
    });
  });
  const stones = new Mesh(
    sheet(rows),
    painted(tone, { color: "#a87f52", side: 2, stuff: "flags" }),
  );
  stones.receiveShadow = true;
  const studs = new InstancedMesh(
    new SphereGeometry(0.045, 8, 6),
    glowing("#ffbe5c", 2.4),
    lights.length,
  );
  lights.forEach((at, k) => {
    studs.setMatrixAt(
      k,
      new Matrix4().makeTranslation(at.x, groundAt(at.x, at.z) + 0.05, at.z),
    );
  });
  group.add(stones, studs);
  return group;
}

// Whether any of the raised stair lies within a hand of a spot.
const stairNear = (x: number, z: number): number =>
  Math.max(
    ...[-0.25, 0.25].flatMap((off) => [
      stairAt(x + off, z),
      stairAt(x, z + off),
    ]),
  );

// Somewhere in the grass: off the road, the porch, the pond, the steps and the house.
function somewhere(random: () => number, near: boolean): [number, number] {
  for (let tries = 0; tries < 20; tries += 1) {
    const x = (random() - 0.5) * 32;
    const z = near ? -0.4 - random() * 15 : 18.6 - random() * 45.6;
    const house = z > -0.3 && z < 14.4 && Math.abs(x) < 12.6;
    const shell = z > -2.5 && z < 0 && (x < -4.4 || x > 12);
    const wet =
      Math.hypot((x - pond.x) / pond.wide, (z - pond.z) / pond.deep) < 1.05;
    if (
      !house &&
      !shell &&
      !wet &&
      !onPorch(x, z) &&
      !onRoad(x, z) &&
      stairNear(x, z) === 0 &&
      Math.hypot((x - 9.4) / 2, z / 1.6) > 1 &&
      !(Math.abs(x) < 2.9 && z > -7.7 && z < 0)
    )
      return [x, z];
  }
  return [15, -20];
}

// A drift of one flower: a few dozen together, thinning out at the edges, as flowers grow.
function drifts(
  make: BufferGeometry,
  tone: Tone,
  count: number,
  colours: readonly string[],
  size: number,
  seed: number,
): InstancedMesh {
  const random = noise(seed);
  const mesh = new InstancedMesh(make, flowerPaint(tone), Math.max(1, count));
  const matrix = new Matrix4();
  let [cx, cz] = [0, 0];
  let spread = 1;
  for (let k = 0; k < count; k += 1) {
    if (k % 26 === 0) {
      [cx, cz] = somewhere(random, k % 52 === 0);
      spread = 0.8 + random() * 1.8;
    }
    const a = random() * 6.28;
    const r = spread * Math.sqrt(random()) * (0.4 + random() * 0.8);
    let [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
    // (Never where the family stands to be chosen, nor between them and the eye.)
    const lineUp = (at: number, to: number): boolean =>
      Math.abs(at) < 3.1 && to > -11.6;
    for (
      let tries = 0;
      tries < 12 &&
      (onRoad(x, z, 0.1) ||
        onPorch(x, z) ||
        (z > -2.4 && z < 14.4) ||
        lineUp(x, z));
      tries += 1
    )
      [x, z] = somewhere(random, true);
    const scale = size * (0.7 + random() * 0.6);
    matrix.compose(
      new Vector3(x, groundAt(x, z) - 0.01, z),
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), random() * 6.28),
      new Vector3(scale, scale * (0.85 + random() * 0.35), scale),
    );
    mesh.setMatrixAt(k, matrix);
    mesh.setColorAt(
      k,
      new Color(colours[Math.floor(random() * colours.length)] ?? "#ffffff"),
    );
  }
  mesh.name = "flowers";
  return mesh;
}

export function buildMeadow(tone: Tone, amount: number, detail = 2): Meadow {
  const group = new Group();
  group.add(terrain(tone), lane(tone), shore(tone, amount));
  const random = noise(81);
  const spots = Array.from(
    { length: Math.round(23_000 * amount) },
    (_, k): Growing => {
      const [x, z] = somewhere(random, k % 5 < 3);
      // Mown short before the porch and round the house, long out in the meadow.
      const mown =
        z > -1 ||
        (Math.abs(x) < 7 && z > -12) ||
        onRoad(x, z, 0.7) ||
        Math.hypot(x, z + 18) < 3;
      return {
        scale: mown ? 0.42 : 0.85 + random() * 0.7,
        x,
        y: groundAt(x, z),
        z,
      };
    },
  );
  group.add(grass(spots, tone, detail > 1));
  const many = (n: number): number => Math.round(n * amount);
  group.add(
    drifts(
      lupin(),
      tone,
      many(560),
      ["#3f56d8", "#6a3fd0", "#8f3fc8", "#3a7fe0", "#c04fb8"],
      1.35,
      85,
    ),
    drifts(
      poppy(),
      tone,
      many(420),
      ["#d8301c", "#e2461f", "#c8202a"],
      1.15,
      86,
    ),
    drifts(daisy(), tone, many(620), ["#fbf4e6", "#ffffff"], 1.1, 88),
    drifts(bluebell(), tone, many(300), ["#5b7fe8", "#7b6be0"], 1.2, 90),
  );
  group.add(hedges(tone, amount), forest(tone, amount));
  return { group };
}
