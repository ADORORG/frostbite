import {
  type Bone,
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { type ElderPictures, measures } from "./load.ts";
import { type ElderClock, hangingLook } from "./looks.ts";

// What an age has hung on it: a long beard from its chin and down its jaw, a mane down the back of its neck, two whiskers as long as a wing
// finger, and the gold rings some folk or other once put on its horns.
const chance = (n: number): number => {
  const s = Math.sin(n * 41.7 + 2.3) * 43758.5453;
  return s - Math.floor(s);
};
const cuts = 6;

// A strand card: from `at`, out along `way` and then down with its weight, `long` metres of it and `wide` across. `hang` tells the shader
// how far down it a place is, how long it is, and which one it is.
function card(
  at: Vector3,
  way: Vector3,
  long: number,
  wide: number,
  turn: number,
  seed: number,
): BufferGeometry {
  const spots: number[] = [];
  const uvs: number[] = [];
  const hang: number[] = [];
  const index: number[] = [];
  const side = new Vector3(Math.cos(turn), 0, Math.sin(turn));
  const spot = new Vector3();
  for (let j = 0; j <= cuts; j += 1) {
    const t = j / cuts;
    spot
      .copy(at)
      .addScaledVector(way, long * 0.32 * (1 - (1 - t) ** 2))
      .add(new Vector3(0, -long * t ** 1.25 * 0.94, 0));
    for (const s of [-1, 1]) {
      const half = (s * wide * (1 - 0.35 * t)) / 2;
      spots.push(spot.x + side.x * half, spot.y, spot.z + side.z * half);
      uvs.push(s < 0 ? 0 : 1, t);
      hang.push(t, long, seed);
    }
    if (j === cuts) continue;
    const n = j * 2;
    index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(spots, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  shape.setAttribute("hang", new Float32BufferAttribute(hang, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

const merged = (shapes: BufferGeometry[]): BufferGeometry =>
  mergeGeometries(shapes) ?? new BufferGeometry();

// Puts a thing drawn in the beast's own measure on a bone, where it is at rest.
function hung(mesh: Mesh, bone: Bone, joints: Map<string, Vector3>): Mesh {
  const joint = joints.get(bone.name);
  if (joint !== undefined) mesh.position.copy(joint).negate();
  bone.add(mesh);
  mesh.castShadow = true;
  return mesh;
}

export function dressElder(
  bones: ReadonlyMap<string, Bone>,
  joints: Map<string, Vector3>,
  pictures: ElderPictures,
  clock: ElderClock,
): void {
  const on = (
    name: string,
    shapes: BufferGeometry[],
    look: Mesh["material"],
  ) => {
    const bone = bones.get(name);
    if (bone !== undefined) hung(new Mesh(merged(shapes), look), bone, joints);
  };
  const { chin, nose, rings } = measures;
  const grey = hangingLook(pictures, clock, "#b9b5a2", true);
  const mossy = hangingLook(pictures, clock, "#77794f", true);
  // The beard: longest at the chin, thinning back along both sides of the jaw.
  const beard: BufferGeometry[] = [];
  for (let k = 0; k < 64; k += 1) {
    const back = chance(k) ** 1.6;
    const side = k % 2 === 0 ? 1 : -1;
    const at = new Vector3(
      side * (0.02 + 0.09 * chance(k + 50) + 0.24 * back),
      chin.y + 0.1 + 0.26 * back,
      chin.z - 0.02 - 1.05 * back + 0.05 * (chance(k + 20) - 0.5),
    );
    const way = new Vector3(side * 0.22, 0, 0.5 * (1 - back) - 0.2).normalize();
    beard.push(
      card(
        at,
        way,
        (1.75 - 1.15 * back) * (0.65 + 0.5 * chance(k + 9)),
        0.26 + 0.1 * chance(k + 4),
        chance(k + 7) * Math.PI,
        chance(k + 3),
      ),
    );
  }
  on("jaw", beard.slice(0, 46), grey);
  on("jaw", beard.slice(46), mossy);
  // The mane, down the back of its neck, either side of the plates.
  const neck = [
    {
      bone: "neck4",
      from: new Vector3(0, 6.55, 0.78),
      to: new Vector3(0, 5.75, 0.64),
    },
    {
      bone: "neck3",
      from: new Vector3(0, 5.75, 0.64),
      to: new Vector3(0, 5.1, 0.78),
    },
    {
      bone: "neck2",
      from: new Vector3(0, 5.1, 0.78),
      to: new Vector3(0, 4.35, 0.62),
    },
  ];
  for (const { bone, from, to } of neck) {
    const mane = Array.from({ length: 22 }, (_, k) => {
      const side = k % 2 === 0 ? 1 : -1;
      const at = from.clone().lerp(to, chance(k + from.y));
      at.x += side * (0.1 + 0.12 * chance(k + 31));
      return card(
        at,
        new Vector3(side * 0.5, 0.1, -0.7).normalize(),
        0.7 + 0.5 * chance(k + 13),
        0.24,
        chance(k + 17) * Math.PI,
        chance(k + 23),
      );
    });
    on(bone, mane, bone === "neck2" ? mossy : grey);
  }
  // Its whiskers.
  const whiskers = [1, -1].map((side) => {
    const at = nose.clone().multiply(new Vector3(side, 1, 1));
    const way = [0, 0.3, 0.75, 1.3, 1.9, 2.4].map(
      (r) =>
        new Vector3(
          at.x + side * (0.62 * r - 0.09 * r * r),
          at.y + 0.18 * Math.sin(r * 1.7) - 0.3 * r * r * 0.42,
          at.z + 0.16 * Math.sin(r * 1.4) - 0.2 * r,
        ),
    );
    const tube = new TubeGeometry(new CatmullRomCurve3(way), 34, 0.036, 6);
    const spots = tube.getAttribute("position");
    const uv = tube.getAttribute("uv");
    const hang: number[] = [];
    const middle = new Vector3();
    const curve = new CatmullRomCurve3(way);
    for (let i = 0; i < spots.count; i += 1) {
      const t = uv.getX(i);
      // Thinner and thinner to its end.
      curve.getPointAt(Math.min(1, t), middle);
      const thin = 1 - 0.86 * t;
      spots.setXYZ(
        i,
        middle.x + (spots.getX(i) - middle.x) * thin,
        middle.y + (spots.getY(i) - middle.y) * thin,
        middle.z + (spots.getZ(i) - middle.z) * thin,
      );
      hang.push(t, 1.6, side * 0.4 + 0.5);
    }
    tube.setAttribute("hang", new Float32BufferAttribute(hang, 3));
    tube.computeVertexNormals();
    return tube;
  });
  on("head", whiskers, hangingLook(pictures, clock, "#8c7f5c", false));
  const gold = new MeshStandardMaterial({
    color: "#d9a13a",
    metalness: 1,
    roughness: 0.34,
  });
  const turn = new Quaternion();
  on(
    "head",
    rings.map((ring, k) => {
      const shape = new TorusGeometry(
        ring.wide + 0.02,
        k === 1 ? 0.028 : 0.045,
        10,
        28,
      );
      shape.applyQuaternion(
        turn.setFromUnitVectors(new Vector3(0, 0, 1), ring.way),
      );
      return shape.translate(ring.at.x, ring.at.y, ring.at.z);
    }),
    gold,
  );
}
