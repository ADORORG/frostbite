// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  cardBack,
  cardFront,
  drawCard,
  faceOf,
  forgetCard,
  idOf,
  isFace,
} from "../src/card/faces.ts";
import { cardFor, type CardFacts, cardsKept } from "../src/card/facts.ts";
import { wrapped } from "../src/card/front.ts";
import { markOf } from "../src/card/marks.ts";
import { createCards } from "../src/page/cards.ts";
import { milestoneIds } from "../src/rules/milestones.ts";
import { startRun } from "../src/rules/state.ts";
import {
  cardLines,
  cardWords,
  isCard,
  lineOf,
  playAt,
  trophies,
  trophyIds,
} from "../src/script/cards.ts";
import { cardModel } from "../src/view/close-up/card-model.ts";
import type { Choice } from "../src/view/hero.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";

// The players' cards: one for every milestone and every trophy, each drawn and each with something to say; kept, taken back and won again.
let pen = recorder();
beforeEach(() => {
  loadPage();
  pen = recorder();
  vi.stubGlobal("Path2D", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => pen.context as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
    "data:image/png;base64,AA==",
  );
  for (const id of [...milestoneIds, ...trophyIds])
    if (isCard(id)) forgetCard(id);
});
const choice: Choice = { dragon: "ice", outfit: "street" };
const run = { ...startRun(2), eggs: 0b11, shards: 0b111, tick: 3_900 };
const factsOf = (id: string, seconds?: number): CardFacts => {
  const card = cardFor(
    id,
    run,
    choice,
    seconds,
    id === "final-score" ? [90, 60, 55, 70, 40] : undefined,
  );
  if (card === null) throw new Error(`no card ${id}`);
  return card;
};
const figure = { data: new Uint8ClampedArray(4), height: 1, width: 1 };

describe("the cards", () => {
  it("are one for each milestone and each trophy, with a line of their own and a mark", () => {
    expect(Object.keys(cardLines).sort()).toEqual([...milestoneIds].sort());
    const lines = [...milestoneIds, ...trophyIds].map((id) => {
      if (!isCard(id)) throw new Error(`no card ${id}`);
      expect(markOf(id)[0]).not.toBe("");
      return lineOf(id);
    });
    expect(new Set(lines).size).toBe(lines.length);
    for (const line of lines) expect(line.length).toBeLessThan(90);
    expect(isCard("no-such-thing")).toBe(false);
    expect(markOf("no-such-thing")).toEqual(markOf("first-one-of-none"));
  });

  it("are each drawn, with the game's name, the dragon's own words and where to come and play", () => {
    for (const id of [...milestoneIds, ...trophyIds]) {
      pen = recorder();
      const card = factsOf(id);
      const canvas = drawCard(card, id, figure as ImageData, [3, 58]);
      expect(canvas, id).not.toBeNull();
      expect(cardFront(faceOf(card.id))).toBe(canvas);
      const said = pen.texts.join(" ");
      expect(said, id).toContain(playAt.replace("https://", ""));
      expect(said, id).toContain(cardWords.credit);
      expect(said, id).toContain(cardWords.tally);
      expect(said, id).toContain("POCKET DRAGON");
    }
    // Without its dragon, too, for a device that cannot draw one.
    expect(drawCard(factsOf("swift"), "Swift", null, [1, 2])).not.toBeNull();
  });

  it("have Defu's medallion on the back, and a plain one until its picture is read", () => {
    pen = recorder();
    const plain = cardBack();
    expect(plain).not.toBeNull();
    expect(cardBack()).not.toBe(plain);
    expect(pen.texts).toContain("DUNGEON QUEST");
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      true,
    );
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
      1_000,
    );
    // (One already held up gets the picture as soon as it is there.)
    const held = cardModel(faceOf("swift"));
    expect(held.children.length).toBeGreaterThan(1);
    const back = cardBack();
    expect(cardBack()).toBe(back);
  });

  it("say the final score, its rank, and the five marks it is made of", () => {
    drawCard(factsOf("final-score"), "Final score", null, [1, 2]);
    expect(pen.texts).toEqual(
      expect.arrayContaining(["6,650", "B", "SKY RIDER", "90", "55", "Speed"]),
    );
  });

  it("have a front, a back and an edge, to be held up and turned over", () => {
    const face = faceOf("swift");
    expect(cardModel(face).children).toHaveLength(2);
    drawCard(factsOf("swift"), "Swift", null, [1, 2]);
    expect(cardModel(face).children).toHaveLength(3);
    expect(isFace(face)).toBe(true);
    expect(isFace("card:nothing")).toBe(false);
    expect(isFace("ember")).toBe(false);
    expect(idOf(face)).toBe("swift");
    expect(() => idOf("card:nothing" as never)).toThrow("no card");
  });

  it("break their words over as few lines as will do", () => {
    const wide = (text: string): number => text.length;
    expect(wrapped(wide, "one two three four", 9)).toEqual([
      "one two",
      "three",
      "four",
    ]);
    expect(wrapped(wide, "short", 40)).toEqual(["short"]);
  });

  it("are taken back from what was kept a field at a time", () => {
    const good = factsOf("swift");
    const final = factsOf("final-score");
    expect(cardsKept({ cards: [{ ...good }, { ...final }] })).toEqual([
      good,
      final,
    ]);
    const unmarked = { ...good, id: "final-score" };
    for (const bad of [
      null,
      7,
      unmarked,
      { ...good, id: "nothing" },
      { ...good, id: 4 },
      { ...good, dragon: "wyvern" },
      { ...good, outfit: "armour" },
      ...["score", "honor", "dun", "eggs", "shards", "seconds"].map((name) => ({
        ...good,
        [name]: 0.5,
      })),
    ])
      expect(cardsKept({ cards: [bad] })).toEqual([]);
    for (const bad of [null, "cards", {}, { cards: 1 }])
      expect(cardsKept(bad)).toEqual([]);
    expect(cardFor("nothing", run, choice)).toBeNull();
  });
});

const shelf = () => {
  const to = {
    choice: () => choice,
    deal: vi.fn(),
    figure: vi.fn(() => Promise.resolve(null)),
    hold: vi.fn(),
    keep: vi.fn(),
    open: vi.fn(),
    register: {
      copyOf: vi.fn((front: HTMLCanvasElement) => front),
      seal: vi.fn(),
      taken: vi.fn(),
      won: () => ({ at: 9, device: "phone" as const, run: 7 }),
    },
    titles: () => new Map([["swift", "Swift as light"]]),
  };
  return { cards: createCards(to), to };
};
const settle = async (): Promise<void> => {
  for (let k = 0; k < 6; k += 1) await Promise.resolve();
};

describe("the cards a player has", () => {
  it("are kept as they are won, one of each, and the first and the great ones held up", async () => {
    const { cards, to } = shelf();
    const album = document.querySelector<HTMLElement>("[data-cards]");
    expect(album?.hidden).toBe(true);
    cards.win("first-shard", run);
    cards.win("first-roll", run);
    cards.win("first-roll", run);
    cards.win("flute-whole", run);
    cards.win("quest-two", run);
    cards.win("not a card", run);
    await settle();
    expect(cards.list().map((card) => card.id)).toEqual([
      "first-shard",
      "first-roll",
      "flute-whole",
      "quest-two",
    ]);
    expect(to.deal.mock.calls.map(([face]) => String(face))).toEqual([
      "card:first-shard",
      "card:flute-whole",
    ]);
    expect(to.keep).toHaveBeenCalledTimes(4);
    expect(album?.hidden).toBe(false);
    album?.click();
    expect(to.open).toHaveBeenCalledWith("quest-two");
    const [newest] = byId("pack-cards").querySelectorAll("button");
    expect(newest?.textContent).toBe(trophies["quest-two"].title);
    newest?.click();
    await settle();
    expect(to.hold).toHaveBeenCalledWith("card:quest-two");
    expect(cards.faces()).toContain("card:first-roll");
  });

  it("are changed only for better ones: a faster drive, a better finish, a higher final score", () => {
    const { cards } = shelf();
    const secondsOf = (): number | undefined =>
      cards.list().find((card) => card.id === "kart-time")?.seconds;
    cards.win("kart-time", run, 200);
    cards.win("kart-time", run, 240);
    expect(secondsOf()).toBe(200);
    cards.win("kart-time", run, 180);
    expect(secondsOf()).toBe(180);
    const partsNow = () =>
      cards.list().find((card) => card.id === "final-score")?.parts;
    cards.win("final-score", run, undefined, [50, 50, 50, 50, 50]);
    cards.win("final-score", run, undefined, [40, 50, 50, 50, 50]);
    expect(partsNow()).toEqual([50, 50, 50, 50, 50]);
    cards.win("final-score", run, undefined, [60, 50, 50, 50, 50]);
    expect(partsNow()).toEqual([60, 50, 50, 50, 50]);
    cards.win("quest-one", run);
    cards.win("quest-one", { ...run, eggs: 0b111 });
    expect(cards.list().find((card) => card.id === "quest-one")?.eggs).toBe(3);
  });

  it("are sealed as they are won and drawn, and every copy for itself", async () => {
    const { cards, to } = shelf();
    cards.win("swift", run);
    await settle();
    const [card] = cards.list();
    if (card === undefined) throw new Error("no card was won");
    expect(card.won).toEqual({ at: 9, device: "phone", run: 7 });
    const front = await cards.picture(card);
    expect(to.register.seal).toHaveBeenCalledWith(front, card);
    expect(to.register.seal).toHaveBeenCalledOnce();
    expect(await cards.copy(card)).toBe(front);
    expect(to.register.copyOf).toHaveBeenCalledWith(front, card);
    cards.taken();
    expect(to.register.taken).toHaveBeenCalledOnce();
    // A device that cannot draw one has none to give.
    forgetCard(card.id);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(await cards.copy(card)).toBeNull();
  });

  it("come back from other visits, and are called by the platform's names", () => {
    const { cards } = shelf();
    cards.win("swift", run);
    cards.join([factsOf("swift"), factsOf("hopper")]);
    expect(cards.list().map((card) => card.id)).toEqual(["hopper", "swift"]);
    expect(cards.titleOf("swift")).toBe("Swift as light");
    expect(cards.titleOf("blade-roll")).toBe("Blade roll");
    expect(cards.titleOf("eggs-saved")).toBe("I stopped the rocket!");
  });
});
