import type { CardFacts } from "../card/facts.ts";
import { markOf } from "../card/marks.ts";
import { metals } from "../card/metals.ts";
import { lettersOf, nonceBits } from "../card/seal/code.ts";
import { paintPlate, type Place, sealPlaces } from "../card/seal/plate.ts";
import { sealOf } from "../card/seal/sealed.ts";
import { type Device, minuteOf, runMark, type Won } from "../card/seal/won.ts";
import { isUltimate } from "../script/cards.ts";
import { finePrint } from "../script/register.ts";

// The register of cards: every card is sealed as it is won (when, on what, in which run, and how the run stood: `card/seal/`), and every copy
// that is saved or sent gets a seal of its own, so no two pictures are ever the same.
export interface Register {
  won(): Won;
  // Puts a seal in its place on a card that has been drawn, over any that was there.
  seal(sheet: HTMLCanvasElement, card: CardFacts, copy?: number): void;
  // Another copy of a card, sealed for itself; and that it has been saved or sent, so that the next is the next.
  copyOf(front: HTMLCanvasElement, card: CardFacts): HTMLCanvasElement | null;
  taken(): void;
}
// What the platform is asked to remember of it: the player's number, and how many copies they have had.
export interface Registered {
  readonly owner: number;
  readonly copies: number;
}
export const unregistered: Registered = { copies: 0, owner: 0 };
export function registeredIn(saved: unknown): Registered {
  if (typeof saved !== "object" || saved === null || !("register" in saved))
    return unregistered;
  const { register } = saved;
  if (typeof register !== "object" || register === null) return unregistered;
  if (!("owner" in register) || !("copies" in register)) return unregistered;
  const { copies, owner } = register;
  return typeof owner === "number" &&
    typeof copies === "number" &&
    Number.isInteger(owner) &&
    Number.isSafeInteger(copies) &&
    owner > 0 &&
    owner < 2 ** ownerBits &&
    copies >= 0
    ? { copies, owner }
    : unregistered;
}

// Twenty bits, which are four letters.
const ownerBits = 20;
const chance = (bits: number): number =>
  (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) >>> (32 - bits);

// Only one of three words: what it is played on, never whose or what make.
const tabletFrom = 600;
export const deviceNow = (): Device =>
  typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches
    ? Math.min(screen.width, screen.height) < tabletFrom
      ? "phone"
      : "tablet"
    : "computer";

const placeOf = (card: CardFacts): Place =>
  sealPlaces[
    isUltimate(card.id)
      ? "ultimate"
      : card.parts === undefined
        ? "front"
        : "final"
  ];

export function createRegister(
  kept: () => Registered,
  keep: (now: Registered) => void,
  // The seed of the run that is on.
  seed: () => number,
): Register {
  const ownerNow = (): number => {
    if (kept().owner === 0)
      keep({ ...kept(), owner: Math.max(1, chance(ownerBits)) });
    return kept().owner;
  };
  const won = (): Won => ({
    at: minuteOf(Date.now()),
    device: deviceNow(),
    run: runMark(seed()),
  });
  const seal = (sheet: HTMLCanvasElement, card: CardFacts, copy = 0): void => {
    const pen = sheet.getContext("2d");
    if (pen === null) return;
    // (A card from before there was a register is registered as it is first drawn.)
    const stood = card.won ?? { ...won(), run: 0 };
    const owner = ownerNow();
    const [, , metal] = markOf(card.id);
    paintPlate(
      pen,
      sealOf(card, stood, owner, copy, chance(nonceBits)),
      finePrint(stood, lettersOf(owner, 4), lettersOf(stood.run, 5), copy),
      placeOf(card),
      metals[metal].glow,
    );
  };
  return {
    copyOf(front, card) {
      const sheet = document.createElement("canvas");
      sheet.width = front.width;
      sheet.height = front.height;
      const pen = sheet.getContext("2d");
      if (pen === null) return null;
      pen.drawImage(front, 0, 0);
      seal(sheet, card, kept().copies + 1);
      return sheet;
    },
    seal,
    taken: () => keep({ ...kept(), copies: kept().copies + 1 }),
    won,
  };
}
