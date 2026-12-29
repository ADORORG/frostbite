import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  type Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";

import { lettering, paintedTexture } from "../canvas.ts";
import { clay, glow, metal } from "../clay.ts";
import type { Path } from "../folk.ts";
import type { Tape } from "../vhs.ts";

export const brawlStand = "brawl-stand";

// What fills each store (`stores.ts` builds the room round it), and the aisles its shoppers walk.

export const box = (
  w: number,
  h: number,
  d: number,
  paint: Mesh["material"],
  x: number,
  y: number,
  z: number,
): Mesh => {
  const made = new Mesh(new BoxGeometry(w, h, d), paint);
  made.position.set(x, y, z);
  made.castShadow = true;
  made.receiveShadow = true;
  return made;
};

export function sign(text: string, colour: string, width: number): Mesh {
  const texture = paintedTexture(512, 96, (ink, w, h) => {
    ink.fillStyle = "#0b0716";
    ink.fillRect(0, 0, w, h);
    lettering(ink, text, w / 2, h / 2, 46, colour, "Impact, sans-serif");
  });
  return new Mesh(
    new PlaneGeometry(width, width * 0.19),
    new MeshBasicMaterial({ color: "#ffffff", fog: false, map: texture }),
  );
}

// A run of little boxes in many colours (tapes on a shelf, cups on a counter).
function rowOf(
  count: number,
  size: readonly [number, number, number],
  at: (index: number) => readonly [number, number, number],
  colours: readonly string[],
): InstancedMesh {
  const mesh = new InstancedMesh(
    new BoxGeometry(...size),
    clay("#ffffff", { prints: 0.02 }),
    count,
  );
  const placed = new Object3D();
  const colour = new Color();
  for (let index = 0; index < count; index += 1) {
    placed.position.set(...at(index));
    placed.updateMatrix();
    mesh.setMatrixAt(index, placed.matrix);
    mesh.setColorAt(
      index,
      colour.set(colours[(index * 5) % colours.length] ?? "#ffffff"),
    );
  }
  return mesh;
}

const aisle = (
  x: number,
  z1: number,
  z2: number,
  speed: number,
  pause: number,
): Path => ({ from: [x, z1], pause, speed, to: [x, z2] });

export function stock(
  room: Group,
  store: number,
  tapes: readonly Tape[],
): Path[] {
  const wood = clay("#7a4a2a", { prints: 0.06 });
  const bright = [
    "#e0464a",
    "#f2c74a",
    "#3fb4e8",
    "#7a5af5",
    "#39c46a",
    "#ff7ab0",
    "#ff9a3a",
  ];
  if (store === 0) {
    room.add(
      box(6, 1.05, 0.9, wood, -1, 0.52, -2.6),
      box(0.8, 0.7, 0.6, metal("#c8ccd4"), -3.2, 1.4, -2.7),
    );
    room.add(
      rowOf(10, [0.12, 0.16, 0.12], (i) => [-3.6 + i * 0.5, 1.13, -2.4], [
        "#efe3c8",
        "#ffffff",
        "#f2c74a",
      ]),
    );
    room.add(
      rowOf(6, [0.3, 0.18, 0.3], (i) => [-0.2 + i * 0.55, 1.14, -2.8], [
        "#ff7ab0",
        "#f2c74a",
        "#e0464a",
      ]),
    );
    for (const [x, z] of [
      [-3, 1],
      [0, 1.6],
      [3, 0.8],
    ] as const) {
      room.add(
        box(1, 0.06, 1, wood, x, 0.78, z),
        box(0.12, 0.75, 0.12, metal("#3a3f4a"), x, 0.38, z),
      );
    }
    const menu = sign("GM BREW · GAS LATTE · HODL COCOA", "#f2c74a", 5.5);
    menu.position.set(-1, 3, -3.95);
    room.add(menu);
    return [
      aisle(-2.2, -1.6, 1.8, 0.9, 2.5),
      aisle(-1.4, -1.6, 2.6, 0.7, 4),
      { from: [-3, 1.5], pause: 6, speed: 0.4, to: [-3, 1.3] },
      { from: [3, 1.3], pause: 6, speed: 0.4, to: [3.1, 1.3] },
      aisle(1.8, 3, -1, 1.1, 1.5),
    ];
  }
  if (store === 1) {
    for (let at = 0; at < 8; at += 1) {
      const x = -4.2 + (at % 4) * 2.4;
      const z = at < 4 ? -2.8 : 0.4;
      const cabinet = box(
        1,
        1.9,
        0.8,
        clay(bright[at % bright.length] ?? "#7a5af5", { prints: 0.03 }),
        x,
        0.95,
        z,
      );
      room.add(cabinet);
      const screen = new Mesh(
        new PlaneGeometry(0.8, 0.6),
        new MeshBasicMaterial({
          color: "#ffffff",
          fog: false,
          map: tapes[at % tapes.length]?.texture ?? null,
        }),
      );
      screen.position.set(x, 1.45, z + 0.41);
      // The middle two of the front row are a brawl's own (`brawl-set.ts` stands in for them while one is on).
      if (at === 5 || at === 6) cabinet.name = screen.name = brawlStand;
      room.add(screen);
    }
    room.add(box(1.4, 2.2, 1.4, glow("#9fdcff", 0.25), 4.6, 1.1, 2));
    room.add(
      rowOf(
        12,
        [0.22, 0.22, 0.22],
        (i) => [
          4.2 + (i % 4) * 0.25,
          0.4 + Math.floor(i / 4) * 0.22,
          1.8 + (i % 2) * 0.2,
        ],
        bright,
      ),
    );
    return [
      { from: [-4.2, -1.8], pause: 8, speed: 0.3, to: [-4.1, -1.8] },
      { from: [-1.8, -1.8], pause: 7, speed: 0.3, to: [-1.7, -1.8] },
      { from: [3, 1.4], pause: 9, speed: 0.3, to: [3.1, 1.4] },
      aisle(0, 3, -1.6, 1, 2),
      aisle(1.2, 2.6, -1.2, 0.8, 3),
      { from: [-4.2, 1.4], pause: 6, speed: 0.3, to: [-4.1, 1.4] },
    ];
  }
  if (store === 2) {
    const gold = metal("#f2c74a");
    const rail = box(4, 0.06, 0.06, metal("#c8ccd4"), -2.5, 2.2, -3.2);
    room.add(rail);
    for (let at = 0; at < 7; at += 1) {
      const chain = new Mesh(new TorusGeometry(0.22, 0.035, 6, 18), gold);
      chain.position.set(-4.2 + at * 0.55, 1.95, -3.2);
      room.add(chain);
    }
    room.add(
      box(1.2, 1.4, 0.5, wood, 2.2, 0.7, -3),
      rowOf(
        8,
        [0.18, 0.06, 0.04],
        (i) => [1.8 + (i % 4) * 0.25, 1.5 + Math.floor(i / 4) * 0.2, -2.7],
        ["#18181c", "#3a1f5a", "#e0464a"],
      ),
    );
    for (let at = 0; at < 3; at += 1) {
      const dummy = new Mesh(
        new BoxGeometry(0.6, 0.8, 0.3),
        clay(bright[at] ?? "#e0464a", { prints: 0.03 }),
      );
      dummy.position.set(-3.6 + at * 1.4, 1.45, -0.6);
      room.add(
        dummy,
        box(0.1, 1.05, 0.1, metal("#c8ccd4"), -3.6 + at * 1.4, 0.52, -0.6),
      );
    }
    room.add(
      box(1.6, 0.9, 0.8, glow("#bfefff", 0.3), 2.6, 0.45, 0.8),
      rowOf(6, [0.1, 0.1, 0.1], (i) => [2.1 + i * 0.2, 0.95, 0.8], [
        "#f2c74a",
        "#bfefff",
      ]),
    );
    const plinth = box(0.8, 1.1, 0.8, clay("#efe3c8"), 0.2, 0.55, -2.4);
    const crown = new Mesh(
      new CylinderGeometry(0.3, 0.24, 0.3, 8, 1, true),
      gold,
    );
    crown.position.set(0.2, 1.3, -2.4);
    room.add(plinth, crown);
    return [
      aisle(-1, 2.5, -1.8, 0.9, 3),
      aisle(1, 3, -1.4, 0.7, 4),
      { from: [-3.6, 0.2], pause: 5, speed: 0.5, to: [-2.4, 0.2] },
      aisle(3.6, 2.4, 0, 0.6, 5),
    ];
  }
  if (store === 3) {
    for (let shelf = 0; shelf < 4; shelf += 1)
      room.add(
        rowOf(
          28,
          [0.18, 0.3, 0.12],
          (i) => [-5 + i * 0.36, 0.6 + shelf * 0.55, -3.8],
          bright,
        ),
      );
    const tv = new Mesh(
      new PlaneGeometry(2.4, 1.8),
      new MeshBasicMaterial({
        color: "#ffffff",
        fog: false,
        map: tapes[0]?.texture ?? null,
      }),
    );
    tv.position.set(3.4, 1.8, -1);
    tv.rotation.y = -0.6;
    room.add(
      tv,
      box(2.6, 2, 0.2, metal("#18181c"), 3.46, 1.8, -1.1),
      box(3, 1, 0.8, wood, -1.5, 0.5, 1.4),
    );
    return [
      aisle(-3.6, 2, -2.8, 0.8, 4),
      aisle(-1, 2.8, -2.9, 0.6, 5),
      aisle(1.6, 2.4, -2.6, 1, 3),
      { from: [2, 0.8], pause: 9, speed: 0.3, to: [2.1, 0.8] },
    ];
  }
  const models: readonly (() => Mesh)[] = [
    () => box(0.7, 0.12, 0.5, clay("#c9c2b0"), 0, 1.16, 0),
    () => box(0.5, 0.5, 0.5, clay("#c9b89a"), 0, 1.35, 0),
    () => box(0.7, 0.6, 0.6, clay("#8a3a2a"), 0, 1.4, 0),
    () => box(0.35, 1.3, 0.35, glow("#9fd8ff", 0.4), 0, 1.75, 0),
    () =>
      new Mesh(
        new SphereGeometry(0.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        glow("#7fffd0", 0.6),
      ),
  ];
  models.forEach((model, at) => {
    const x = -4 + at * 2;
    const made = model();
    if (at === 4) made.position.set(0, 1.1, 0);
    made.position.x += x;
    made.position.z += -1.6;
    room.add(box(1, 1.1, 1, clay("#efe3c8"), x, 0.55, -1.6), made);
  });
  room.add(box(2.4, 0.9, 0.9, wood, 3, 0.45, 1.8));
  return [
    aisle(-3, 2.6, -0.6, 0.7, 4),
    aisle(0, 2.8, -0.6, 0.6, 5),
    aisle(2, 2.4, -0.4, 0.8, 3),
  ];
}
