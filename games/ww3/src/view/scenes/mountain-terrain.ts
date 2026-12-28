import {
  BufferAttribute,
  BufferGeometry,
  InstancedMesh,
  Mesh,
  Object3D,
  SphereGeometry,
  Vector3,
} from "three";

import { summit, trail } from "../../rules/road/climb.ts";
import { across, face, heightAt, mountainAt } from "../../world/land.ts";
import { clay, glow } from "../clay.ts";

// The way up Mt. WAGMI: the hill is part of the island (`world/land.ts`); up its face goes a dirt trail in switchbacks, lit along its edges,
// to the foot of the huge WAGMI letters near the top. Positions on the hill are `u` (out from the crown toward the town) and `v` (across
// the face, to the right as the town sees it).

export { across, face, heightAt, mountainAt } from "../../world/land.ts";

// A point on the hill from (u, v), at ground height plus `lift`.
export function onHill(u: number, v: number, lift = 0): Vector3 {
  const x = mountainAt.x + face.x * u + across.x * v;
  const z = mountainAt.z + face.z * u + across.z * v;
  return new Vector3(x, heightAt(x, z) + lift, z);
}

// The trail's switchbacks, from its foot to the letters (u, v).
const bends: readonly (readonly [number, number])[] = [
  [55, 0],
  [46, 13],
  [37, -11],
  [29, 11],
  [22, -7],
  [19, 0],
];
const legs = bends.slice(1).map((to, at) => {
  const from = bends[at] ?? to;
  return { from, length: Math.hypot(to[0] - from[0], to[1] - from[1]), to };
});
const length = legs.reduce((sum, leg) => sum + leg.length, 0);

// Where on the trail a climb is, `at` of 0 to 2000 (up to the letters at 1000, then back down the same way).
export function trailPoint(at: number, lift = 0.2): Vector3 {
  const up = at <= summit ? at / summit : (trail - at) / summit;
  let left = Math.max(0, Math.min(1, up)) * length;
  for (const leg of legs) {
    if (left <= leg.length || leg === legs.at(-1)) {
      const f = leg.length > 0 ? Math.min(1, left / leg.length) : 0;
      return onHill(
        leg.from[0] + (leg.to[0] - leg.from[0]) * f,
        leg.from[1] + (leg.to[1] - leg.from[1]) * f,
        lift,
      );
    }
    left -= leg.length;
  }
  return onHill(19, 0, lift);
}

// The trail: a strip of dirt laid on the ground up the switchbacks, and small lights along its edges.
export function trailStrip(): {
  readonly strip: Mesh;
  readonly lights: InstancedMesh;
} {
  const steps = 200;
  const points = Array.from({ length: steps + 1 }, (_, n) =>
    trailPoint((n / steps) * summit, 0),
  );
  const corners = new Float32Array((steps + 1) * 6);
  const order: number[] = [];
  const lights = new InstancedMesh(
    new SphereGeometry(0.12, 6, 4),
    glow("#f2c74a", 2.2),
    Math.floor(steps / 4) + 1,
  );
  const place = new Object3D();
  points.forEach((point, n) => {
    const ahead = points[Math.min(steps, n + 1)] ?? point;
    const behind = points[Math.max(0, n - 1)] ?? point;
    const way = ahead.clone().sub(behind).setY(0).normalize();
    const side = new Vector3(-way.z, 0, way.x).multiplyScalar(1.1);
    [-1, 1].forEach((edge, k) => {
      const x = point.x + side.x * edge;
      const z = point.z + side.z * edge;
      corners.set([x, heightAt(x, z) + 0.18, z], (n * 2 + k) * 3);
    });
    if (n < steps)
      order.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2);
    if (n % 4 === 0) {
      const edge = n % 8 === 0 ? 1.25 : -1.25;
      const x = point.x + (side.x / 1.1) * edge;
      const z = point.z + (side.z / 1.1) * edge;
      place.position.set(x, heightAt(x, z) + 0.35, z);
      place.updateMatrix();
      lights.setMatrixAt(n / 4, place.matrix);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(corners, 3));
  geometry.setIndex(order);
  geometry.computeVertexNormals();
  const strip = new Mesh(geometry, clay("#b89a6a", { prints: 0.2 }));
  strip.receiveShadow = true;
  return { lights, strip };
}
