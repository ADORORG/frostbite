import {
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  type MeshPhysicalMaterial,
  type Object3D,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";

import { type Drink, type Holding, type Snack, ways } from "./eating.ts";
import { plain } from "./matter.ts";

// What a hand holds to eat or drink, in the hand itself: a thing for each bite gone out of it, or a cup with what is left in it. Made the
// first time that hand holds one.
export interface Handful {
  readonly group: Group;
  show(holding: Holding | null): void;
}

const drinks: Readonly<Record<Drink, string>> = {
  coffee: "#4a2612",
  juice: "#f29a20",
  water: "#cfeaf5",
};
const lathe = (
  points: readonly (readonly [number, number])[],
  stuff: MeshPhysicalMaterial,
  sides = 24,
): Mesh =>
  new Mesh(
    new LatheGeometry(
      points.map(([r, y]) => new Vector2(r, y)),
      sides,
    ),
    stuff,
  );
const cups = plain("#f4efe4", { clearcoat: 0.6, roughness: 0.35, side: 2 });

// Presses round bites out of a shape: what is nearer a bite's middle than its size is pushed back to its edge.
function bitten(
  shape: SphereGeometry,
  bites: readonly (readonly [number, number, number, number])[],
): SphereGeometry {
  const at = shape.getAttribute("position");
  const p = new Vector3();
  const middle = new Vector3();
  for (const [x, y, z, r] of bites)
    for (let i = 0; i < at.count; i += 1) {
      p.fromBufferAttribute(at, i);
      const far = p.distanceTo(middle.set(x, y, z));
      if (far > r) continue;
      p.lerp(middle, 1 - r / Math.max(far, 1e-4));
      at.setXYZ(i, p.x * 0.98, p.y, p.z * 0.98);
    }
  shape.computeVertexNormals();
  return shape;
}

const models: Readonly<
  Record<Exclude<Snack, "drink">, (bites: number) => Object3D>
> = {
  apple: (bites) =>
    new Mesh(
      bitten(
        new SphereGeometry(0.037, 32, 24),
        (
          [
            [0, 0.036, 0.012, 0.019],
            [0.004, 0.034, -0.016, 0.018],
            [-0.018, 0.028, 0.002, 0.018],
          ] as const
        ).slice(0, bites),
      ),
      plain("#b5221c", { clearcoat: 0.7, roughness: 0.35 }),
    ),
  toast: (bites) => {
    // A ring of dough with sugar on it, as the café makes them.
    const slice = new SphereGeometry(1, 32, 20);
    slice.scale(0.044, 0.046, 0.0095);
    return new Mesh(
      bitten(
        slice,
        (
          [
            [-0.016, 0.047, 0, 0.018],
            [0.016, 0.047, 0, 0.018],
            [0, 0.036, 0, 0.019],
          ] as const
        ).slice(0, bites),
      ),
      plain("#c98a45", { roughness: 0.9 }),
    );
  },
};

// How a thing lies in the right hand: standing toward the thumb, or, between finger and thumb, on out along the fingers and flat to it.
const gripped = new Quaternion().setFromAxisAngle(
  new Vector3(0, 0, 1),
  Math.PI / 2,
);
const pinched = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(
    new Vector3(0, 0, -1),
    new Vector3(0, -1, 0),
    new Vector3(-1, 0, 0),
  ),
);

export function handful(): Handful {
  const group = new Group();
  group.name = "handful";
  const kept = new Map<string, Object3D>();
  const have = (name: string, make: () => Object3D): Object3D => {
    const known = kept.get(name) ?? make();
    if (!kept.has(name)) group.add(known);
    kept.set(name, known);
    return known;
  };
  return {
    group,
    show(holding) {
      group.visible = holding !== null;
      for (const one of kept.values()) one.visible = false;
      if (holding === null) return;
      const { drink, left, size, what } = holding;
      group.quaternion.copy(ways[what].hold === "pinch" ? pinched : gripped);
      group.scale.setScalar(Math.max(0.001, size));
      if (what !== "drink") {
        const bites = Math.min(3, Math.round((1 - left) * 4));
        have(`${what}-${String(bites)}`, () => models[what](bites)).visible =
          true;
        return;
      }
      have("cup", () =>
        lathe(
          [
            [0, 0],
            [0.026, 0],
            [0.028, 0.004],
            [0.036, 0.112],
            [0.0375, 0.115],
            [0.035, 0.1145],
            [0.0265, 0.008],
            [0, 0.007],
          ],
          cups,
        ),
      ).visible = true;
      const colour = drinks[drink ?? "water"];
      const inside = have(`in it ${colour}`, () =>
        lathe(
          [
            [0, 0.009],
            [0.0255, 0.009],
            [0.034, 0.1],
            [0, 0.1],
          ],
          plain(colour, { clearcoat: 1, roughness: 0.15 }),
        ),
      );
      inside.visible = left > 0.02;
      inside.scale.y = Math.max(0.01, left);
    },
  };
}
