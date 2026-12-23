import { Box3, Group, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { relics } from "../src/rules/collect.ts";
import { things } from "../src/rules/things.ts";
import type { News, PlayState } from "../src/rules/types.ts";
import { library } from "../src/script/books.ts";
import { createHeld } from "../src/view/book/held.ts";
import { layOut } from "../src/view/book/lettering.ts";
import { createOpenBook, leafAt, page } from "../src/view/book/open-book.ts";
import { outOfTheWay } from "../src/view/guiding.ts";
import { roomToRead } from "../src/view/holding.ts";
import { createReading, type Look } from "../src/view/reading.ts";
import { led } from "./support/states.ts";

const shelf = String(things.findIndex(({ id }) => id === "books"));
const news = (kind: News["kind"], detail: string, tick: number): News => ({
  detail,
  kind,
  tick,
});
const at = (tick: number, over: Partial<PlayState> = {}): PlayState =>
  led({ moving: -1, tick, x: 9_100, z: 5_950, ...over });

describe("looking at something closely", () => {
  it("takes a book down, turns a page at each act, and puts it back after the last", () => {
    const reading = createReading();
    const step = (state: PlayState, seconds: number): Look | null => {
      let look: Look | null = null;
      for (let t = 0; t < seconds; t += 0.05)
        look = reading.update(state, 0.05);
      return look;
    };
    expect(step(at(1), 0.2)).toBeNull();
    const open = step(at(2, { news: news("thing", shelf, 2) }), 2);
    expect(open).toMatchObject({
      at: { book: 0, kind: "book", opening: 0, turned: 1 },
      near: 1,
    });
    const pages = library[0]?.pages.length ?? 0;
    expect(pages).toBeGreaterThan(1);
    for (let k = 1; k < pages; k += 1) {
      const touched = at(2 + k * 40, {
        news: news("thing", shelf, 2 + k * 40),
      });
      const turning = step(touched, 0.3);
      expect(turning?.at).toMatchObject({ kind: "book", opening: k });
      expect(turning?.at.kind === "book" && turning.at.turned).toBeLessThan(1);
      expect(step(touched, 1.5)?.at).toMatchObject({ opening: k, turned: 1 });
    }
    // After the last page it goes back.
    expect(step(at(400, { news: news("thing", shelf, 400) }), 2)).toBeNull();
    // The next one down is the next book along.
    const next = at(500, { news: news("thing", shelf, 500) });
    expect(step(next, 2)?.at).toMatchObject({ book: 1, opening: 0 });
    // Walking off puts it back.
    expect(step({ ...next, moving: 3 }, 2)).toBeNull();
    // Another thing touched is not a book.
    expect(step(at(600, { news: news("thing", "0", 600) }), 1)).toBeNull();
    // A new run begins with the first book again.
    step(at(1), 0.1);
    expect(step(at(9, { news: news("thing", shelf, 9) }), 1)?.at).toMatchObject(
      { book: 0 },
    );
  });

  it("holds a clue and a relic up for a while each, and nothing while a moment is under way", () => {
    for (const [kind, seconds] of [
      ["clue", 7],
      ["relic", 6],
    ] as const) {
      const reading = createReading();
      const state = at(10, { news: news(kind, "2", 10) });
      let shown = 0;
      for (let t = 0; t < 12; t += 0.05) {
        const look = reading.update(state, 0.05);
        if (look !== null) {
          expect(look.at).toEqual({ index: 2, kind });
          shown += 0.05;
        }
      }
      expect(shown).toBeGreaterThan(seconds);
      expect(shown).toBeLessThan(seconds + 1.5);
      const busy = createReading();
      expect(busy.update({ ...state, moving: 2 }, 0.05)).toBeNull();
    }
  });

  it("turns whoever reads to where there is room before them", () => {
    const facing = (yaw: number): Vector3 =>
      new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    // From the shelves, into the room.
    expect(facing(roomToRead(new Vector3(9, 0, 6), "book", 0)).z).toBeCloseTo(
      -1,
    );
    // In the open, the way they face already.
    expect(roomToRead(new Vector3(0, 0, -9), "clue", 0.7)).toBe(0.7);
    // Nose to a wall, away from it.
    const turned = roomToRead(new Vector3(-2.6, 0, 7.5), "relic", -Math.PI / 2);
    expect(facing(turned).x).toBeGreaterThan(-0.5);
  });

  it("puts the camera at the reader's eyes, and before them the book, the scroll or the relic", () => {
    const held = createHeld();
    const lead = {
      at: new Vector3(9.1, 0, 5.95),
      height: 1.7,
      hero: "heerah" as const,
      yaw: Math.PI,
    };
    expect(held.update(null, lead, 0, 1.6)).toBeNull();
    expect(held.group.visible).toBe(false);
    const looks: readonly Look[] = [
      {
        at: { book: 0, kind: "book", opening: 1, turned: 0.4 },
        near: 1,
        since: 2,
      },
      { at: { index: 0, kind: "clue" }, near: 1, since: 3 },
      { at: { index: 1, kind: "relic" }, near: 1, since: 1 },
      { at: { index: 1, kind: "relic" }, near: 0.4, since: 0.2 },
      { at: { index: 4, kind: "clue" }, near: 0.3, since: 0.2 },
    ];
    for (const look of looks)
      for (const wide of [1.78, 0.5]) {
        const framed = held.update(look, lead, 1, wide);
        expect(held.group.visible).toBe(true);
        if (framed === null) throw new Error("nothing framed");
        // Eyes where a head is, looking the way they face and a little down.
        expect(framed.eye.y).toBeGreaterThan(1.3);
        expect(framed.look.z).toBeLessThan(framed.eye.z);
        expect(framed.look.y).toBeLessThan(framed.eye.y);
        expect(framed.fov).toBeGreaterThan(10);
        // (A tall screen sees as much across, so more up and down.)
        expect(framed.fov).toBeLessThan(wide > 1 ? 70 : 110);
      }
    expect(relics.length).toBeGreaterThan(1);
    expect(held.update(looks[0] ?? null, null, 2, 1.6)).toBeNull();
  });
});

describe("the book itself", () => {
  it("opens, and turns its leaf over from the right to the left without passing through its pages", () => {
    const book = createOpenBook();
    const first = library[0];
    if (first === undefined) throw new Error("no books");
    for (const [open, opening, turned, read] of [
      [0, 0, 1, 0],
      [0.5, 0, 1, 0],
      [1, 0, 1, 4],
      [1, 1, 0.1, 0],
      [1, 1, 0.6, 2],
      [1, 1, 1, 9],
    ] as const)
      book.show(first, open, opening, turned, read);
    book.show(library[1] ?? first, 1, 0, 1, 1);
    const size = new Box3()
      .setFromObject(new Group().add(book.group))
      .getSize(new Vector3());
    expect(size.x).toBeGreaterThan(page.wide * 1.9);
    for (let turned = 0; turned <= 1.0001; turned += 0.05)
      for (let t = 0; t <= 1; t += 0.1)
        expect(leafAt(turned, t)[1]).toBeGreaterThan(0);
    expect(leafAt(0, 1)[0]).toBeCloseTo(page.wide, 3);
    expect(leafAt(1, 1)[0]).toBeCloseTo(-page.wide, 3);
  });

  it("sets its words as large as they will go in the room there is, in order down the page", () => {
    const room = { from: 0.17, margin: 0.15, to: 1.09 };
    for (const { pages, title } of library)
      for (const { words } of [...pages, { words: title }]) {
        const { placed, size } = layOut(words, room);
        expect(size).toBeGreaterThan(0.05);
        expect(placed.map(({ word }) => word).join(" ")).toBe(words);
        placed.forEach((one, k) => {
          const half = (one.word.length * 0.48 * size) / 2;
          expect(one.x - half).toBeGreaterThanOrEqual(room.margin - 1e-6);
          expect(one.x + half).toBeLessThanOrEqual(1 - room.margin + 1e-6);
          expect(one.y).toBeGreaterThan(room.from);
          expect(one.y).toBeLessThan(room.to);
          const before = placed[k - 1];
          if (before !== undefined)
            expect(one.y > before.y || one.x > before.x).toBe(true);
        });
      }
    // What cannot fit is not drawn over the edge.
    expect(
      layOut("Unquestionably", { from: 0, margin: 0.49, to: 1 }).placed,
    ).toEqual([]);
  });
});

describe("Sparky, out of the way", () => {
  it("moves aside from the line between the camera and a face, and otherwise stays", () => {
    const camera = new Vector3(0, 1.5, -3);
    const face = new Vector3(0, 1.5, 0);
    const moved = outOfTheWay(new Vector3(0.1, 1.5, -1), camera, face);
    expect(Math.hypot(moved.x, moved.y - 1.5)).toBeGreaterThan(0.4);
    // Dead on the line, he goes up.
    expect(
      outOfTheWay(new Vector3(0, 1.5, -1), camera, face).y,
    ).toBeGreaterThan(1.9);
    for (const spot of [
      new Vector3(1.2, 1.5, -1),
      new Vector3(0, 1.5, -5),
      new Vector3(0, 1.5, 2),
    ])
      expect(outOfTheWay(spot, camera, face)).toBe(spot);
    expect(outOfTheWay(face, face, face)).toBe(face);
  });
});
