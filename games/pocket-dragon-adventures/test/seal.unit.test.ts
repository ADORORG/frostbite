import { describe, expect, it } from "vitest";

import { cardFor, type CardFacts, cardsKept } from "../src/card/facts.ts";
import { hashed } from "../src/card/seal/cipher.ts";
import { bitsIn, createSealer, lettersOf } from "../src/card/seal/code.ts";
import {
  paintPlate,
  plateSize,
  readPlate,
  sealPlaces,
  spaced,
} from "../src/card/seal/plate.ts";
import {
  everyCard,
  sealedAs,
  sealedIn,
  sealLong,
  sealOf,
} from "../src/card/seal/sealed.ts";
import {
  minuteOf,
  runMark,
  timeSaid,
  type Won,
  wonKept,
} from "../src/card/seal/won.ts";
import type { Pen } from "../src/card/metals.ts";
import { cardHigh, cardWide } from "../src/card/size.ts";
import { startRun } from "../src/rules/state.ts";
import { outfitIds } from "../src/view/beast/wardrobe.ts";
import { dragons } from "../src/view/dragons/catalog.ts";

// The seal under a card's picture: what goes in comes out, nothing else gets in, and it can be read off a worn picture.
const won: Won = { at: 516_040, device: "phone", run: 20_481_511 };
const run = { ...startRun(2), eggs: 0b11, shards: 0b111, tick: 3_900 };
const factsOf = (id: string, more: Partial<CardFacts> = {}): CardFacts => {
  const card = cardFor(id, run, { dragon: "tiger", outfit: "royal" });
  if (card === null) throw new Error(`no card ${id}`);
  return { ...card, ...more };
};

describe("the small hash the seal is made with", () => {
  it("answers as its authors' own table says it must", () => {
    const table: readonly (readonly [number, string])[] = [
      [0, "218d1f59b9b83cc8"],
      [1, "be552412f8387315"],
      [2, "064f39ef7c50eb57"],
      [3, "ce0f1a45f7060679"],
      [4, "d5e78a175be52ea1"],
      [7, "ff202728b07bc684"],
      [8, "edfee820bce4858c"],
      [31, "863c7f155c34117c"],
      [63, "2ea63c71bf326087"],
    ];
    for (const [long, hex] of table) {
      const [one, two] = hashed(
        [0x03020100, 0x07060504],
        Array.from({ length: long }, (_, k) => k),
      );
      const bytes = [one, two].flatMap((word) =>
        [0, 8, 16, 24].map((by) => (word >>> by) & 255),
      );
      expect(
        bytes.map((byte) => byte.toString(16).padStart(2, "0")).join(""),
        String(long),
      ).toBe(hex);
    }
  });
});

describe("a card's seal", () => {
  it("says all that was put in it, for every card, dragon and outfit", () => {
    everyCard.forEach((id, k) => {
      const card = factsOf(id, {
        dragon: dragons[k % dragons.length]?.id ?? "tiger",
        outfit: outfitIds[k % outfitIds.length] ?? "street",
        ...(id === "final-score" ? { parts: [90, 60, 55, 70, 40] } : {}),
      });
      const { bits, code } = sealOf(card, won, 777, 3, 1_000 + k);
      expect(bits).toHaveLength(sealLong);
      expect(sealedAs(code), id).toEqual({
        card: id,
        copy: 3,
        dragon: card.dragon,
        dun: card.dun,
        eggs: 2,
        honor: card.honor,
        outfit: card.outfit,
        owner: 777,
        points: id === "final-score" ? 6_650 : 0,
        score: card.score,
        seconds: card.seconds,
        shards: 3,
        won,
      });
    });
  });

  it("is another for every copy, and says nothing with any one bit of it changed", () => {
    const card = factsOf("swift");
    const codes = new Set(
      Array.from({ length: 200 }, (_, k) => sealOf(card, won, 5, 1, k).code),
    );
    expect(codes.size).toBe(200);
    const { bits } = sealOf(card, won, 5, 1, 99);
    for (let at = 0; at < bits.length; at += 1)
      expect(
        sealedIn(bits.map((bit, k) => (k === at ? 1 - bit : bit))),
        String(at),
      ).toBeNull();
    expect(sealedIn(bits.slice(1))).toBeNull();
    expect(sealedIn(null)).toBeNull();
    expect(sealedAs("no such seal")).toBeNull();
  });

  it("is refused when it is another game's, another edition's, or of a card that never was", () => {
    const fields = [
      ["edition", 4],
      ["card", 7],
      ["rest", 178],
    ] as const;
    const with_ = (word: string, edition: number, card: number) =>
      sealedIn(
        createSealer(fields, word).seal({ card, edition, rest: 0 }, 7).bits,
      );
    const ours = "pocket-dragon-adventures card seal 1";
    expect(with_(ours, 1, 0)?.card).toBe(everyCard[0]);
    expect(with_(ours, 1, 126)).toBeNull();
    expect(with_(ours, 2, 0)).toBeNull();
    expect(with_("another game", 1, 0)).toBeNull();
  });

  it("is forgiven for how it is typed, and holds no more than it has room for", () => {
    const { code } = sealOf(factsOf("swift"), won, 5, 5_000, 12);
    expect(spaced(code).split(" ").join("")).toBe(code);
    const typed = spaced(code)
      .toLowerCase()
      .replaceAll("0", "o")
      .replaceAll("1", "l");
    expect(sealedAs(typed)?.card).toBe("swift");
    expect(sealedAs(code)?.copy).toBe(1_023);
    expect(bitsIn("U")).toBeNull();
    expect(lettersOf(31, 2)).toBe("0Z");
  });
});

// A picture of a card with nothing on it but what is drawn in boxes, as soft as a messenger leaves it.
function sheet(): {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  readonly pen: Pen;
  readonly width: number;
} {
  const data = new Uint8ClampedArray(cardWide * cardHigh * 4);
  const box = (x: number, y: number, wide: number, high: number): void => {
    for (let v = y; v < y + high; v += 1)
      data.fill(255, (v * cardWide + x) * 4, (v * cardWide + x + wide) * 4);
  };
  const none = (): undefined => undefined;
  const pen = {
    beginPath: none,
    fill: none,
    fillRect: box,
    fillText: none,
    restore: none,
    roundRect: none,
    save: none,
  };
  // (All the plate is painted with; the rest of a pen is not wanted.)
  return { data, pen: pen as unknown as Pen, width: cardWide };
}

describe("the bars under the picture", () => {
  it("are read back from each place a seal may be, a dot out or not", () => {
    for (const [name, [x, y]] of Object.entries(sealPlaces))
      for (const [dx, dy] of [
        [0, 0],
        [2, -1],
        [-2, 1],
      ] as const) {
        const { data, pen, width } = sheet();
        const seal = sealOf(factsOf("light-the-way"), won, 5, 1, 3);
        paintPlate(pen, seal, "words", [x + dx, y + dy], "#ffffff");
        expect(readPlate({ data, width })?.card, name).toBe("light-the-way");
        // Painted over, a little of it, they say nothing.
        data.fill(
          255,
          ((y + 33) * width + x + 200) * 4,
          ((y + 33) * width + x + 260) * 4,
        );
        data.fill(
          255,
          ((y + 34) * width + x + 200) * 4,
          ((y + 34) * width + x + 260) * 4,
        );
        data.fill(
          255,
          ((y + 35) * width + x + 200) * 4,
          ((y + 35) * width + x + 260) * 4,
        );
        data.fill(
          255,
          ((y + 36) * width + x + 200) * 4,
          ((y + 36) * width + x + 260) * 4,
        );
        expect(readPlate({ data, width }), name).toBeNull();
      }
  });

  it("fit on the plate, the plate on the card, and there is nothing to read on a card with none", () => {
    for (const [x, y] of Object.values(sealPlaces)) {
      expect(x + plateSize.wide).toBeLessThan(cardWide - 40);
      expect(y + plateSize.high).toBeLessThan(cardHigh);
    }
    expect(14 + Math.ceil(sealLong / 2) * 5).toBeLessThan(plateSize.wide - 13);
    const { data, width } = sheet();
    expect(readPlate({ data, width })).toBeNull();
  });
});

describe("the moment a card was won", () => {
  it("is told to the minute, the same everywhere, and its run by a number of its own", () => {
    const at = minuteOf(Date.UTC(2026, 11, 25, 21, 4, 59));
    expect(timeSaid(at)).toBe("25 Dec 2026 21:04");
    expect(minuteOf(0)).toBe(0);
    const marks = new Set(Array.from({ length: 500 }, (_, k) => runMark(k)));
    expect(marks.size).toBe(500);
    expect(Math.max(...marks)).toBeLessThan(2 ** 25);
  });

  it("is kept with the card, and left out where what was kept is not one", () => {
    const card = factsOf("swift", { won });
    expect(cardsKept({ cards: [card] })[0]?.won).toEqual(won);
    for (const wrong of [
      null,
      7,
      {},
      { ...won, at: -1 },
      { ...won, run: 1.5 },
      { ...won, run: 2 ** 25 },
      { ...won, device: "toaster" },
    ]) {
      expect(wonKept(wrong)).toBeNull();
      expect(cardsKept({ cards: [{ ...card, won: wrong }] })[0]).toEqual(
        factsOf("swift"),
      );
    }
  });
});
