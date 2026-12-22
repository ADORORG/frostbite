import type { Moment } from "../rules/moments.ts";
import type { Relic } from "../rules/relics.ts";

// The thirteen relics as the page names them, what each does (shown when it is picked up, and in the backpack), and the words the
// Depths' moments are captioned with. Names and lines are drafts for the owner.
export const relicWords: Readonly<
  Record<Relic, { readonly name: string; readonly does: string }>
> = {
  mouthpiece: {
    does: "Piece one of the Dragon Flute",
    name: "Flute Mouthpiece",
  },
  body: { does: "Piece two of the Dragon Flute", name: "Flute Body" },
  stops: { does: "Piece three of the Dragon Flute", name: "Flute Stops" },
  bell: { does: "Piece four of the Dragon Flute", name: "Flute Bell" },
  lens: { does: "Your map shows every relic", name: "Glyph Lens" },
  chart: { does: "Your map shows the cracked walls", name: "Star Chart" },
  shell: {
    does: "Your map shows potions and scrolls",
    name: "Echo Shell",
  },
  feather: {
    does: "One more hop in the air, and longer flight",
    name: "Feather Charm",
  },
  ember: {
    does: "Near a Crossing brazier, all four blaze",
    name: "Ember Key",
  },
  root: { does: "Near a vine curtain, every vine burns", name: "Root Key" },
  tide: {
    does: "Near the portcullis, the crypt's flames rise",
    name: "Tide Key",
  },
  scale: { does: "Every hurt is halved", name: "Scale Charm" },
  heart: { does: "Heals you slowly while unhurt", name: "Heart Charm" },
};

export const relicPack = {
  flute: "Dragon Flute",
  head: "Relics",
  missing: "?",
  ready: "Z or tap: call a dragon",
  resting: "resting",
  secret: "play it for a super secret",
} as const;

// The caption under each moment; those where something is read or said out loud have none.
export const momentWords: Readonly<Partial<Record<Moment, string>>> = {
  call: "A dragon answers the flute",
  fires: "The Crossing burns: the shrine awakens",
  flute: "The Dragon Flute is whole",
  gate: "The crypt's flames rise: the portcullis lifts",
  ring: "A ring of the Relic Core grinds home",
  seal: "The Relic Core wakes: the shrine burns open",
};
