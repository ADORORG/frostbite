import { timeSaid, type Won } from "../card/seal/won.ts";

// The words of the cards' register: the fine print under a card's picture, and what the check of a card says. Drafts for the owner.
export const registerWords = {
  ask: "Check a card",
  broken:
    "I can't read a seal on that. Use the whole saved picture, not cropped, or type the code from under its picture here:",
  code: "The code under the card's picture",
  looking: "Looking at its seal…",
  none: "No card has that code. One wrong letter is enough, so look again. If it is right, the card was changed or made up.",
  truth: "If the card says anything else, it was changed.",
} as const;

// Under the picture. `copy` is 0 on the card as it is held up in the game.
export const finePrint = (
  { at, device }: Won,
  owner: string,
  run: string,
  copy: number,
): string =>
  [
    `Registered ${timeSaid(at)} UTC`,
    `player ${owner}`,
    `run ${run}`,
    device,
    ...(copy > 0 ? [`copy ${String(copy)}`] : []),
  ]
    .join(" · ")
    .toUpperCase();
