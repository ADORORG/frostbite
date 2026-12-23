import { Group, Mesh, PointLight, Vector3 } from "three";

import { stool } from "../body/poses.ts";
import { taperedTube } from "../body/tube.ts";
import { glowing, painted } from "../palette.ts";
import { books } from "./books.ts";
import { groundAt } from "./meadow.ts";
import type { Rooms } from "./rooms.ts";
import { ball, block, cushion, drum, turned } from "./shapes.ts";
import { type Wing, woodFor } from "./west.ts";

// The east wing's furniture and the hall's. The office: Daddy's desk and its locked drawer, the shelves of books, the armchair. The
// parents' room: the round bed and Mama's loom (strung with each thread as it is gathered). The hall: the couch, the little table with the
// Latimer lamp (the light that would not go out), the deck of a hundred cards by the tree. In the meadow, the bench.
export function buildEast(rooms: Rooms, lights: boolean): Wing {
  const group = new Group();
  const t = rooms.tones;
  const wood = woodFor(rooms);
  const bronze = painted(t.office, { color: "#8d5a34", stuff: "bronze" });
  // The desk: a long pebble of dark wood carried on two bronze blades.
  group.add(
    block(wood("office", "#5a3520"), [2.84, 0.09, 0.86], [8.4, 0.77, 2.8]),
    block(glowing("#ffc37a", 1), [2.5, 0.01, 0.02], [8.4, 0.72, 2.42]),
  );
  for (const x of [7.2, 9.6])
    group.add(
      turned(
        bronze,
        [
          [0.26, 0],
          [0.25, 0.03],
          [0.07, 0.12],
          [0.045, 0.4],
          [0.09, 0.64],
          [0.24, 0.73],
        ],
        [x, 0, 2.8],
      ),
    );
  const drawer = block(
    wood("office", "#7a4e2c"),
    [0.6, 0.18, 0.7],
    [8.4, 0.6, 2.8],
  );
  const lock = glowing("#ffc75a", 0.4);
  drawer.add(ball(lock, 0.03, [0, 0, 0.36]));
  group.add(drawer);
  group.add(
    block(wood("office", "#4c2f1a"), [4.4, 2.6, 0.3], [9.1, 1.3, 6.75]),
  );
  group.add(books(rooms));
  // Lights along the shelves, over each row of books.
  for (let row = 1; row < 6; row += 1)
    group.add(
      block(
        glowing("#ffbe74", 0.9),
        [4.2, 0.012, 0.02],
        [9.1, 0.2 + row * 0.5, 6.59],
      ),
    );
  const plum = painted(t.office, { color: "#6e2f52", stuff: "leather" });
  group.add(
    cushion(plum, [1.0, 0.46, 0.96], [4.5, 0.26, 5.9], 0.4),
    cushion(plum, [0.74, 0.24, 0.72], [4.5, 0.5, 5.84], 0.45),
    cushion(plum, [1.02, 0.9, 0.34], [4.5, 0.66, 6.27], 0.42),
    cushion(plum, [0.24, 0.62, 0.9], [4.05, 0.42, 5.92], 0.42),
    cushion(plum, [0.24, 0.62, 0.9], [4.95, 0.42, 5.92], 0.42),
  );
  // The round bed: a padded ring, a mattress like the moon, a quilt drawn over half of it, and a heap of pillows.
  const satin = (color: string) =>
    painted(t.parents, { color, stuff: "linen" });
  group.add(
    turned(
      painted(t.parents, { color: "#5b3550", stuff: "leather" }),
      [
        [1.2, 0],
        [1.56, 0.02],
        [1.62, 0.12],
        [1.6, 0.3],
        [1.52, 0.36],
        [1.3, 0.34],
      ],
      [9.8, 0, 11.6],
    ),
    turned(
      satin("#efe3ea"),
      [
        [0, 0.56],
        [1.1, 0.56],
        [1.4, 0.52],
        [1.47, 0.42],
        [1.42, 0.3],
        [0, 0.3],
      ],
      [9.8, 0, 11.6],
    ),
    cushion(satin("#8a4a78"), [2.3, 0.2, 1.7], [9.8, 0.58, 11.1], 0.6),
    cushion(satin("#e8c78a"), [2.2, 0.18, 0.34], [9.8, 0.62, 11.95], 0.5),
  );
  for (const [x, z, color] of [
    [9.3, 12.55, "#f6ecf0"],
    [10.3, 12.55, "#f6ecf0"],
    [9.55, 12.3, "#c99ab8"],
    [10.1, 12.28, "#d9a94e"],
  ] as const) {
    const pillow = cushion(
      satin(color),
      [0.72, 0.24, 0.46],
      [x, 0.68, z],
      0.55,
    );
    pillow.rotation.x = -0.45;
    group.add(pillow);
  }
  const loom = new Group();
  const frame = wood("parents", "#9a6a3c");
  loom.add(
    block(frame, [0.1, 1.8, 0.1], [-0.9, 0.9, 0]),
    block(frame, [0.1, 1.8, 0.1], [0.9, 0.9, 0]),
  );
  loom.add(block(frame, [1.9, 0.1, 0.1], [0, 1.8, 0]));
  const threads = Array.from({ length: 6 }, (_, index) => {
    const thread = drum(
      glowing("#ffcf5a", 2.2),
      0.012,
      1.6,
      [-0.6 + index * 0.24, 0.95, 0],
      6,
    );
    thread.visible = false;
    loom.add(thread);
    return thread;
  });
  loom.position.set(5.2, 0, 13.2);
  group.add(loom);
  // The couch: three deep seats and a long back, soft enough to lose a book in, with cushions of every one's colour.
  const couch = painted(t.hall, { color: "#2c5872", stuff: "linen" });
  group.add(cushion(couch, [4.86, 0.36, 0.84], [0, 0.2, 13.3], 0.2));
  for (const x of [-1.55, 0, 1.55])
    group.add(
      cushion(couch, [1.52, 0.26, 0.76], [x, 0.44, 13.22], 0.34),
      cushion(couch, [1.52, 0.6, 0.3], [x, 0.74, 13.58], 0.36),
    );
  for (const x of [-2.32, 2.32])
    group.add(cushion(couch, [0.3, 0.62, 0.84], [x, 0.42, 13.3], 0.36));
  for (const [x, color] of [
    [-1.9, "#5a2f8f"],
    [-1.45, "#d9932f"],
    [1.5, "#1f8f8a"],
    [1.95, "#c8557a"],
  ] as const) {
    const small = cushion(
      painted(t.hall, { color, stuff: "linen" }),
      [0.46, 0.46, 0.18],
      [x, 0.74, 13.36],
      0.5,
    );
    small.rotation.set(-0.3, x * 0.12, 0);
    group.add(small);
  }
  group.add(drum(wood("hall", "#7a5030"), 0.38, 0.65, [2.05, 0.33, 11.8], 18));
  const latimer = new Group();
  const brass = painted(t.hall, { color: "#d9973f", stuff: "brass" });
  latimer.add(
    drum(brass, 0.13, 0.04, [0, 0.02, 0]),
    drum(brass, 0.025, 0.4, [0, 0.22, 0], 8),
  );
  const shade = new Mesh(
    ball(brass, 0.2, [0, 0, 0]).geometry,
    glowing("#e0b04a", 0.6),
  );
  shade.scale.set(1, 0.6, 1);
  shade.position.y = 0.48;
  const filament = glowing("#fff0b8", 4);
  latimer.add(shade, ball(filament, 0.05, [0, 0.4, 0]));
  latimer.position.set(2.05, 0.66, 11.8);
  group.add(latimer);
  if (lights) {
    const lamp = new PointLight("#ffcf7a", 2, 6, 1.6);
    lamp.position.set(2.05, 1.1, 11.8);
    group.add(lamp);
  }
  group.add(
    turned(
      wood("hall", "#6b4426"),
      [
        [0.24, 0],
        [0.23, 0.04],
        [0.09, 0.12],
        [0.06, 0.5],
        [0.1, 0.86],
        [0.3, 0.965],
        [0.31, 0.985],
        [0.3, 1],
        [0, 1],
      ],
      [2.55, 0, 6.0],
    ),
  );
  const card = block(
    glowing("#ffd27a", 0.8),
    [0.02, 0.32, 0.22],
    [2.3, 1.35, 6.0],
  );
  group.add(card);
  // The bench in the meadow, on the ground as it lies there, its back to the house.
  const lawn = groundAt(-3.2, -4.15);
  // Slats of wood bent over three hoops of bronze, seat and back in one curve.
  const planks = wood("meadow", "#8a5a33");
  const hoop = painted(t.meadow, { color: "#8d5a34", stuff: "bronze" });
  const curve = Array.from({ length: 11 }, (_, k): [number, number] => {
    const s = k / 10;
    return s < 0.55
      ? [-0.27 + s * 0.86, 0.43 - 0.05 * Math.sin((s / 0.55) * Math.PI)]
      : [0.2 + (s - 0.55) * 0.24, 0.43 + (s - 0.55) * 1.02];
  });
  for (const [z, y] of curve)
    group.add(block(planks, [1.62, 0.026, 0.056], [-3.2, lawn + y, -4.18 + z]));
  for (const x of [-0.66, 0, 0.66])
    group.add(
      new Mesh(
        taperedTube(
          [
            new Vector3(-3.2 + x, lawn, -4.36),
            ...curve.map(
              ([z, y]) => new Vector3(-3.2 + x, lawn + y - 0.03, -4.18 + z),
            ),
          ],
          { radius: () => 0.017, sides: 8 },
        ),
        hoop,
      ),
      drum(hoop, 0.016, 0.42, [-3.2 + x, lawn + 0.21, -3.99], 8),
    );
  // Daddy's stool: under him at his desk until he is found (or leads), pushed in under the desk after.
  const stoolWood = wood("office", "#7a5030");
  const seat = new Group();
  seat.add(
    drum(stoolWood, 0.19, 0.04, [0, stool - 0.02, 0], 16),
    drum(stoolWood, 0.03, stool - 0.04, [0, (stool - 0.04) / 2, 0], 8),
    drum(stoolWood, 0.14, 0.03, [0, 0.015, 0], 12),
  );
  seat.position.set(8.4, 0, 3.9);
  group.add(seat);
  return {
    group,
    update(state, time, dt) {
      const sat = state.lead !== "ali" && !state.party.includes("ali");
      seat.position.z +=
        ((sat ? 3.9 : 2.95) - seat.position.z) * (1 - Math.exp(-6 * dt));
      drawer.position.z = 2.8 + (state.drawer ? 0.45 : 0);
      lock.emissiveIntensity = state.drawer
        ? 3
        : 0.4 + Math.sin(time * 3) * 0.2;
      threads.forEach((thread, index) => {
        thread.visible = !state.jackets && index < state.threads;
      });
      filament.emissiveIntensity =
        (state.sparky ? 6 : 4) + Math.sin(time * 5) * 0.4;
      card.visible = state.touchedTree;
      card.position.y =
        1.35 + (state.deck ? 0.25 + Math.sin(time * 2) * 0.05 : 0);
      card.rotation.y = state.deck ? time : 0;
    },
  };
}
