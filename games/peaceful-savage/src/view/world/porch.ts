import {
  CatmullRomCurve3,
  Group,
  LatheGeometry,
  Mesh,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";

import { rails } from "../../rules/layout.ts";
import { taperedTube } from "../body/tube.ts";
import { glowing, painted } from "../palette.ts";
import { lawnAt, porchEdge, porchHigh, steps } from "./ground.ts";
import { sheet } from "./house-shell.ts";
import { clothe, type Crown, foliage, planted, rosette } from "./plants.ts";
import { chair } from "./porch-chair.ts";
import type { Spot } from "./roof.ts";
import type { Rooms } from "./rooms.ts";

// The porch: a terrace of great flagstones on a curved wall with round lights let into it, a rail of brushed bronze sweeping out from the
// house and down either side of the steps, planters in autumn colours along it, two sculpted chairs, a tall plant in a glazed pot, and
// light under the nose of every step.
export const chairs = [
  { at: [2.8, -2.3], turn: 2.6 },
  { at: [4.05, -3.85], turn: 3.7 },
] as const;

export function buildPorch(rooms: Rooms, amount: number): Group {
  const group = new Group();
  group.name = "porch";
  const tone = rooms.tones.meadow;
  const flags = painted(tone, { color: "#a5866a", stuff: "flags" });
  const plaster = painted(tone, {
    color: "#b89c7c",
    side: 2,
    stuff: "plaster",
  });
  const bronze = painted(tone, { color: "#b57a4c", stuff: "bronze" });
  const dark = painted(tone, { color: "#5c3724", stuff: "bronze" });
  const light = glowing("#ffb557", 2.1);
  // The terrace, its edge rounded with a course of stone.
  const curves = rails.map(
    (rail) =>
      new CatmullRomCurve3(
        rail.map((at) => new Vector3(at.x / 1000, 0, at.z / 1000)),
      ),
  );
  const top = new Shape();
  const outline: [number, number][] = [
    [-4.6, 0],
    ...curves.flatMap((curve) =>
      curve.getSpacedPoints(28).map((p): [number, number] => [p.x, p.z]),
    ),
    [porchEdge[porchEdge.length - 1]?.[0] ?? 6.1, 0],
  ];
  outline.forEach(([x, z], k) => {
    if (k === 0) top.moveTo(x, -z);
    else top.lineTo(x, -z);
  });
  const floor = new Mesh(
    new ShapeGeometry(top).rotateX(-Math.PI / 2).translate(0, porchHigh, 0),
    flags,
  );
  floor.receiveShadow = true;
  group.add(floor);
  const crowns: Crown[] = [];
  const autumn = [
    ["#5f7a34", "#7c8f3c"],
    ["#c58a26", "#dba53a"],
    ["#93323a", "#b04450"],
    ["#4b7038", "#6b8a3e"],
    ["#b8642a", "#cf8038"],
  ];
  curves.forEach((curve, side) => {
    const s = side === 0 ? -1 : 1;
    const points = curve.getSpacedPoints(44);
    const out = (k: number): Vector3 => {
      const way = curve.getTangentAt(k / 44);
      const across = new Vector3(way.z, 0, -way.x);
      // Away from the middle of the porch.
      const p = points[k] ?? new Vector3();
      return across.multiplyScalar(
        Math.sign(across.x * p.x + across.z * (p.z + 2.5)) || 1,
      );
    };
    // The wall under it, flaring a little toward the ground, and the trough along its head.
    const wall = points.map((p, k): Spot[] => {
      const o = out(k);
      const low = Math.min(
        -0.3,
        lawnAt(p.x + o.x * 0.3, p.z + o.z * 0.3) - 0.15,
      );
      const at = (off: number, y: number): Spot => [
        p.x + o.x * off,
        y,
        p.z + o.z * off,
      ];
      return [
        at(-0.09, porchHigh),
        at(-0.09, 0.1),
        at(-0.03, 0.13),
        at(0.04, 0.1),
        at(0.07, 0.02),
        at(0.36, 0.0),
        at(0.4, 0.1),
        at(0.45, 0.1),
        at(0.46, -0.02),
        at(0.3, -0.2),
        at(0.2, -0.36),
        at(0.24, low),
      ];
    });
    const curb = new Mesh(sheet(wall), plaster);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
    // Round lights in the wall.
    for (let k = 5; k < 42; k += 6) {
      const p = points[k];
      if (p === undefined) continue;
      const o = out(k);
      const ring = new Mesh(new TorusGeometry(0.12, 0.022, 8, 24), dark);
      ring.position.set(p.x + o.x * 0.24, -0.4, p.z + o.z * 0.24);
      ring.lookAt(ring.position.clone().add(o));
      const lens = new Mesh(new SphereGeometry(0.105, 16, 8), light);
      lens.scale.z = 0.25;
      lens.position.copy(ring.position);
      lens.quaternion.copy(ring.quaternion);
      group.add(ring, lens);
    }
    // What grows in the trough.
    for (let k = 2; k < 43; k += 2) {
      const p = points[k];
      if (p === undefined) continue;
      const o = out(k);
      const big = 0.2 + 0.07 * Math.sin(k * 2.3);
      crowns.push({
        at: new Vector3(p.x + o.x * 0.24, 0.13 + big * 0.7, p.z + o.z * 0.24),
        count: Math.round(70 * amount) + 14,
        radii: new Vector3(big * 1.05, big * 1.1, big * 1.05),
        size: 0.2,
        tints: autumn[(k / 2 + side * 2) % autumn.length] ?? [],
      });
    }
    // The rail: along the edge at the hand's height, then swept down beside the steps to a curl at their foot.
    const line = points.map((p) => new Vector3(p.x, 1.02, p.z));
    const down = (
      [
        [steps.wide + 0.08, 0.96, -6.05],
        [steps.wide + 0.1, 0.72, -6.55],
        [steps.wide + 0.16, 0.42, -7.05],
        [steps.wide + 0.34, 0.18, -7.5],
        [steps.wide + 0.62, 0.0, -7.72],
        [steps.wide + 0.86, -0.14, -7.6],
      ] as const
    ).map(([x, y, z]) => new Vector3(s * x, y, z));
    const whole =
      side === 0 ? [...line, ...down] : [...[...down].reverse(), ...line];
    const hand = new CatmullRomCurve3(whole).getSpacedPoints(96);
    const grip = new Mesh(
      taperedTube(hand, { across: 0.62, radius: () => 0.058, sides: 12 }),
      bronze,
    );
    grip.castShadow = true;
    group.add(grip);
    group.add(
      new Mesh(
        taperedTube(
          points.map((p) => new Vector3(p.x, 0.24, p.z)),
          { radius: () => 0.017, sides: 7 },
        ),
        bronze,
      ),
    );
    for (let k = 0; k <= 44; k += 2) {
      const p = points[k];
      if (p === undefined) continue;
      const way = curve.getTangentAt(k / 44);
      group.add(
        new Mesh(
          taperedTube(
            [0.1, 0.35, 0.65, 1.0].map(
              (y, i) =>
                new Vector3(
                  p.x + way.x * 0.05 * Math.sin(i * 1.05),
                  y,
                  p.z + way.z * 0.05 * Math.sin(i * 1.05),
                ),
            ),
            { radius: (t) => 0.015 + 0.008 * Math.abs(t - 0.5), sides: 7 },
          ),
          bronze,
        ),
      );
    }
    down.slice(0, 4).forEach((at) => {
      group.add(
        new Mesh(
          taperedTube([new Vector3(at.x, -0.85, at.z), at], {
            radius: () => 0.016,
            sides: 7,
          }),
          bronze,
        ),
      );
    });
  });
  group.add(clothe(crowns, foliage(tone, 0.1), 131));
  // The steps: long treads of the same stone with rounded noses, a line of light under each.
  for (let k = 0; k < steps.count; k += 1) {
    const high = porchHigh - (k + 1) * steps.high;
    const near = steps.from + 0.16 - k * steps.deep;
    const far = near - steps.deep - 0.02;
    const wide = steps.wide + 0.04 + k * 0.03;
    const row = (z: number, y: number, bow: number): Spot[] =>
      Array.from({ length: 21 }, (_, q): Spot => {
        const t = (q / 20) * 2 - 1;
        return [t * wide, y, z - bow * (1 - t * t)];
      });
    const tread = new Mesh(
      sheet([
        row(near + 0.05, high, 0.1),
        row(far + 0.05, high, 0.1),
        row(far + 0.015, high - 0.012, 0.1),
        row(far, high - 0.04, 0.1),
        row(far + 0.02, high - 0.07, 0.1),
        row(far + 0.05, high - 0.085, 0.1),
        row(far + 0.06, high - steps.high - 0.1, 0.1),
      ]),
      painted(tone, { color: "#927357", side: 2, stuff: "flags" }),
    );
    tread.receiveShadow = true;
    const glow = new Mesh(
      taperedTube(
        row(far + 0.045, high - 0.092, 0.1).map((at) => new Vector3(...at)),
        { radius: () => 0.011, sides: 6 },
      ),
      light,
    );
    group.add(tread, glow);
  }
  // The face of the top step, under the terrace's own edge.
  const face = (y: number): Spot[] =>
    Array.from({ length: 21 }, (_, q): Spot => {
      const t = (q / 20) * 2 - 1;
      return [t * 2.44, y, steps.from + 0.21 - 0.1 * (1 - t * t)];
    });
  group.add(
    new Mesh(
      sheet([face(porchHigh), face(porchHigh - steps.high - 0.05)]),
      painted(tone, { color: "#927357", side: 2, stuff: "flags" }),
    ),
  );
  for (const one of chairs) {
    const made = chair(rooms);
    made.position.set(one.at[0], porchHigh, one.at[1]);
    made.rotation.y = one.turn;
    group.add(made);
  }
  // By the door, a glazed pot with a plant as tall as Zora.
  const pot = new Mesh(
    new LatheGeometry(
      [
        [0, 0],
        [0.17, 0],
        [0.27, 0.16],
        [0.3, 0.3],
        [0.24, 0.44],
        [0.23, 0.49],
        [0.27, 0.53],
        [0.22, 0.52],
        [0, 0.46],
      ].map(([x, y]) => new Vector2(x, y)),
      32,
    ),
    painted(tone, { color: "#7a2c1a", stuff: "lacquer" }),
  );
  pot.position.set(-1.75, porchHigh, -0.62);
  pot.castShadow = true;
  group.add(
    pot,
    planted(
      rosette(26, 0.95, 0.045, 7),
      painted(tone, { color: "#4f7f46", side: 2, stuff: "leaf" }),
      new Vector3(-1.75, 0.5, -0.62),
    ),
    planted(
      rosette(9, 1.1, 0.03, 9),
      painted(tone, { color: "#c4562c", side: 2, stuff: "petal" }),
      new Vector3(-1.75, 0.52, -0.62),
    ),
  );
  return group;
}
