import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";

import { library } from "../../script/books.ts";
import { tooled } from "../book/leather.ts";
import { pageEdges } from "../book/paper.ts";
import { glowing, noise, painted } from "../palette.ts";
import { modelled, shapesOf } from "./modelled.ts";
import { plainStuff, relicStuffs } from "./relics.ts";
import type { Rooms } from "./rooms.ts";
import { block } from "./shapes.ts";

// Daddy's shelves: an open case of dark wood against the office's far wall, and on it real books, bound in leather with raised bands and gold
// pressed into their spines, tall and short, thick and thin, some leaning on their neighbours and some lying in a pile, with a few of the
// things a maker keeps between them. Eight, at the height of a hand, can be taken down and read (script/books.ts).
export interface Shelves {
  readonly group: Group;
  // Which of the readable ones is out of its place, if one is.
  update(out: number | null): void;
}

// The case, in metres: its ends, its front and back, and its shelves.
const from = 8.62;
const to = 11.26;
const front = 6.6;
const back = 6.89;
const step = 0.5;
export const shelfAt = (row: number): number => 0.11 + row * step;
const rows = 5;
// The row a hand reaches, and where along it the readable ones stand.
const reached = 2;
const first = 8.88;

const colours = [
  "#6e2230",
  "#1f4a63",
  "#5f4a1c",
  "#22523a",
  "#4a2a66",
  "#7c451c",
  "#2b2f45",
  "#74333f",
  "#3d4a2a",
];

// The size a book was modelled at (art/things/build.py).
const size = { deep: 0.185, high: 0.26, thick: 0.046 } as const;

interface Standing {
  readonly colour: string;
  readonly matrix: Matrix4;
}

const upright = (
  x: number,
  y: number,
  thick: number,
  high: number,
  deep: number,
  lean = 0,
): Matrix4 =>
  new Matrix4().compose(
    new Vector3(x, y + high / 2, front + 0.012 + deep / 2),
    // Its spine toward the room.
    new Quaternion()
      .setFromAxisAngle(new Vector3(0, 0, 1), lean)
      .multiply(
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI),
      ),
    new Vector3(thick / size.thick, high / size.high, deep / size.deep),
  );

// Where each of the readable books stands.
export const slotOf = (book: number): Vector3 =>
  new Vector3(first + book * 0.058, shelfAt(reached) + 0.15, front + 0.1);

function filled(): { books: Standing[]; gaps: Vector3[] } {
  const random = noise(61);
  const books: Standing[] = [];
  const gaps: Vector3[] = [];
  const pick = (): string =>
    colours[Math.floor(random() * colours.length)] ?? "#6e2230";
  for (let row = 0; row < rows; row += 1) {
    const y = shelfAt(row);
    let x = from + 0.05;
    while (x < to - 0.09) {
      // The readable ones have their own place.
      if (
        row === reached &&
        x > first - 0.12 &&
        x < first + library.length * 0.058
      ) {
        x = first + library.length * 0.058;
        continue;
      }
      const chance = random();
      if (chance < 0.05 && x < to - 0.42) {
        // A pile lying down, for want of room.
        let up = y;
        const count = 2 + Math.floor(random() * 3);
        for (let k = 0; k < count; k += 1) {
          const thick = 0.032 + random() * 0.026;
          books.push({
            colour: pick(),
            matrix: new Matrix4().compose(
              new Vector3(x + 0.15, up + thick / 2, front + 0.13),
              new Quaternion()
                .setFromAxisAngle(
                  new Vector3(0, 1, 0),
                  Math.PI + (random() - 0.5) * 0.24,
                )
                .multiply(
                  new Quaternion().setFromAxisAngle(
                    new Vector3(0, 0, 1),
                    Math.PI / 2,
                  ),
                ),
              new Vector3(thick / size.thick, 1.04, 1),
            ),
          });
          up += thick + 0.001;
        }
        x += 0.32;
        continue;
      }
      if (chance < 0.11 && x < to - 0.36) {
        gaps.push(new Vector3(x + 0.13, y, front + 0.14));
        x += 0.27;
        continue;
      }
      const thick = 0.026 + random() ** 1.5 * 0.044;
      const high = 0.23 + random() * 0.14;
      const deep = 0.16 + random() * 0.07;
      // Next to a gap a book may lean.
      const lean = random() < 0.07 ? 0.13 : 0;
      books.push({
        colour: pick(),
        matrix: upright(
          x + thick / 2 + lean * high * 0.5,
          y,
          thick,
          high,
          deep,
          -lean,
        ),
      });
      x += thick + 0.0015 + lean * high * 1.05;
    }
  }
  return { books, gaps };
}

export function buildShelves(rooms: Rooms, detail = 2): Shelves {
  const group = new Group();
  const tone = rooms.tones.office;
  const wood = painted(tone, { color: "#4c2f1a", stuff: "wood" });
  const middle = (from + to) / 2;
  const deep = back - front;
  group.add(
    block(wood, [to - from + 0.1, 2.72, 0.03], [middle, 1.36, back]),
    block(
      wood,
      [0.06, 2.72, deep + 0.02],
      [from - 0.02, 1.36, front + deep / 2],
    ),
    block(wood, [0.06, 2.72, deep + 0.02], [to + 0.02, 1.36, front + deep / 2]),
    ...Array.from({ length: rows + 1 }, (_, row) =>
      block(
        wood,
        [to - from, 0.035, deep],
        [middle, shelfAt(row) - 0.018, front + deep / 2],
      ),
    ),
    // A light along the front of each shelf, over the books below it.
    ...Array.from({ length: rows }, (_, row) =>
      block(
        glowing("#ffca85", 0.9),
        [to - from - 0.1, 0.008, 0.014],
        [middle, shelfAt(row + 1) - 0.041, front + 0.02],
      ),
    ),
  );
  // Beside them, under the looking glass, a low press with drawers.
  const brass = painted(tone, { color: "#d9973f", stuff: "brass" });
  const low = { from: 6.94, to: from - 0.09 } as const;
  const wide = low.to - low.from;
  const at = low.from + wide / 2;
  group.add(
    block(wood, [wide, 0.76, deep], [at, 0.4, front + deep / 2]),
    block(wood, [wide + 0.05, 0.035, deep + 0.03], [at, 0.8, front + deep / 2]),
    ...[-0.25, 0.25].flatMap((side) =>
      [0.24, 0.56].flatMap((y) => [
        block(
          wood,
          [wide * 0.46, 0.27, 0.02],
          [at + side * wide, y, front - 0.004],
        ),
        block(brass, [0.12, 0.014, 0.02], [at + side * wide, y, front - 0.022]),
      ]),
    ),
  );
  const { books, gaps } = filled();
  gaps.push(new Vector3(low.from + 0.24, 0.818, front + 0.15));
  const readable = library.map((book, k): Standing => ({
    colour: book.colour,
    matrix: upright(
      first + k * 0.058,
      shelfAt(reached),
      0.05,
      0.29 + 0.012 * (k % 3),
      0.205,
    ),
  }));
  const all = [...readable, ...books];
  // Drawn in software, a book is a plain bound block.
  const plain = new BoxGeometry(size.thick, size.high, size.deep);
  const parts: readonly (readonly [BufferGeometry | undefined, Material])[] =
    detail === 0
      ? [[plain, painted(tone, { color: "#ffffff" })]]
      : [
          [shapesOf("book").get("cover"), tooled(tone)],
          [shapesOf("book").get("pages"), pageEdges()],
        ];
  const drawn = parts.flatMap(([shape, stuff]) => {
    if (shape === undefined) return [];
    const made = new InstancedMesh(shape, stuff, all.length);
    all.forEach(({ colour, matrix }, k) => {
      made.setMatrixAt(k, matrix);
      made.setColorAt(k, new Color(colour));
    });
    made.name = detail === 0 ? "kept" : "books";
    made.receiveShadow = true;
    group.add(made);
    return [made];
  });
  // What stands in the gaps: a cut stone, a scroll or two, a smaller relic of his own.
  gaps.forEach((at, k) => {
    const kinds = ["tier0", "scroll", "tier2", "scroll", "tier3"] as const;
    const kind = kinds[k % kinds.length] ?? "scroll";
    const thing = modelled(kind, relicStuffs(), plainStuff());
    thing.position.copy(at);
    if (kind === "scroll") {
      thing.position.y += 0.036;
      thing.rotation.y = 0.2 * Math.sin(k * 3);
      thing.scale.setScalar(0.72);
    } else thing.position.y += 0.085;
    group.add(thing);
  });
  const hidden = new Matrix4().makeScale(0, 0, 0);
  let was: number | null = null;
  return {
    group,
    update(out) {
      if (out === was) return;
      for (const mesh of drawn) {
        for (const book of [was, out]) {
          const standing = book === null ? undefined : readable[book];
          if (book !== null && standing !== undefined)
            mesh.setMatrixAt(book, book === out ? hidden : standing.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      was = out;
    },
  };
}
