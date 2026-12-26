import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type Texture,
  Vector3,
} from "three";

import type { Book } from "../../script/books.ts";
import { taperedTube } from "../body/tube.ts";
import { pebble } from "../world/shapes.ts";
import { engrave } from "./engravings.ts";
import { titled } from "./leather.ts";
import { drawWords, type Room } from "./lettering.ts";
import { pageEdges, paper } from "./paper.ts";

// The book in the lead's hands, open before their eyes: two boards of tooled leather, a thickness of pages either side of the fold, each
// curving up out of it, and a leaf that lifts, bends and falls over when the page is turned. It lies facing +z, its top toward +y.
export const page = { high: 0.272, wide: 0.2 } as const;
const tall = page.high / page.wide;
const thick = 0.017;
const cuts = 26;
const words: Room = { from: 0.17, margin: 0.15, to: tall - 0.27 };
const title: Room = { from: 0.24, margin: 0.17, to: tall * 0.72 };

// How far a page stands up from the boards, this far (metres) from the fold.
const lift = (x: number): number =>
  thick * (1 - Math.exp(-x / 0.011)) +
  0.007 * Math.sin(Math.PI * Math.min(1, x / page.wide));

// A sheet with its corners where `at` puts each cut across it.
function sheet(): BufferGeometry {
  return new PlaneGeometry(page.wide, page.high, cuts, 1);
}
function shape(
  geometry: BufferGeometry,
  at: (t: number) => readonly [number, number],
): void {
  const place = geometry.getAttribute("position");
  for (let row = 0; row < 2; row += 1)
    for (let k = 0; k <= cuts; k += 1) {
      const [x, z] = at(k / cuts);
      place.setXYZ(
        row * (cuts + 1) + k,
        x,
        (row === 0 ? 0.5 : -0.5) * page.high,
        z,
      );
    }
  place.needsUpdate = true;
  geometry.computeVertexNormals();
}

// The edges of the pages under the top one: along the front, the head and the foot.
function edges(s: 1 | -1): BufferGeometry {
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const wall = (points: readonly (readonly [number, number])[]): void => {
    const first = at.length / 3;
    points.forEach(([x, y], k) => {
      const z = lift(Math.abs(x)) - 0.0004;
      at.push(x, y, 0, x, y, z);
      uv.push(k / points.length, 0, k / points.length, 1);
      if (k > 0)
        index.push(
          first + k * 2 - 2,
          first + k * 2,
          first + k * 2 - 1,
          first + k * 2 - 1,
          first + k * 2,
          first + k * 2 + 1,
        );
    });
  };
  const half = page.high / 2;
  const along = Array.from(
    { length: cuts + 1 },
    (_, k) => (k / cuts) * page.wide * s,
  );
  wall(along.map((x) => [x, half]));
  wall(along.map((x) => [x, -half]));
  wall([
    [page.wide * s, half],
    [page.wide * s, -half],
  ]);
  const made = new BufferGeometry();
  made.setAttribute("position", new Float32BufferAttribute(at, 3));
  made.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  return made;
}

// Where a leaf part way over lies, `t` across it from the fold: it is lifted by its outer edge, so its middle lags and it bends.
export function leafAt(turned: number, t: number): readonly [number, number] {
  const swing = turned * turned * (3 - 2 * turned) * Math.PI;
  const bend = Math.sin(Math.PI * turned) * 1.15;
  let x = 0;
  let z = thick * 0.6;
  const steps = 10;
  for (let k = 0; k < steps; k += 1) {
    const a = swing + bend * (0.55 - ((k + 0.5) / steps) * t);
    x += (Math.cos(a) * page.wide * t) / steps;
    z += (Math.sin(a) * page.wide * t) / steps;
  }
  // Lying down at either end, it is one with the pages it lies on.
  const flat = Math.max(0, 1 - Math.min(turned, 1 - turned) * 7);
  const rest = (turned < 0.5 ? 1 : -1) * page.wide * t;
  return [
    x + (rest - x) * flat,
    Math.max(z + (lift(Math.abs(rest)) + 0.0006 - z) * flat, 0.001),
  ];
}

export interface OpenBook {
  readonly group: Group;
  // Which book, how far it is open (0 shut to 1), the opening it is at and how far the leaf to it has turned, and the words read so far.
  show(
    book: Book,
    open: number,
    opening: number,
    turned: number,
    read: number,
  ): void;
}

export function createOpenBook(): OpenBook {
  const group = new Group();
  const tone = { value: 1 };
  const cover = titled(tone);
  const inside = titled(tone);
  const left = new Group();
  [left, group].forEach((side, k) => {
    const s = k === 0 ? -1 : 1;
    const board = new Mesh(
      pebble(page.wide + 0.008, page.high + 0.014, 0.0045),
      inside.material,
    );
    board.position.set((s * (page.wide + 0.008)) / 2, 0, -0.0032);
    side.add(board);
  });
  // The outside of the front board, with the title on it (seen while it is shut).
  const face = new Mesh(
    new PlaneGeometry(page.wide + 0.006, page.high + 0.012),
    cover.material,
  );
  face.rotation.y = Math.PI;
  face.position.set(-(page.wide + 0.008) / 2, 0, -0.0058);
  left.add(face);
  const spine = new Mesh(
    pebble(0.034, page.high + 0.014, 0.0045),
    inside.material,
  );
  spine.position.z = -0.0045;
  const edge = pageEdges();
  const papers = {
    back: paper("left"),
    front: paper("right"),
    left: paper("left"),
    right: paper("right"),
  };
  const lying = (s: 1 | -1): Mesh => {
    const made = new Mesh(
      sheet(),
      (s > 0 ? papers.right : papers.left).material,
    );
    // From the fold out on the right; from the outer edge in on the left, so its picture is the right way round.
    shape(made.geometry, (t) => {
      const x = s > 0 ? t * page.wide : (t - 1) * page.wide;
      return [x, lift(Math.abs(x))];
    });
    return made;
  };
  left.add(lying(-1), new Mesh(edges(-1), edge));
  group.add(left, spine, lying(1), new Mesh(edges(1), edge));
  // The leaf, one side of it each page.
  const front = new Mesh(sheet(), papers.front.material);
  const back = new Mesh(sheet(), papers.back.material);
  papers.front.material.side = 0;
  papers.back.material.side = 0;
  const leaf = new Group();
  leaf.add(front, back);
  // A ribbon to keep the place.
  const ribbon = new Mesh(
    taperedTube(
      Array.from({ length: 22 }, (_, k) => {
        const t = k / 21;
        return new Vector3(
          0.004 + 0.01 * Math.sin(t * 3.4) * t,
          page.high / 2 - t * (page.high + 0.055),
          lift(0.004) + 0.0018 + (t > 0.84 ? -(t - 0.84) * 0.1 : 0),
        );
      }),
      {
        across: 0.12,
        radius: () => 0.0042,
        sides: 6,
        up: new Vector3(0, 0, 1),
      },
    ),
    new MeshStandardMaterial({
      color: "#b0263c",
      emissive: "#5a0f1c",
      roughness: 0.5,
    }),
  );
  group.add(leaf, ribbon);
  let shown = "";
  let owned: Texture[] = [];
  let counts: number[] = [];
  const pictures: { left: Texture | null; right: Texture | null }[] = [];
  const fill = (book: Book): void => {
    for (const one of owned) one.dispose();
    owned = [];
    pictures.length = 0;
    const keep = (made: ReturnType<typeof drawWords>): Texture | null => {
      if (made !== null) owned.push(made.texture);
      return made?.texture ?? null;
    };
    counts = [];
    for (const { picture, words: text } of book.pages) {
      const right = drawWords(text, tall, words, (pen, w, h) => {
        engrave(pen, w, h, null);
      });
      counts.push(right?.count ?? text.split(" ").length);
      pictures.push({
        left: keep(
          drawWords("", tall, words, (pen, w, h) => {
            engrave(pen, w, h, picture);
          }),
        ),
        right: keep(right),
      });
    }
    cover.press(
      keep(
        drawWords(book.title, tall, title, (pen, w, h) => {
          engrave(pen, w, h, null);
        }),
      ),
      book.colour,
    );
    inside.press(null, book.colour);
  };
  return {
    group,
    show(book, open, opening, turned, read) {
      if (book.title !== shown) {
        shown = book.title;
        fill(book);
      }
      left.rotation.y = (1 - open) * Math.PI * 0.985;
      const turning = turned < 1 && opening > 0;
      const now = pictures[opening];
      const before = pictures[Math.max(0, opening - 1)];
      papers.left.write((turning ? before : now)?.left ?? null);
      papers.right.write(now?.right ?? null);
      papers.right.read(turning ? 0 : read);
      leaf.visible = turning;
      ribbon.visible = open > 0.98;
      if (!turning) return;
      papers.front.write(before?.right ?? null);
      papers.front.read(counts[Math.max(0, opening - 1)] ?? 0);
      papers.back.write(now?.left ?? null);
      shape(front.geometry, (t) => leafAt(turned, t));
      // The other side of it runs the other way.
      shape(back.geometry, (t) => leafAt(turned, 1 - t));
    },
  };
}
