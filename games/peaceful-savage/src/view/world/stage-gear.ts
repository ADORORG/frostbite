import { type Material, Mesh, Object3D, SphereGeometry, Vector3 } from "three";

import { stage } from "../show.ts";
import { groundAt } from "./meadow.ts";
import { ball, drum, ring, turned } from "./shapes.ts";

// A microphone at the front for each of the family: a weighted foot, a thin stem, and a round head in its gold collar.
export function microphone(
  metal: Material,
  gold: Material,
  dark: Material,
  at: Vector3,
): Mesh[] {
  const [x, y, z] = [at.x, stage.top, at.z];
  return [
    turned(
      metal,
      [
        [0, 0.05],
        [0.02, 0.045],
        [0.05, 0.03],
        [0.15, 0.018],
        [0.165, 0],
      ],
      [x, y, z],
    ),
    drum(metal, 0.011, 1.32, [x, y + 0.66, z], 10),
    drum(gold, 0.05, 0.022, [x, y + 1.32, z], 20),
    ball(dark, 0.052, [x, y + 1.37, z]),
  ];
}

// A speaker: an egg of lacquer on a turned foot, its two cones set in gold rings, facing the lawn.
export function speaker(
  dark: Material,
  gold: Material,
  cone: Material,
  x: number,
  z: number,
): Object3D {
  const made = new Object3D();
  made.add(
    turned(
      gold,
      [
        [0.05, 0.4],
        [0.07, 0.2],
        [0.3, 0.05],
        [0.34, 0],
      ],
      [0, 0, 0],
    ),
  );
  const egg = new Mesh(new SphereGeometry(1, 40, 30), dark);
  egg.scale.set(0.52, 1.02, 0.46);
  egg.position.y = 1.3;
  egg.castShadow = true;
  made.add(egg);
  for (const [y, r, out] of [
    [1.06, 0.27, 0.455],
    [1.72, 0.17, 0.425],
  ] as const) {
    const front = new Object3D();
    front.position.set(0, y, -out);
    // Each looks the way the shell under it does.
    front.rotation.x = -Math.PI / 2 + (y - 1.3) * 0.5;
    front.add(
      turned(
        cone,
        [
          [0, 0.02],
          [r * 0.3, 0.035],
          [r * 0.34, 0.0],
          [r * 0.9, 0.06],
          [r, 0.07],
        ],
        [0, -0.05, 0],
      ),
      ring(gold, r, 0.018, [0, 0.02, 0]).rotateX(Math.PI / 2),
    );
    made.add(front);
  }
  made.position.set(x, groundAt(x, z) - 0.02, z);
  made.rotation.y = Math.sign(x) * 0.28;
  return made;
}
