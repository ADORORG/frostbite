import {
  Group,
  LatheGeometry,
  Mesh,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";

import { taperedTube } from "../body/tube.ts";
import { painted } from "../palette.ts";
import { sheet } from "./house-shell.ts";
import type { Spot } from "./roof.ts";
import type { Rooms } from "./rooms.ts";

// A pod of a chair, facing +z: a shell of brushed bronze that rises into a back and arms, lined with leather, on a round foot.
export function chair(rooms: Rooms): Group {
  const group = new Group();
  const tone = rooms.tones.meadow;
  const rim = (a: number): number => {
    const behind = 0.5 - 0.5 * Math.cos(a);
    return 0.42 + 0.17 * Math.sin(a) ** 2 + 0.52 * behind ** 1.5;
  };
  const pod = (grow: number): Spot[][] =>
    Array.from({ length: 41 }, (_, k): Spot[] => {
      const a = (k / 40) * Math.PI * 2;
      const high = rim(a);
      return Array.from({ length: 13 }, (_unused, q): Spot => {
        const t = q / 12;
        const r = (0.4 + grow) * Math.sin((t * Math.PI) / 2) ** 0.72;
        const lift = 0.3 + (high - 0.3) * t ** 2.4;
        const back = Math.max(0, lift - 0.45) * 0.3;
        return [
          Math.sin(a) * r * 1.06,
          lift - grow * (1 - t) * 1.4,
          Math.cos(a) * r - back,
        ];
      });
    });
  const bronze = painted(tone, { color: "#7f4a2c", side: 2, stuff: "bronze" });
  const leather = painted(tone, {
    color: "#c9b094",
    side: 2,
    stuff: "leather",
  });
  const outer = new Mesh(sheet(pod(0.045)), bronze);
  const inner = new Mesh(sheet(pod(0)), leather);
  const lip = new Mesh(
    taperedTube(
      pod(0.022).map((row) => new Vector3(...(row[12] ?? [0, 0, 0]))),
      { radius: () => 0.028, sides: 8 },
    ),
    bronze,
  );
  const seat = new Mesh(new SphereGeometry(1, 28, 14), leather);
  seat.scale.set(0.34, 0.085, 0.33);
  seat.position.set(0, 0.4, 0.03);
  const head = new Mesh(new SphereGeometry(1, 20, 12), leather);
  head.scale.set(0.2, 0.11, 0.05);
  head.position.set(0, 0.79, -0.42);
  head.rotation.x = -0.3;
  const foot = new Mesh(
    new LatheGeometry(
      [
        [0, 0.29],
        [0.12, 0.28],
        [0.09, 0.16],
        [0.13, 0.07],
        [0.34, 0.035],
        [0.35, 0],
      ].map(([x, y]) => new Vector2(x, y)),
      32,
    ),
    bronze,
  );
  group.add(outer, inner, lip, seat, head, foot);
  for (const part of group.children)
    if (part instanceof Mesh) part.castShadow = true;
  return group;
}
