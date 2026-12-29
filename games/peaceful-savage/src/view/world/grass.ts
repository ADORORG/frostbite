import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";

import { noise, painted, type Tone } from "../palette.ts";

// Grass, blade by blade: a tuft is seven blades, each bending over under its own weight, dark at the root and pale where the light gets
// through its tip. The wind runs over the whole meadow in slow waves.
export function tuft(blades: number, steps: number): BufferGeometry {
  const random = noise(29);
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let k = 0; k < blades; k += 1) {
    const round = k * 2.39996 + random();
    const high = 0.16 + random() * 0.2;
    const lean = 0.05 + random() * 0.15;
    const half = 0.0048 + random() * 0.0036;
    const root = [Math.cos(round) * 0.035, Math.sin(round) * 0.035];
    const base = at.length / 3;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const wide = half * (1 - t ** 1.7);
      const out = lean * t * t;
      for (const s of [-1, 1]) {
        at.push(
          (root[0] ?? 0) + Math.cos(round) * out - Math.sin(round) * wide * s,
          high * (t - 0.22 * t * t * (lean / 0.12)),
          (root[1] ?? 0) + Math.sin(round) * out + Math.cos(round) * wide * s,
        );
        uv.push((s + 1) / 2, t);
      }
      if (i < steps) {
        const n = base + i * 2;
        index.push(n, n + 1, n + 3, n, n + 3, n + 2);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  // Lit as the ground it stands on is, so the meadow is one field and not a thousand sparks.
  shape.setAttribute(
    "normal",
    new Float32BufferAttribute(
      at.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  return shape;
}

export interface Growing {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export function grass(
  spots: readonly Growing[],
  tone: Tone,
  fine: boolean,
): InstancedMesh {
  const random = noise(83);
  const mesh = new InstancedMesh(
    tuft(fine ? 7 : 5, fine ? 4 : 2),
    painted(
      tone,
      { color: "#ffffff", side: 2, stuff: "leaf" },
      {
        colour:
          "diffuseColor.rgb *= mix(vec3(0.22, 0.3, 0.26), vec3(1.25, 1.2, 0.85), vUv.y) * (0.9 + 0.2 * step(0.5, vUv.x));",
        key: "grass",
        laid: true,
        move: `
  float gust_ = sin(savageClock * 1.1 + instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.22) * 0.5 + 0.5 * sin(savageClock * 2.7 + instanceMatrix[3].x * 1.3);
  float bend_ = position.y * position.y * 2.6;
  transformed.x += (0.35 + gust_) * bend_ * 0.6; transformed.z += gust_ * bend_ * 0.25;`,
      },
    ),
    Math.max(1, spots.length),
  );
  const greens = ["#3c7d3f", "#2f6a3c", "#588f3c", "#4a7c36", "#6f8f42"];
  const matrix = new Matrix4();
  const up = new Vector3(0, 1, 0);
  const colour = new Color();
  spots.forEach((spot, k) => {
    const wide = 0.8 + random() * 0.5;
    matrix.compose(
      new Vector3(spot.x, spot.y - 0.01, spot.z),
      new Quaternion().setFromAxisAngle(up, random() * 6.28),
      new Vector3(
        wide * Math.max(0.55, spot.scale),
        spot.scale * (0.75 + random() * 0.6),
        wide * Math.max(0.55, spot.scale),
      ),
    );
    mesh.setMatrixAt(k, matrix);
    mesh.setColorAt(
      k,
      colour.set(greens[Math.floor(random() * greens.length)] ?? "#3c7d3f"),
    );
  });
  mesh.receiveShadow = true;
  mesh.name = "grass";
  return mesh;
}
