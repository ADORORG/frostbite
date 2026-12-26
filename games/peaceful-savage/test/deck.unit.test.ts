// @vitest-environment jsdom
import {
  Box3,
  type BufferGeometry,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { places } from "../src/rules/layout.ts";
import { deckWords, promptCards } from "../src/script/deck.ts";
import { buildHeldDeck } from "../src/view/deck/held.ts";
import {
  type Inks,
  paintBack,
  paintBox,
  paintFront,
} from "../src/view/deck/painting.ts";
import { cardsOf } from "../src/view/deck/pieces.ts";
import { backCell, giltAt, onSheet } from "../src/view/deck/sheets.ts";
import {
  boxPlace,
  cloth,
  fanned,
  fanPlace,
  flying,
  left,
  pileBoxed,
  pilePlace,
  type Place,
  propped,
  proppedPlace,
} from "../src/view/deck/spread.ts";
import { buildDeckTable } from "../src/view/deck/table.ts";
import { shapesOf } from "../src/view/world/modelled.ts";
import { drawing } from "./support/pen.ts";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const pen = (): CanvasRenderingContext2D => {
  const made = document.createElement("canvas").getContext("2d");
  if (made === null) throw new Error("no pen");
  return made;
};
const half = { high: 0.0885, wide: 0.0625 };
const corners = ({ at, turn }: Place): Vector3[] =>
  [-1, 1].flatMap((x) =>
    [-1, 1].map((y) =>
      new Vector3(x * half.wide, y * half.high, 0)
        .applyQuaternion(turn)
        .add(at),
    ),
  );
const reaches = (name: string): Box3 => {
  const all = new Box3();
  for (const [, shape] of shapesOf(name)) {
    shape.computeBoundingBox();
    if (shape.boundingBox !== null) all.union(shape.boundingBox);
  }
  return all;
};

describe("what is printed on the family's deck", () => {
  it("is every card's own words, and the deck's name on every side of its box a hand can turn to", () => {
    const { written } = drawing();
    promptCards.forEach((_, index) => {
      paintFront(pen(), index);
    });
    for (const { title } of promptCards) expect(written).toContain(title);
    const words = written.join(" ");
    for (const { ask } of promptCards) expect(words).toContain(ask);
    written.length = 0;
    paintFront(pen(), promptCards.length);
    expect(written).toEqual([]);
    paintBox(pen());
    expect(written.filter((line) => line === deckWords.name)).toHaveLength(3);
    expect(written.join("")).toContain(deckWords.stacked.join(""));
    expect(deckWords.stacked.join("")).toBe(deckWords.name);
    expect(written.join(" ")).toContain(deckWords.does);
    written.length = 0;
    paintBack(pen());
    expect(written).toEqual([...deckWords.stacked]);
  });

  it("is painted again to say what is foil, with the same gold and never the card's own colours", () => {
    drawing();
    const asked: string[] = [];
    const inks: Inks = {
      gold: (colour) => {
        asked.push(colour);
        return "foil";
      },
      plain: () => "card",
    };
    paintFront(pen(), 0, inks);
    paintBack(pen(), inks);
    paintBox(pen(), inks);
    expect(new Set(asked)).toEqual(new Set(["#ffe2a0", "#ffcf6a"]));
  });

  it("puts each card on its own part of the sheet, clear of the gilt for the edges", () => {
    const middles = Array.from({ length: backCell + 1 }, (_, cell) =>
      onSheet(cell, 0.5, 0.5),
    );
    expect(new Set(middles.map(String)).size).toBe(promptCards.length + 1);
    for (const [cell] of middles.entries()) {
      const [[west, south], [east, north]] = [
        onSheet(cell, 0, 0),
        onSheet(cell, 1, 1),
      ];
      for (const [k, [u, v]] of middles.entries())
        expect(u > west && u < east && v > south && v < north).toBe(k === cell);
      expect(south).toBeGreaterThan(giltAt[1]);
      expect(north).toBeLessThanOrEqual(1);
    }
    // A card's face takes its own part of it, and its back the back's.
    const uv = cardsOf("deckcard", 6).getAttribute("uv");
    const seen = Array.from({ length: uv.count }, (_, k) => uv.getX(k));
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0.2 - 1e-6);
    expect(() => cardsOf("sock" as "deckcard")).toThrow("sock");
  });
});

describe("where the cards lie", () => {
  const top = reaches("decktable");

  it("is on the table, every corner of every card, just over the cloth", () => {
    fanned.forEach((_, k) => {
      for (const corner of corners(fanPlace(k))) {
        expect(corner.y).toBeGreaterThan(cloth - 0.001);
        expect(corner.y).toBeLessThan(cloth + 0.012);
        // The top is an oval.
        const [x, z] = [corner.x / top.max.x, corner.z / top.max.z];
        expect(Math.hypot(x, z)).toBeLessThan(1);
      }
    });
  });

  it("is in a fan, each on the one before and none on the box, the pile or the stand", () => {
    const at = fanned.map((_, k) => fanPlace(k).at);
    for (let k = 1; k < at.length; k += 1) {
      const [was, is] = [at[k - 1], at[k]];
      if (was === undefined || is === undefined) throw new Error("no card");
      expect(is.x).toBeGreaterThan(was.x);
      expect(is.distanceTo(was)).toBeLessThan(half.wide * 2);
    }
    const [box, pile] = [reaches("deckbox"), reaches("deckpile")];
    const stood = [
      { at: boxPlace.at, far: Math.hypot(box.max.x, box.max.z) },
      { at: pilePlace.at, far: Math.min(pile.max.x, pile.max.z) },
    ];
    for (const { at: thing, far } of stood)
      fanned.forEach((_, k) => {
        for (const corner of corners(fanPlace(k)))
          expect(
            Math.hypot(corner.x - thing.x, corner.z - thing.z),
          ).toBeGreaterThan(far * 0.98);
      });
  });

  it("leaves a card of each kind when the box is taken along", () => {
    const kinds = [...left].map((k) => promptCards[fanned[k] ?? -1]?.suit);
    expect(new Set(kinds)).toEqual(new Set(["deep", "light", "see"]));
    expect([...fanned, propped].sort()).toEqual(promptCards.map((_, k) => k));
  });

  it("is come to from inside the box, up and out of it before going across", () => {
    const now = { at: new Vector3(), turn: new Quaternion() };
    const rim = boxPlace.at.y + reaches("deckbox").max.y;
    for (const [to, from] of [
      [fanPlace(7), undefined],
      [proppedPlace, undefined],
      [pilePlace, pileBoxed],
    ] as const) {
      flying(to, 0, now, from, from === undefined ? 1 : 0);
      expect(now.at.x).toBeCloseTo(boxPlace.at.x);
      expect(now.at.y).toBeLessThan(rim);
      for (let far = 0; far < 1; far += 0.02) {
        flying(to, far, now, from, from === undefined ? 1 : 0);
        const gone = Math.hypot(
          now.at.x - boxPlace.at.x,
          now.at.z - boxPlace.at.z,
        );
        if (gone > 0.02 && gone < 0.06) expect(now.at.y).toBeGreaterThan(rim);
        expect(now.at.y).toBeGreaterThan(cloth - 0.001);
      }
      flying(to, 1, now, from, from === undefined ? 1 : 0);
      expect(now.at.distanceTo(to.at)).toBeCloseTo(0);
      expect(now.turn.angleTo(to.turn)).toBeCloseTo(0, 3);
    }
  });
});

describe("the deck's table", () => {
  const stand = { x: places.deck.x - 900, z: places.deck.z };
  const seen = (group: Group) =>
    group.children.filter(({ name, visible }) => name === "card" && visible);
  const box = (group: Group) => group.getObjectByName("deckbox");
  const lid = (group: Group): number =>
    Math.min(...(box(group)?.children ?? []).map(({ rotation }) => rotation.x));
  const made = () => {
    drawing();
    const table = buildDeckTable({ value: 1 });
    let time = 0;
    const show = (touchedTree: boolean, deck: boolean, seconds = 0.05) => {
      for (let k = 0; k < seconds * 20; k += 1)
        table.update({ ...stand, deck, touchedTree }, (time += 0.05), 0.05);
      return table.group;
    };
    return show;
  };

  it("is a shut box until the tree is touched, and then the cards come out one after another", () => {
    const show = made();
    expect(seen(show(false, false))).toHaveLength(0);
    expect(lid(show(false, false))).toBeCloseTo(0);
    const partly = seen(show(true, false, 0.8)).length;
    expect(partly).toBeGreaterThan(0);
    expect(partly).toBeLessThan(promptCards.length);
    expect(seen(show(true, false, 3))).toHaveLength(promptCards.length);
    expect(lid(show(true, false))).toBeLessThan(-1.5);
  });

  it("is as it was left when it is first seen, already dealt or already taken", () => {
    expect(seen(made()(true, false))).toHaveLength(promptCards.length);
    const taken = made()(true, true);
    expect(box(taken)?.visible).toBe(false);
    expect(seen(taken)).toHaveLength(left.size + 1);
  });

  it("goes back in its box when it is picked up, and the box goes along", () => {
    const show = made();
    show(true, false, 4);
    expect(box(show(true, true, 0.3))?.visible).toBe(true);
    const after = show(true, true, 3);
    expect(box(after)?.visible).toBe(false);
    expect(seen(after)).toHaveLength(left.size + 1);
    expect(box(show(true, false, 0.1))?.visible).toBe(true);
  });

  it("has its own colours back before the grey hall does, and leaves them lying there", () => {
    drawing();
    const table = buildDeckTable({ value: 0.08 });
    const colour = (touchedTree: boolean, deck = false): number => {
      for (let k = 0; k < 80; k += 1)
        table.update({ ...stand, deck, touchedTree }, k / 20, 0.05);
      const [card] = table.group.children.filter(({ name }) => name === "card");
      const { material } = card as Mesh<BufferGeometry, MeshStandardMaterial>;
      const shader = { fragmentShader: "", uniforms: {}, vertexShader: "" };
      material.onBeforeCompile(shader as never, null as never);
      return (shader.uniforms as { savageColour: { value: number } })
        .savageColour.value;
    };
    expect(colour(false)).toBe(0.08);
    expect(colour(true)).toBeGreaterThan(0.9);
    expect(colour(true, true)).toBeGreaterThan(0.9);
  });

  it("stirs a little for somebody who stands by it", () => {
    const show = made();
    show(true, false, 4);
    let most = 0;
    for (let k = 0; k < 120; k += 1)
      for (const card of seen(show(true, false)).slice(0, fanned.length))
        most = Math.max(most, card.position.y);
    expect(most).toBeGreaterThan(cloth + 0.02);
  });
});

describe("the deck held up close", () => {
  it("opens, and its cards rise and spread over it, no two of them in the same place", () => {
    drawing();
    const { group, show } = buildHeldDeck();
    const cards = group.children.filter(({ name }) => name === "card");
    expect(cards).toHaveLength(promptCards.length);
    show(0, 0);
    expect(cards.some(({ visible }) => visible)).toBe(false);
    show(1.45, 0);
    const risen = cards.map(({ position }) => position.x);
    expect(Math.max(...risen) - Math.min(...risen)).toBeLessThan(0.15);
    show(9, 0);
    const spread = cards.map(({ position }) => position.x);
    expect(Math.max(...spread) - Math.min(...spread)).toBeGreaterThan(0.25);
    const deep = cards.map(({ position }) => position.z);
    for (let k = 1; k < deep.length; k += 1)
      expect(deep[k] ?? 0).toBeGreaterThan((deep[k - 1] ?? 0) + 0.004);
    // Each a card of its own.
    const faces = cards.map((card) =>
      String((card as Mesh).geometry.getAttribute("uv").array.slice(0, 8)),
    );
    expect(new Set(faces).size).toBe(promptCards.length);
  });
});
