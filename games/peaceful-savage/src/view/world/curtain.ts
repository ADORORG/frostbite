import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";

import type { Walker } from "../fx/rubble.ts";
import { painted, type Tone } from "../palette.ts";
import { ball, drum } from "./shapes.ts";

// The curtains of the parents' room: two widths of heavy cloth hung by rings from a mahogany pole, right across the tall sliding window and
// down to the floor. They are cloth: as long in the folds as it is flat, so drawing them gathers the folds deeper; the hem lags
// behind the rings, swings past and settles; the air moves them; and whoever goes through brushes them apart.
export interface Curtain {
  readonly group: Group;
  // Answers how fast the rings run on the pole just now (0 to 1).
  update(
    open: boolean,
    walkers: readonly Walker[],
    time: number,
    dt: number,
  ): number;
}

// Where they hang, in metres: the middle of the window, how wide one side is, and how high the pole.
export const hung = { high: 3.02, side: 1.72, x: 7.3, z: 13.77 } as const;
const folds = 8;
const fullness = 1.75;
const [across, rows] = [72, 14] as const;
const hemRows = 1;
const drop = 0.05;
const ringsEach = folds;

export interface Fall {
  // How far each side is drawn back (0 across the window, 1 gathered at the end).
  readonly drawn: number;
  // How far the hem trails the rings, in metres (toward the middle above zero).
  readonly trail: number;
  // How far whoever goes through pushes the cloth, and where (from the middle, along the pole).
  readonly push: number;
  readonly pushAt: number;
  readonly time: number;
}

// Where a point of the cloth hangs: `u` along it from the inner edge to the end of the pole, `v` up from the hem; from the middle of the
// window, along the pole, up and into the room.
export function hangs(
  u: number,
  v: number,
  { drawn, push, pushAt, time, trail }: Fall,
): readonly [number, number, number] {
  const wide = hung.side * (1 - 0.78 * drawn);
  const inner = hung.side - wide;
  // What is not used up in width goes into the depth of the folds.
  const [flat, held] = [(hung.side * fullness) / folds / 2, wide / folds / 2];
  const deep = Math.sqrt(Math.max(0.0004, flat * flat - held * held)) / 2;
  const low = 1 - v;
  const own = Math.sin(u * 41.3) * 0.5 + Math.sin(u * 17.9 + 2) * 0.5;
  const round = u * folds * Math.PI * 2 + own * 0.5 * low;
  const falls = 0.42 + 0.58 * Math.min(1, low * 3);
  const wave = Math.sin(round);
  const fold = Math.sign(wave) * Math.pow(Math.abs(wave), 0.8);
  const air = Math.sin(time * 0.9 + u * 5) * 0.012 * low * low;
  const along =
    inner +
    u * wide +
    Math.sin(round * 2) * 0.012 * low +
    trail * Math.pow(low, 1.5);
  const near = Math.exp(-(((along - pushAt) / 0.42) ** 2)) * push * low ** 0.7;
  return [
    along + near * 0.5 * Math.sign(along - pushAt || 1),
    drop + v * (hung.high - drop - 0.05) + near * 0.05,
    fold * deep * falls * (0.86 + 0.24 * own) + air + near * 0.12,
  ];
}

const strip = (from: number, to: number): BufferGeometry => {
  const high = to - from;
  const uv: number[] = [];
  const index: number[] = [];
  for (let row = 0; row <= high; row += 1)
    for (let k = 0; k <= across; k += 1)
      uv.push((k / across) * 3, ((from + row) / rows) * 3);
  for (let row = 0; row < high; row += 1)
    for (let k = 0; k < across; k += 1) {
      const at = row * (across + 1) + k;
      index.push(at, at + 1, at + across + 1);
      index.push(at + 1, at + across + 2, at + across + 1);
    }
  const shape = new BufferGeometry();
  const many = (across + 1) * (high + 1);
  shape.setAttribute(
    "position",
    new Float32BufferAttribute(new Float32Array(many * 3), 3),
  );
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  return shape;
};

export function buildCurtain(tone: Tone): Curtain {
  const cloth = painted(tone, { color: "#8a2f5c", side: 2, stuff: "linen" });
  const gold = painted(tone, { color: "#d9a441", side: 2, stuff: "linen" });
  const [pole, brass]: readonly [Material, Material] = [
    painted(tone, { color: "#ffffff", stuff: "mahogany" }),
    painted(tone, { color: "#e0ac48", stuff: "brass" }),
  ];
  const group = new Group();
  group.name = "curtain";
  group.position.set(hung.x, 0, hung.z);
  const strips = [
    { from: 0, stuff: gold, to: hemRows },
    { from: hemRows, stuff: cloth, to: rows },
  ];
  const sides = [-1, 1].map((side) => {
    const parts = strips.map(({ from, stuff, to }) => {
      const mesh = new Mesh(strip(from, to), stuff);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
      return { from, mesh, to };
    });
    return { drawn: 0, parts, pace: 0, side, swing: 0, trail: 0 };
  });
  const long = hung.side + 0.16;
  const rail = drum(pole, 0.026, long * 2, [0, 0, 0], 16);
  rail.rotation.z = Math.PI / 2;
  rail.position.y = hung.high + 0.012;
  group.add(rail);
  for (const side of [-1, 1]) {
    group.add(ball(brass, 0.052, [side * (long + 0.03), hung.high + 0.012, 0]));
    // Held to the wall by an arm at each end.
    const arm = drum(
      brass,
      0.013,
      0.15,
      [side * (long - 0.06), hung.high + 0.012, 0.075],
      10,
    );
    arm.rotation.x = Math.PI / 2;
    group.add(arm);
  }
  const rings = new InstancedMesh(
    new TorusGeometry(0.036, 0.0055, 7, 18).rotateY(Math.PI / 2),
    brass,
    ringsEach * 2,
  );
  rings.frustumCulled = false;
  group.add(rings);
  const [matrix, spot, one] = [
    new Matrix4(),
    new Vector3(),
    new Vector3(1, 1, 1),
  ];
  const none = new Quaternion();
  let settled = false;

  const lay = (time: number, push: number, pushAt: number): void => {
    sides.forEach(({ drawn, parts, side, trail }, k) => {
      const fall = {
        drawn,
        push,
        pushAt: pushAt * side,
        time: time + k * 3,
        trail,
      };
      for (const { from, mesh, to } of parts) {
        const place = mesh.geometry.getAttribute("position");
        let n = 0;
        for (let row = from; row <= to; row += 1)
          for (let i = 0; i <= across; i += 1) {
            const [x, y, z] = hangs(i / across, row / rows, fall);
            place.setXYZ(n, x * side, y, z);
            n += 1;
          }
        place.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      }
      for (let ring = 0; ring < ringsEach; ring += 1) {
        const [x] = hangs((ring + 0.25) / ringsEach, 1, fall);
        rings.setMatrixAt(
          k * ringsEach + ring,
          matrix.compose(
            spot.set(x * side, hung.high + 0.002, 0),
            none,
            one.setScalar(1),
          ),
        );
      }
    });
    rings.instanceMatrix.needsUpdate = true;
  };
  lay(0, 0, 0);
  return {
    group,
    update(open, walkers, time, dt) {
      const [lead] = walkers;
      const near =
        lead !== undefined && Math.hypot(lead.x - hung.x, lead.z - hung.z) < 9;
      let push = 0;
      let pushAt = 0;
      for (const walker of walkers) {
        const [x, z] = [walker.x - hung.x, walker.z - hung.z];
        const by = Math.max(0, 1 - Math.abs(z) / 0.62);
        if (Math.abs(x) > hung.side || by <= push) continue;
        push = by;
        pushAt = x;
      }
      let fastest = 0;
      const step = Math.min(1 / 30, dt);
      for (const side of sides) {
        const before = side.drawn;
        // Pulled along with a steady hand: quick to start, and easing in at the end.
        const want = ((open ? 1 : 0) - side.drawn) * 5;
        side.pace +=
          (Math.max(-0.95, Math.min(0.95, want)) - side.pace) *
          (1 - Math.exp(-9 * step));
        side.drawn = Math.max(0, Math.min(1, side.drawn + side.pace * step));
        const ran = side.drawn - before;
        fastest = Math.max(fastest, Math.abs(ran) / Math.max(1e-4, step));
        // The hem, on its long pendulum, is left behind and swings after.
        side.swing +=
          (-side.trail * 17 - side.swing * 2.6 - side.pace * 2.3) * step;
        side.trail += side.swing * step;
      }
      const moving =
        fastest > 0.004 ||
        push > 0 ||
        sides.some(
          ({ swing, trail }) => Math.abs(swing) + Math.abs(trail) > 0.004,
        );
      if (moving || near || !settled) lay(time, push, pushAt);
      settled = !moving;
      return Math.min(1, fastest);
    },
  };
}
