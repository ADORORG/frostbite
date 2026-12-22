import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";

import { noise } from "../paint.ts";
import { solid } from "./kit.ts";
import { heightAt } from "./relief.ts";
import { surfacing } from "./stone.ts";

// What grows on the savanna: dry gold grass in drifts, and flat-topped trees.
const random = (n: number): number => {
  const s = Math.sin(n * 91.3 + 17.7) * 43758.5453;
  return s - Math.floor(s);
};

// One tuft of dry grass: long thin blades from one root, arching over.
export function tuftShape(): BufferGeometry {
  const points: number[] = [];
  for (let b = 0; b < 11; b += 1) {
    const a = b * 2.4;
    const lean = 0.12 + 0.3 * random(b);
    const high = 0.55 + 0.45 * random(b + 40);
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const at = (t: number, side: number): number[] => {
      const thin = 0.011 * (1 - t * t);
      return [
        cx * (0.03 + lean * t * t) - cz * side * thin,
        high * t * (1 - 0.16 * t * t),
        cz * (0.03 + lean * t * t) + cx * side * thin,
      ];
    };
    for (const [t0, t1] of [
      [0, 0.45],
      [0.45, 0.8],
      [0.8, 1],
    ] as const) {
      points.push(...at(t0, -1), ...at(t0, 1), ...at(t1, 1));
      if (t1 < 1) points.push(...at(t0, -1), ...at(t1, 1), ...at(t1, -1));
    }
  }
  const tuft = new BufferGeometry();
  tuft.setAttribute("position", new Float32BufferAttribute(points, 3));
  tuft.computeVertexNormals();
  return tuft;
}

const golds = ["#c9a050", "#b58a3c", "#d8b868", "#9c8440"].map(
  (name) => new Color(name),
);
const matrix = new Matrix4();
const turn = new Quaternion();
const up = new Vector3(0, 1, 0);

export function dryGrass(
  count: number,
  centre: Vector3,
  bare: (x: number, z: number) => boolean,
): InstancedMesh {
  const grass = new InstancedMesh(
    tuftShape(),
    new MeshStandardMaterial({ roughness: 0.85, side: DoubleSide }),
    count,
  );
  for (let i = 0; i < count; i += 1) {
    // In drifts, thicker here and there.
    const a = random(i) * Math.PI * 2;
    const r = 3 + 34 * random(i + 0.5) ** 0.8;
    const x = centre.x - 5 + Math.cos(a) * r;
    const z = centre.z + Math.sin(a) * r;
    const thick = noise(x * 0.35, z * 0.35, 6);
    const size = bare(x, z) || thick < 0.36 ? 0 : 0.55 + thick * 0.75;
    matrix.compose(
      new Vector3(x, heightAt(x, z) - 0.03, z),
      turn.setFromAxisAngle(up, random(i * 3) * 6.28),
      new Vector3(size, size * (0.8 + 0.4 * random(i * 7)), size),
    );
    grass.setMatrixAt(i, matrix);
    grass.setColorAt(i, golds[i % golds.length] ?? new Color("#c9a050"));
  }
  grass.receiveShadow = true;
  return grass;
}

// A spray of small leaves, a metre across, lying nearly flat as an acacia's do.
function sprayShape(): BufferGeometry {
  const points: number[] = [];
  for (let k = 0; k < 18; k += 1) {
    const a = k * 2.4;
    const r = 0.5 * Math.sqrt((k + 0.5) / 18);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = 0.1 * (random(k) - 0.5) + 0.12 * (0.25 - r * r) * 2;
    const b = random(k + 9) * 6.28;
    const [dx, dz] = [Math.cos(b) * 0.1, Math.sin(b) * 0.1];
    points.push(
      x - dx,
      y,
      z - dz,
      x - dz * 0.55,
      y + 0.03,
      z + dx * 0.55,
      x + dx,
      y - 0.02,
      z + dz,
      x - dx,
      y,
      z - dz,
      x + dx,
      y - 0.02,
      z + dz,
      x + dz * 0.55,
      y + 0.03,
      z - dx * 0.55,
    );
  }
  const spray = new BufferGeometry();
  spray.setAttribute("position", new Float32BufferAttribute(points, 3));
  spray.computeVertexNormals();
  return spray;
}

// The flat-topped trees: a trunk that forks and forks again, spreading, under tiers of small leaves lit gold along their edges.
export function acacias(places: readonly Vector3[], amount: number): Group {
  const group = new Group();
  const wood = new MeshStandardMaterial({
    ...surfacing("rock"),
    color: "#8a5a40",
  });
  const boughs: BufferGeometry[] = [];
  const crowns: Vector3[] = [];
  places.forEach((place, t) => {
    const lean = (random(t) - 0.5) * 0.9;
    const fork = place.clone().add(new Vector3(lean * 0.5, 1.7, lean * 0.3));
    boughs.push(
      new TubeGeometry(
        new CatmullRomCurve3([
          place.clone().setY(-0.2),
          place.clone().add(new Vector3(lean * 0.1, 0.8, 0.08)),
          fork,
        ]),
        8,
        0.2,
        9,
      ),
    );
    for (let b = 0; b < 5; b += 1) {
      const a = (b / 5) * Math.PI * 2 + random(t * 9 + b) * 0.8;
      const reach = 1.5 + random(t * 5 + b) * 1.3;
      const end = fork
        .clone()
        .add(
          new Vector3(
            Math.cos(a) * reach,
            1.8 + random(t + b * 3) * 0.7,
            Math.sin(a) * reach,
          ),
        );
      const bend = fork
        .clone()
        .lerp(end, 0.45)
        .add(new Vector3(0, 0.42, 0));
      boughs.push(
        new TubeGeometry(new CatmullRomCurve3([fork, bend, end]), 7, 0.085, 6),
      );
      crowns.push(
        end,
        fork
          .clone()
          .lerp(end, 0.75)
          .setY(end.y + 0.25),
      );
      for (const side of [-0.7, 0.7]) {
        const twig = bend
          .clone()
          .add(
            new Vector3(
              Math.cos(a + side) * reach * 0.62,
              1.05 + random(b + side) * 0.3,
              Math.sin(a + side) * reach * 0.62,
            ),
          );
        boughs.push(
          new TubeGeometry(new CatmullRomCurve3([bend, twig]), 3, 0.04, 5),
        );
        crowns.push(twig);
      }
    }
  });
  group.add(solid(boughs, wood));
  const each = Math.max(5, Math.round(13 * amount));
  const leaves = new InstancedMesh(
    sprayShape(),
    new MeshStandardMaterial({ roughness: 0.8, side: DoubleSide }),
    crowns.length * each,
  );
  const greens = ["#5c6a30", "#74783a", "#47562a", "#8a8240"].map(
    (name) => new Color(name),
  );
  crowns.forEach((crown, c) => {
    for (let k = 0; k < each; k += 1) {
      const n = c * 31 + k;
      const a = random(n) * 6.28;
      const r = 0.95 * Math.sqrt(random(n + 0.3));
      const size = 0.65 + 0.5 * random(n + 0.7);
      matrix.compose(
        crown
          .clone()
          .add(
            new Vector3(
              Math.cos(a) * r,
              0.1 + 0.28 * random(n + 0.9) - r * 0.14,
              Math.sin(a) * r,
            ),
          ),
        turn.setFromAxisAngle(up, random(n * 3) * 6.28),
        new Vector3(size, size, size),
      );
      leaves.setMatrixAt(n - c * 31 + c * each, matrix);
      leaves.setColorAt(
        c * each + k,
        greens[n % greens.length] ?? new Color("#5c6a30"),
      );
    }
  });
  leaves.castShadow = true;
  group.add(leaves);
  return group;
}
