import {
  type BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";

import { brass, harlequin, painted, stripes } from "./rocket-paint.ts";

// What Defu's rocket is made of: thirty metres of it, from the five bells of its engine by way of a harlequin tank and a long glass belly
// ribbed in gold to a striped nose. Metres, standing on the ground.
export const belly = { from: 9, to: 24.4 } as const;
export const noseTop = 29.4;

const lathe = (
  points: readonly (readonly [number, number])[],
  round = 56,
): BufferGeometry => {
  // Through the points, smoothly.
  const curve = new CatmullRomCurve3(
    points.map(([r, y]) => new Vector3(r, y, 0)),
    false,
    "centripetal",
  );
  return new LatheGeometry(
    curve.getPoints(points.length * 6).map((p) => new Vector2(p.x, p.y)),
    round,
  );
};
// How wide the belly is at a height.
export const bellyWide = (y: number): number => {
  const t = (y - belly.from) / (belly.to - belly.from);
  return 2.7 + 0.09 * Math.sin(Math.PI * t) - 0.4 * t * t;
};

const ringAt = (y: number, r: number, thick: number): Mesh => {
  const ring = new Mesh(
    new TorusGeometry(r, thick, 10, 72).rotateX(Math.PI / 2),
    brass,
  );
  ring.position.y = y;
  return ring;
};

// One fin: out from the hull in a long curl to a point that hooks up.
function finShape(): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(2.2, 7.8);
  shape.bezierCurveTo(3.3, 6.4, 4.7, 5.2, 4.85, 3.4);
  shape.bezierCurveTo(4.95, 2.2, 4.7, 1.2, 4.3, 0.02);
  shape.bezierCurveTo(4.0, 1.1, 3.4, 1.9, 2.5, 2.3);
  shape.bezierCurveTo(2.0, 2.5, 1.7, 2.6, 1.4, 2.6);
  shape.lineTo(1.9, 5);
  shape.closePath();
  return new ExtrudeGeometry(shape, {
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.07,
    bevelThickness: 0.1,
    curveSegments: 14,
    depth: 0.12,
  }).translate(0, 0, -0.06);
}

export function buildHull(): {
  readonly group: Group;
  readonly glass: Mesh;
  readonly bells: MeshStandardMaterial;
} {
  const group = new Group();
  const tank = new Mesh(
    lathe([
      [1.0, 1.7],
      [1.55, 2.2],
      [2.12, 3.6],
      [2.5, 5.6],
      [2.66, 7.6],
      [2.7, belly.from],
    ]),
    painted(harlequin),
  );
  const nose = new Mesh(
    lathe([
      [bellyWide(belly.to), belly.to],
      [2.12, 25.4],
      [1.72, 26.8],
      [1.12, 28.1],
      [0.5, 29],
      [0.02, noseTop],
    ]),
    painted(stripes),
  );
  const floor = new Mesh(
    new CylinderGeometry(2.62, 2.62, 0.12, 48),
    new MeshStandardMaterial({
      color: "#2a2438",
      metalness: 0.6,
      roughness: 0.4,
    }),
  );
  floor.position.y = belly.from + 0.05;
  const tip = new Mesh(
    new SphereGeometry(0.16, 16, 12),
    new MeshStandardMaterial({ color: "#ff3a2a", emissive: "#ff2a16" }),
  );
  tip.position.y = noseTop + 0.72;
  const spike = new Mesh(new CylinderGeometry(0.035, 0.07, 0.8, 8), brass);
  spike.position.y = noseTop + 0.3;
  group.add(tank, nose, floor, tip, spike);
  for (const [y, r, thick] of [
    [belly.from, 2.72, 0.17],
    [belly.to, bellyWide(belly.to) + 0.02, 0.15],
    [14.1, bellyWide(14.1) + 0.01, 0.08],
    [19.3, bellyWide(19.3) + 0.01, 0.08],
    [5.6, 2.52, 0.07],
    [2.2, 1.58, 0.1],
    [28.2, 1.08, 0.06],
  ] as const)
    group.add(ringAt(y, r, thick));
  // The ribs of its belly.
  const rib = new TubeGeometry(
    new CatmullRomCurve3(
      Array.from({ length: 9 }, (_, k) => {
        const y = belly.from + ((belly.to - belly.from) * k) / 8;
        return new Vector3(bellyWide(y) + 0.03, y, 0);
      }),
    ),
    32,
    0.075,
    7,
  );
  for (let k = 0; k < 8; k += 1) {
    const one = new Mesh(rib, brass);
    one.rotation.y = (k / 8) * Math.PI * 2;
    group.add(one);
  }
  // Four fins, on the diagonals.
  const fin = finShape();
  const enamel = new MeshStandardMaterial({
    color: "#b3121f",
    emissive: "#2a0206",
    metalness: 0.35,
    roughness: 0.32,
  });
  for (let k = 0; k < 4; k += 1) {
    const one = new Mesh(fin, enamel);
    one.rotation.y = Math.PI / 4 + (k * Math.PI) / 2;
    group.add(one);
  }
  // Its engine: one great bell and four round it, glowing inside.
  const bell = lathe(
    [
      [0.3, 1.5],
      [0.34, 1.2],
      [0.62, 0.55],
      [0.82, 0],
    ],
    28,
  );
  const bells = new MeshStandardMaterial({
    color: "#4a3a34",
    emissive: "#ff5a16",
    emissiveIntensity: 0.12,
    metalness: 0.85,
    roughness: 0.35,
    side: 2,
  });
  for (let k = 0; k < 5; k += 1) {
    const one = new Mesh(bell, bells);
    const a = (k * Math.PI) / 2;
    one.position.set(
      k === 4 ? 0 : Math.cos(a) * 1.02,
      k === 4 ? 0.35 : 0.6,
      k === 4 ? 0 : Math.sin(a) * 1.02,
    );
    one.scale.setScalar(k === 4 ? 1 : 0.62);
    group.add(one);
  }
  // Rivets round its two great rings, and round windows in the nose.
  const studs = new InstancedMesh(new SphereGeometry(0.06, 8, 6), brass, 72);
  const matrix = new Matrix4();
  const still = new Quaternion();
  const one = new Vector3(1, 1, 1);
  for (let k = 0; k < 72; k += 1) {
    const a = ((k % 36) / 36) * Math.PI * 2;
    const low = k < 36;
    const r = low ? 2.88 : bellyWide(belly.to) + 0.16;
    studs.setMatrixAt(
      k,
      matrix.compose(
        new Vector3(
          Math.cos(a) * r,
          low ? belly.from : belly.to,
          Math.sin(a) * r,
        ),
        still,
        one,
      ),
    );
  }
  group.add(studs);
  const pane = new MeshStandardMaterial({
    color: "#0a2030",
    emissive: "#ffb84a",
    emissiveIntensity: 0.9,
    roughness: 0.1,
  });
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const port = new Group();
    port.add(
      new Mesh(new TorusGeometry(0.42, 0.09, 10, 28), brass),
      new Mesh(new SphereGeometry(0.4, 18, 12).scale(1, 1, 0.3), pane),
    );
    port.position.set(Math.sin(a) * 1.92, 26.1, Math.cos(a) * 1.92);
    port.rotation.set(-0.28, a, 0, "YXZ");
    group.add(port);
  }
  const glass = new Mesh(
    lathe(
      Array.from({ length: 7 }, (_, k) => {
        const y = belly.from + ((belly.to - belly.from) * k) / 6;
        return [bellyWide(y), y] as const;
      }),
    ),
    new MeshStandardMaterial({
      color: "#bff4ff",
      depthWrite: false,
      emissive: "#2a6a7a",
      emissiveIntensity: 0.25,
      opacity: 0.17,
      roughness: 0.04,
      side: 2,
      transparent: true,
    }),
  );
  glass.renderOrder = 4;
  group.add(glass);
  group.traverse((part) => {
    if (part instanceof Mesh && part !== glass) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });
  return { bells, glass, group };
}
