import { describe, expect, it } from "vitest";

import { leads } from "../src/rules/leads.ts";
import { milestones } from "../src/rules/milestones.ts";
import { boasts } from "../src/script/cards.ts";
import { saidOf } from "../src/ui/check.ts";
import { hashed } from "../src/ui/seal/cipher.ts";
import { bitsIn, lettersOf } from "../src/ui/seal/code.ts";
import { cardSize, paintPlate, readPlate } from "../src/ui/seal/plate.ts";
import {
  type Entry,
  entryIn,
  finePrint,
  minuteOf,
  runMark,
  sealOf,
  timeSaid,
} from "../src/ui/seal/sealed.ts";

const entry: Entry = {
  at: 521_000,
  card: "swift-floe",
  copy: 2,
  crystals: 21,
  device: "phone",
  eggs: 13,
  keys: 11,
  lead: 1,
  round: 2,
  run: runMark(424_242),
  score: 8254,
};

describe("a card's seal", () => {
  it("is made with a hash that answers as its authors' own table says it must", () => {
    for (const [long, hex] of [
      [0, "218d1f59b9b83cc8"],
      [7, "ff202728b07bc684"],
      [63, "2ea63c71bf326087"],
    ] as const) {
      const bytes = Array.from({ length: long }, (_, k) => k);
      const said = hashed([0x03020100, 0x07060504], bytes)
        .flatMap((word) => [0, 8, 16, 24].map((by) => (word >>> by) & 255))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      expect(said).toBe(hex);
    }
  });

  it("says what went into it, for every card and hero there is, and no two copies look the same", () => {
    for (const { id } of milestones)
      for (let lead = 0; lead < leads.length; lead += 1) {
        const one = { ...entry, card: id, lead };
        expect(entryIn(sealOf(one, 77).bits)).toEqual(one);
      }
    expect(sealOf(entry, 1).code).not.toBe(sealOf(entry, 2).code);
    expect(entryIn(bitsIn(sealOf(entry, 9).code.toLowerCase()))).toEqual(entry);
  });

  it("says nothing at all once any one of its bits is changed", () => {
    const { bits } = sealOf(entry, 12_345);
    bits.forEach((_, changed) => {
      const worn = bits.map((bit, k) => (k === changed ? 1 - bit : bit));
      expect(entryIn(worn)).toBeNull();
    });
    expect(entryIn(null)).toBeNull();
    expect(entryIn([1, 0, 1])).toBeNull();
    expect(bitsIn("U!")).toBeNull();
  });

  it("is read off the picture, though the picture has moved a dot or two and is worn", () => {
    const { high, wide } = cardSize;
    const data = new Uint8ClampedArray(wide * high * 4).fill(20);
    const fill = (x: number, y: number, w: number, h: number): void => {
      for (let row = Math.round(y) + 1; row < Math.round(y + h) + 1; row += 1)
        for (let k = Math.round(x) + 1; k < Math.round(x + w) + 1; k += 1)
          data.fill(
            190 + ((k * row) % 50),
            (row * wide + k) * 4,
            (row * wide + k) * 4 + 4,
          );
    };
    const words: string[] = [];
    const pen = {
      beginPath: () => undefined,
      fill: () => undefined,
      fillRect: fill,
      fillText: (text: string) => void words.push(text),
      restore: () => undefined,
      roundRect: () => undefined,
      save: () => undefined,
    } as unknown as CanvasRenderingContext2D;
    paintPlate(pen, sealOf(entry, 5), finePrint(entry), "#fff");
    expect(readPlate({ data, width: wide })).toEqual(entry);
    expect(words[0]).toContain("PHONE · COPY 2");
    expect(
      readPlate({ data: new Uint8ClampedArray(data.length), width: wide }),
    ).toBeNull();
  });

  it("says when, on what and in which run, and nothing of who", () => {
    expect(timeSaid(minuteOf(Date.UTC(2026, 11, 28, 4, 5)))).toBe(
      "2026-12-28 04:05",
    );
    expect(minuteOf(0)).toBe(0);
    expect(runMark(1)).not.toBe(runMark(2));
    const said = saidOf(entry);
    expect(said).toContain("won by");
    expect(said).toContain(lettersOf(entry.run, 5));
    expect(saidOf({ ...entry, card: "x", lead: 99 })).toContain("Real card: x");
  });

  it("has a boast for each of the milestones, and none for anything else", () => {
    expect(Object.keys(boasts).sort()).toEqual(
      milestones.map(({ id }) => id).sort(),
    );
  });
});
