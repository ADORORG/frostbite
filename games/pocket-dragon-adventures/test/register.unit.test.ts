// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cardFor, type CardFacts } from "../src/card/facts.ts";
import { sealedAs, sealOf } from "../src/card/seal/sealed.ts";
import { attachCheck } from "../src/page/check.ts";
import {
  createRegister,
  deviceNow,
  type Registered,
  registeredIn,
  unregistered,
} from "../src/page/register.ts";
import { startRun } from "../src/rules/state.ts";
import { registerWords } from "../src/script/register.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";

// The cards' register: who, when, on what, and which copy; and the check of a card on the leaderboard.
let pen = recorder();
beforeEach(() => {
  loadPage();
  pen = recorder();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => pen.context as never,
  );
});
afterEach(() => vi.unstubAllGlobals());
const factsOf = (id: string, more: Partial<CardFacts> = {}): CardFacts => {
  const card = cardFor(id, startRun(2), { dragon: "ice", outfit: "street" });
  if (card === null) throw new Error(`no card ${id}`);
  return { ...card, ...more };
};
const setUp = (from: Registered = unregistered) => {
  let kept = from;
  const register = createRegister(
    () => kept,
    (now) => {
      kept = now;
    },
    () => 41,
  );
  return { kept: () => kept, register };
};
const codeDrawn = (): string =>
  pen.texts.find((text) => /^(?:[0-9A-Z]{7} ?){7}$/u.test(text)) ?? "";

describe("the register", () => {
  it("gives the player a number once, and every copy a number and a seal of its own", () => {
    const { kept, register } = setUp();
    const card = factsOf("swift", { won: register.won() });
    const front = document.createElement("canvas");
    register.seal(front, card);
    const { owner } = kept();
    expect(owner).toBeGreaterThan(0);
    expect(pen.texts.join(" ")).toMatch(
      /^REGISTERED .* UTC · PLAYER [0-9A-Z]{4} · RUN [0-9A-Z]{5} · COMPUTER /u,
    );
    const seen = new Set([codeDrawn()]);
    for (const copy of [1, 2, 3]) {
      pen = recorder();
      expect(register.copyOf(front, card)).not.toBeNull();
      expect(pen.texts[0]).toContain(`COPY ${String(copy)}`);
      const said = sealedAs(codeDrawn());
      expect(said).toMatchObject({ card: "swift", copy, owner, won: card.won });
      seen.add(codeDrawn());
      register.taken();
    }
    expect(seen.size).toBe(4);
    expect(kept()).toEqual({ copies: 3, owner });
  });

  it("seals the great cards and the final score in their own places, and a card from before there was a register", () => {
    const { register } = setUp({ copies: 0, owner: 9 });
    const front = document.createElement("canvas");
    for (const card of [
      factsOf("quest-one"),
      factsOf("final-score", { parts: [90, 60, 55, 70, 40] }),
    ]) {
      pen = recorder();
      register.seal(front, card);
      expect(sealedAs(codeDrawn())).toMatchObject({
        card: card.id,
        owner: 9,
        won: { run: 0 },
      });
    }
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    pen = recorder();
    register.seal(front, factsOf("swift"));
    expect(pen.texts).toEqual([]);
    expect(register.copyOf(front, factsOf("swift"))).toBeNull();
  });

  it("knows a phone from a tablet from a computer, and no more than that", () => {
    expect(deviceNow()).toBe("computer");
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    vi.stubGlobal("screen", { height: 844, width: 390 });
    expect(deviceNow()).toBe("phone");
    vi.stubGlobal("screen", { height: 1_180, width: 820 });
    expect(deviceNow()).toBe("tablet");
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(deviceNow()).toBe("computer");
  });

  it("is taken back as it was kept, and begun again where it was not", () => {
    const known = { copies: 4, owner: 12 };
    expect(registeredIn({ register: known })).toEqual(known);
    for (const wrong of [
      null,
      {},
      { register: 7 },
      { register: { owner: 3 } },
      { register: { copies: -1, owner: 3 } },
      { register: { copies: 1, owner: 2 ** 20 } },
      { register: { copies: 1, owner: "me" } },
    ])
      expect(registeredIn(wrong)).toEqual(unregistered);
  });
});

describe("the check of a card", () => {
  const settle = async (): Promise<void> => {
    for (let k = 0; k < 12; k += 1) await Promise.resolve();
  };
  const give = (): void => {
    const file = byId<HTMLInputElement>("check-file");
    Object.defineProperty(file, "files", {
      configurable: true,
      value: [new File(["x"], "card.png")],
    });
    file.dispatchEvent(new Event("change"));
  };
  const said = (): string => byId("check-said").textContent;

  it("asks for a picture, and for the code where there is no seal to read on it", async () => {
    attachCheck((id) => id);
    const file = byId<HTMLInputElement>("check-file");
    const click = vi.spyOn(file, "click").mockImplementation(() => undefined);
    byId("check-ask").click();
    expect(click).toHaveBeenCalledOnce();
    file.dispatchEvent(new Event("change"));
    expect(byId("check-said").hidden).toBe(true);
    give();
    expect(said()).toBe(registerWords.looking);
    await settle();
    // (Nothing here can open a picture.)
    expect(said()).toBe(registerWords.broken);
    expect(byId("check-said").dataset.real).toBe("false");
    expect(byId("check-code").hidden).toBe(false);
  });

  it("looks at every picture it is given at a card's own size", async () => {
    attachCheck((id) => id);
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", () => Promise.resolve({ close }));
    const data = new Uint8ClampedArray(1_000 * 1_400 * 4);
    const getImageData = vi.fn(() => ({ data, height: 1_400, width: 1_000 }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
      getImageData,
    } as never);
    give();
    await settle();
    expect(getImageData).toHaveBeenCalledWith(0, 0, 1_000, 1_400);
    expect(close).toHaveBeenCalledOnce();
    expect(said()).toBe(registerWords.broken);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    give();
    await settle();
    expect(said()).toBe(registerWords.broken);
  });

  it("says what a typed code says, whatever the card says, and that a wrong one is none of ours", () => {
    attachCheck((id) => (id === "swift" ? "Swift as light" : id));
    const code = byId<HTMLInputElement>("check-code");
    const type = (words: string): void => {
      code.value = words;
      code.dispatchEvent(new Event("change"));
    };
    type("  ");
    expect(byId("check-said").hidden).toBe(true);
    const won = { at: 516_040, device: "phone", run: 41 } as const;
    const card = factsOf("swift", { score: 48_210, seconds: 271 });
    const seal = sealOf(card, won, 12, 3, 8).code;
    type(seal);
    expect(said()).toContain(
      "Real card: Swift as light, won by Ice on 25 Dec 2026 08:40 UTC, on a phone. Score 48,210, time 4:31",
    );
    expect(said()).toContain("copy 3");
    expect(byId("check-said").dataset.real).toBe("true");
    expect(code.hidden).toBe(true);
    type(`${seal.startsWith("0") ? "1" : "0"}${seal.slice(1)}`);
    expect(said()).toBe(registerWords.none);
    const final = factsOf("final-score", { parts: [90, 60, 55, 70, 40] });
    type(sealOf(final, won, 12, 3, 8).code);
    expect(said()).toContain("Final score 6,650, score");
  });
});
