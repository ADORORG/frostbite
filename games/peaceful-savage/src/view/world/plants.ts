import {
  type BufferGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { taperedTube } from "../body/tube.ts";
import { noise, painted, type Tone } from "../palette.ts";

// Things that grow. Leaves are drawn in sprays: a card carries a dozen leaves round its twig, cut out leaf by leaf, each with its rib and
// its own shade; thousands of sprays, every one facing out from the heart of its crown, make a tree that is a mass of leaves and not a
// ball. They stir in the wind.
const spray = `
vec4 spray_(vec2 p, float own) {
  float best = -1.0, tone_ = 0.0, rib = 0.0;
  for (int i = 0; i < 11; i++) {
    float n = float(i); float a = n * 2.399 + own * 6.28; float r = 0.16 + 0.05 * n; float s = 0.30 - 0.008 * n;
    vec2 c = vec2(cos(a), sin(a)) * r; vec2 d = p - c; float b = a + (hash_(vec3(n, own, 2.0)) - 0.5) * 1.5;
    vec2 q = vec2(d.x * cos(b) + d.y * sin(b), -d.x * sin(b) + d.y * cos(b)) / s;
    float wide = 0.52 * (1.0 - q.x * q.x) * (1.0 - 0.32 * q.x); float in_ = wide - abs(q.y);
    if (abs(q.x) < 1.0 && in_ > 0.0) { best = 1.0; tone_ = 0.62 + 0.76 * hash_(vec3(n, own, 7.0)); rib = smoothstep(0.07, 0.0, abs(q.y)) + 0.35 * smoothstep(0.8, 1.0, abs(sin((q.x * 5.0 + abs(q.y) * 3.0) * 3.1416))); }
  }
  return vec4(best, tone_, rib, 0.0);
}`;

export function foliage(tone: Tone, glow = 0.05): MeshStandardMaterial {
  return painted(
    tone,
    { color: "#ffffff", stuff: "leaf" },
    {
      colour: `
  float own_ = hash_(floor(vPlant * 7.0));
  vec4 leaf_ = spray_(vUv * 2.0 - 1.0, own_);
  if (leaf_.x < 0.0) discard;
  diffuseColor.rgb *= leaf_.y * (0.72 + 0.4 * leaf_.z);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.2, 0.7), own_ * 0.5);`,
      glow: `totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)};`,
      head: `varying vec3 vPlant;\n${spray}`,
      key: "spray",
      laid: true,
      move: `
  #ifdef USE_INSTANCING
    vPlant = instanceMatrix[3].xyz;
  #else
    vPlant = position;
  #endif
  transformed.x += sin(savageClock * 1.3 + vPlant.x * 1.7 + vPlant.z) * 0.05 * (uv.y + 0.3);
  transformed.y += cos(savageClock * 1.7 + vPlant.z * 1.9) * 0.03 * uv.x;`,
      vertexHead: "varying vec3 vPlant;",
    },
  );
}

export interface Crown {
  readonly at: Vector3;
  // How many sprays, how big each, and the colours they are picked from.
  readonly count: number;
  readonly radii: Vector3;
  readonly size: number;
  readonly tints: readonly string[];
}

// Clothes a set of crowns (trees, bushes, a planter) in sprays of leaves, all in one draw.
export function clothe(
  crowns: readonly Crown[],
  material: MeshStandardMaterial,
  seed: number,
): InstancedMesh {
  const random = noise(seed);
  const total = crowns.reduce((sum, crown) => sum + crown.count, 0);
  const mesh = new InstancedMesh(
    new PlaneGeometry(1, 1),
    material,
    Math.max(1, total),
  );
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const spin = new Quaternion();
  const ahead = new Vector3(0, 0, 1);
  const out = new Vector3();
  const at = new Vector3();
  const tint = new Color();
  let n = 0;
  for (const crown of crowns)
    for (let k = 0; k < crown.count; k += 1) {
      const high = 1 - 2 * ((k + 0.5) / crown.count);
      const round = k * 2.39996 + random() * 0.7;
      const flat = Math.sqrt(Math.max(0, 1 - high * high));
      out.set(Math.cos(round) * flat, high, Math.sin(round) * flat);
      at.copy(out)
        .multiply(crown.radii)
        .multiplyScalar(0.72 + random() * 0.32)
        .add(crown.at);
      out
        .add(
          new Vector3(
            random() - 0.5,
            random() - 0.35,
            random() - 0.5,
          ).multiplyScalar(1.1),
        )
        .normalize();
      turn.setFromUnitVectors(ahead, out);
      turn.multiply(spin.setFromAxisAngle(ahead, random() * 6.28));
      const size = crown.size * (0.7 + random() * 0.6);
      mesh.setMatrixAt(n, matrix.compose(at, turn, new Vector3(size, size, 1)));
      // Lit from above, dark beneath.
      const shade = 0.5 + 0.5 * (high * 0.5 + 0.5) + (random() - 0.5) * 0.2;
      mesh.setColorAt(
        n,
        tint
          .set(
            crown.tints[Math.floor(random() * crown.tints.length)] ?? "#2f5a4c",
          )
          .multiplyScalar(shade),
      );
      n += 1;
    }
  mesh.receiveShadow = true;
  mesh.name = "leaves";
  return mesh;
}

// The dark heart of a crown, so no sky shows through where it should not.
export function hearts(
  crowns: readonly Crown[],
  tone: Tone,
  share = 0.66,
  color = "#101a1c",
): InstancedMesh {
  const mesh = new InstancedMesh(
    new SphereGeometry(1, 10, 8),
    painted(tone, { color, stuff: "turf" }),
    Math.max(1, crowns.length),
  );
  const matrix = new Matrix4();
  crowns.forEach((crown, k) => {
    mesh.setMatrixAt(
      k,
      matrix.compose(
        crown.at,
        new Quaternion(),
        crown.radii.clone().multiplyScalar(share),
      ),
    );
  });
  return mesh;
}

export interface Bole {
  readonly shape: BufferGeometry;
  readonly tips: readonly Vector3[];
}

// A trunk and its boughs, a metre being a metre, forking until they are twigs.
export function bole(seed: number, high: number, forks: number): Bole {
  const random = noise(seed);
  const parts: BufferGeometry[] = [];
  const tips: Vector3[] = [];
  const grow = (
    from: Vector3,
    way: Vector3,
    long: number,
    thick: number,
    left: number,
  ): void => {
    const points = [from.clone()];
    const heading = way.clone().normalize();
    let at = from.clone();
    for (let step = 0; step < 4; step += 1) {
      heading
        .add(
          new Vector3(
            (random() - 0.5) * 0.4,
            0.1 - 0.03 * step,
            (random() - 0.5) * 0.4,
          ),
        )
        .normalize();
      at = at.clone().addScaledVector(heading, long / 4);
      points.push(at);
    }
    parts.push(
      taperedTube(points, {
        radius: (t) =>
          thick * (1 - t * 0.45) +
          (left === forks ? thick * 0.7 * Math.max(0, 0.18 - t) * 5 : 0),
        sides: left === forks ? 9 : left > 1 ? 6 : 4,
      }),
    );
    if (left === 0) {
      tips.push(at);
      return;
    }
    const branches = left === forks ? 4 : 3;
    const turned = random() * 6.28;
    for (let k = 0; k < branches; k += 1) {
      const a = turned + (k / branches) * 6.28 + random() * 0.6;
      const out = new Vector3(Math.cos(a), 0.55 + random() * 0.5, Math.sin(a));
      grow(
        k === 0 ? at : (points[2 + (k % 3)] ?? at),
        out.add(heading.clone().multiplyScalar(0.7)),
        long * (0.6 + random() * 0.18),
        thick * 0.55,
        left - 1,
      );
    }
  };
  grow(
    new Vector3(0, -0.2, 0),
    new Vector3(0, 1, 0),
    high,
    high * 0.075,
    forks,
  );
  return {
    shape: mergeGeometries(parts) ?? new SphereGeometry(0.2),
    tips,
  };
}

// A plant of long arching leaves springing from one root (in a pot, or by a wall).
export function rosette(
  leaves: number,
  long: number,
  wide: number,
  seed: number,
): BufferGeometry {
  const random = noise(seed);
  const parts = Array.from({ length: leaves }, (_, k) => {
    const blade = new PlaneGeometry(1, 1, 4, 8).translate(0, 0.5, 0);
    const at = blade.getAttribute("position");
    const own = 0.75 + random() * 0.5;
    const up = 0.35 + 0.75 * ((k * 0.618) % 1);
    for (let i = 0; i < at.count; i += 1) {
      const t = at.getY(i);
      const x = at.getX(i);
      const half =
        wide * Math.sin(Math.min(1, t * 1.05 + 0.08) * Math.PI) ** 0.7;
      const reach = t * long * own;
      at.setXYZ(
        i,
        x * half * 2,
        reach * up -
          t * t * long * 0.42 * (1.2 - up) +
          Math.abs(x) * half * 0.6,
        reach * (1.05 - up * 0.55),
      );
    }
    blade.rotateY(k * 2.39996 + random() * 0.3);
    return blade;
  });
  const made = mergeGeometries(parts) ?? new PlaneGeometry(0.2, 0.2);
  made.computeVertexNormals();
  return made;
}

export const planted = (
  shape: BufferGeometry,
  material: MeshStandardMaterial,
  at: Vector3,
): Mesh => {
  const mesh = new Mesh(shape, material);
  mesh.position.copy(at);
  mesh.castShadow = true;
  return mesh;
};
