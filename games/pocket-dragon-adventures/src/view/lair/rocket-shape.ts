import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";

import { dressed } from "../treasures/looks.ts";
import { bakedLook } from "../world/baked.ts";
import yard from "../world/data/yard.json" with { type: "json" };
import { machineLook, machineShape, surfaced } from "../world/works.ts";
import { brass } from "./rocket-paint.ts";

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

// A quarter of the hull's plates is one picture, wound round it four times: how far round from the front, and how far down from the top.
function plated(
  shape: BufferGeometry,
  from: number,
  to: number,
): BufferGeometry {
  const at = shape.getAttribute("position");
  const uv = shape.getAttribute("uv");
  for (let i = 0; i < at.count; i += 1)
    uv.setXY(i, uv.getX(i) * 4, (to - at.getY(i)) / (to - from));
  return shape;
}

// Sets a machine down in a mesh of its own as soon as it is read.
function machine(name: "engine" | "fin", look = machineLook(name)): Mesh {
  const mesh = new Mesh(new BufferGeometry(), look);
  void machineShape(name).then((shape) => {
    if (shape !== null) mesh.geometry = shape;
  });
  return mesh;
}

export function buildHull(): {
  readonly group: Group;
  readonly glass: Mesh;
  // How hot its engines are (0 cold to 1).
  readonly heat: { value: number };
} {
  const group = new Group();
  const tank = new Mesh(
    plated(
      lathe([
        [1.0, 1.7],
        [1.55, 2.2],
        [2.12, 3.6],
        [2.5, 5.6],
        [2.66, 7.6],
        [2.7, belly.from],
      ]),
      1.7,
      belly.from,
    ),
    surfaced("tank", { envMapIntensity: 1.5 }),
  );
  const nose = new Mesh(
    plated(
      lathe([
        [bellyWide(belly.to), belly.to],
        [2.12, 25.4],
        [1.72, 26.8],
        [1.12, 28.1],
        [0.5, 29],
        [0.02, noseTop],
      ]),
      belly.to,
      noseTop,
    ),
    surfaced("nose", { envMapIntensity: 1.5 }),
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
  // Four fins, on the diagonals, each with its foot in the jaws of a clamp.
  for (let k = 0; k < 4; k += 1) {
    const one = machine("fin");
    one.rotation.y = Math.PI / 4 + (k * Math.PI) / 2;
    group.add(one);
  }
  // Its engines: one great bell and four round it, white-hot inside as they burn.
  const heat = { value: 0 };
  const burning = dressed(
    bakedLook(yard.engine, { envMapIntensity: 1.9, side: 2 }),
    `
  float deep_ = gl_FrontFacing ? 0.0 : 1.0;
  float low_ = smoothstep(1.35, 0.0, vOwn.y);
  float waver = 0.85 + 0.15 * sin(treasureTime * 23.0 + vOwn.y * 9.0);
  totalEmissiveRadiance += vec3(1.0, 0.34, 0.06) * low_ * low_ * heat * (0.25 + 1.5 * deep_) * waver + vec3(1.0, 0.75, 0.4) * deep_ * heat * heat * 1.6;`,
    { heat },
    "uniform float heat;",
  );
  for (let k = 0; k < 5; k += 1) {
    const one = machine("engine", burning);
    const a = (k * Math.PI) / 2 + 0.4;
    one.position.set(
      k === 4 ? 0 : Math.cos(a) * 1.16,
      k === 4 ? -0.12 : 0.55,
      k === 4 ? 0 : Math.sin(a) * 1.16,
    );
    one.rotation.y = -a + 1.9;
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
  return { glass, group, heat };
}
