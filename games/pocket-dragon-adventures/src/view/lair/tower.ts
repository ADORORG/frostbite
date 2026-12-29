import {
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import { box } from "../../rules/geometry.ts";
import { createRunner, type Runner } from "../cast/runner.ts";
import type { DragonId } from "../dragons/catalog.ts";
import { ease } from "../beast/stance.ts";
import { loadDragon } from "../dragons/load.ts";
import type { Glows } from "../fx/glow.ts";
import type { Lamp } from "../lights.ts";
import { beamOf, neonColours, setDown, shell, tubeOf } from "./build.ts";
import { brood } from "./brood.ts";
import { defuBeats, readsAt, seenAt, towerAt } from "./cinema.ts";

// Defu's room at the top of her tower: her chair, her codex open on the air before her, and the ball of light she sees the world in, where
// the dragon trots along, small as a mouse, with its three hatchlings behind it.
export interface Tower {
  readonly group: Group;
  prepare(leading: DragonId): void;
  update(
    s: number,
    time: number,
    dt: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
  ): number;
}

const spot = new Vector3();
const teal = new Color(neonColours.teal);

export function buildTower(): Tower {
  const group = new Group();
  group.name = "tower";
  const [x, z] = [towerAt.x * 1000, towerAt.z * 1000];
  group.add(
    shell(
      box(x - 5_200, z - 5_200, x + 5_200, z + 5_200),
      5.6,
      "vec3(0.62, 0.22, 1.0)",
    ),
  );
  group.add(
    setDown("Chair", { x: readsAt.x * 1000, z: readsAt.z * 1000 - 1_250 }),
  );
  const book = setDown("Book", null, 0, 1.25);
  group.add(book);
  const ball = new Mesh(
    new SphereGeometry(0.62, 32, 24),
    beamOf("#2aa8c0", 0.13),
  );
  ball.position.copy(seenAt);
  const hoop = tubeOf(
    Array.from({ length: 28 }, (_, k) => {
      const a = (k / 28) * Math.PI * 2;
      return new Vector3(Math.cos(a) * 0.66, -0.36, Math.sin(a) * 0.66);
    }),
    0.014,
    beamOf(neonColours.teal, 0.9),
    true,
  );
  ball.add(hoop);
  group.add(ball);
  const small: (Runner | undefined)[] = [];
  let led = "";
  return {
    group,
    prepare(leading) {
      if (led === leading) return;
      led = leading;
      ([leading, ...brood] as const).forEach(
        (id, k) =>
          void loadDragon(id).then((model) => {
            const was = small[k];
            if (was !== undefined) {
              group.remove(was.rig.root);
              was.dispose();
            }
            const runner = createRunner(model, id, 0, k === 0 ? 0.52 : 0.26);
            runner.rig.root.traverse((part) => {
              if (
                !(part instanceof Mesh) ||
                !(part.material instanceof MeshStandardMaterial)
              )
                return;
              part.material.emissive.set("#2ad8ff");
              part.material.emissiveIntensity = 0.35;
            });
            group.add(runner.rig.root);
            small[k] = runner;
          }),
      );
    },
    update(s, time, dt, glows, from, lamps) {
      // She lets go of it when she sees; it sinks aside and hangs there.
      const aside = ease((s - defuBeats.see - 0.3) / 0.9);
      book.position.set(
        readsAt.x - 1.15 * aside,
        1.12 - 0.3 * aside + 0.02 * Math.sin(time * 1.7),
        readsAt.z + 0.62 - 0.5 * aside,
      );
      book.rotation.set(
        0.62 - 0.4 * aside,
        0.5 * aside,
        0.02 * Math.sin(time * 1.1) - 0.25 * aside,
      );
      ball.rotation.y = time * 0.3;
      ball.scale.setScalar(1 + 0.015 * Math.sin(time * 5));
      small.forEach((runner, k) => {
        if (runner === undefined) return;
        const a = time * 0.9 - k * 0.55;
        const r = 0.3;
        // They trot on the spot, round the inside of the ball.
        spot.set(
          seenAt.x + Math.cos(a) * r,
          seenAt.y - 0.3,
          seenAt.z + Math.sin(a) * r,
        );
        runner.step(spot, Math.atan2(-Math.sin(a), Math.cos(a)), dt, time + k);
      });
      const lamp = (
        at: Vector3,
        colour: string,
        power: number,
        reach: number,
      ): Lamp => ({
        at,
        colour: new Color(colour),
        flicker: 0.05,
        power,
        reach,
      });
      lamps.push(
        lamp(
          new Vector3(readsAt.x - 0.5, 1.55, readsAt.z + 1.9),
          "#ffd9b0",
          3.4,
          5,
        ),
        lamp(
          new Vector3(readsAt.x - 2.4, 2.8, readsAt.z + 2.2),
          "#ffb48a",
          13,
          9,
        ),
        lamp(
          new Vector3(readsAt.x + 2.4, 2.4, readsAt.z - 1.6),
          "#b04aff",
          15,
          8,
        ),
        lamp(new Vector3(seenAt.x, seenAt.y, seenAt.z), "#3ad8ff", 3.5, 5),
      );
      glows.set(
        from,
        spot.copy(book.position).setY(book.position.y + 0.12),
        1,
        teal,
        0.3,
        0,
      );
      glows.set(from + 1, seenAt, 1.9, teal, 0.22, 0);
      return from + 2;
    },
  };
}
