import { type Parts, partsKept } from "../page/grade.ts";
import { countsOf, honorOf, purseOf } from "../page/tally.ts";
import { ticksPerSecond } from "../rules/constants.ts";
import { scoreOf } from "../rules/score.ts";
import { countOf } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { type CardId, isCard } from "../script/cards.ts";
import { type OutfitId, outfitIds } from "../view/beast/wardrobe.ts";
import { type DragonId, dragons } from "../view/dragons/catalog.ts";
import type { Choice } from "../view/hero.ts";
import { type Won, wonKept } from "./seal/won.ts";

// A card the player has won: for what, which dragon did it and in what, and how the run stood just then. It is all the platform is asked to
// remember of it: the picture is drawn again from this.
export interface CardFacts {
  readonly id: CardId;
  readonly dragon: DragonId;
  readonly outfit: OutfitId;
  readonly score: number;
  readonly honor: number;
  readonly dun: number;
  readonly eggs: number;
  readonly shards: number;
  readonly seconds: number;
  // The marks the final score is made of, on the card for it.
  readonly parts?: Parts;
  // When it was won, on what, and in which run, for its seal (`seal/sealed.ts`).
  readonly won?: Won;
}

export function cardFor(
  id: string,
  state: PlayState,
  { dragon, outfit }: Choice,
  // Its own time, when it is not the run's.
  seconds = Math.trunc(state.tick / ticksPerSecond),
  parts?: Parts,
): CardFacts | null {
  if (!isCard(id)) return null;
  const counts = countsOf(state);
  return {
    dragon,
    dun: purseOf(counts),
    eggs: countOf(state.eggs),
    honor: honorOf(counts),
    id,
    outfit,
    ...(parts === undefined ? {} : { parts }),
    score: scoreOf(state),
    seconds,
    shards: countOf(state.shards),
  };
}

const wholes = ["score", "honor", "dun", "eggs", "shards", "seconds"] as const;

// What was kept of the cards, taken back a field at a time: anything that is not a card is left out.
export function cardsKept(saved: unknown): readonly CardFacts[] {
  if (typeof saved !== "object" || saved === null || !("cards" in saved))
    return [];
  if (!Array.isArray(saved.cards)) return [];
  const listed: readonly unknown[] = saved.cards;
  const cards = new Map<string, CardFacts>();
  for (const one of listed) {
    if (typeof one !== "object" || one === null) continue;
    const fields = new Map<string, unknown>(Object.entries(one));
    const id = fields.get("id");
    const dragon = dragons.find((each) => each.id === fields.get("dragon"));
    const outfit = outfitIds.find((name) => name === fields.get("outfit"));
    const numbers = wholes.map((name) => {
      const value = fields.get(name);
      return typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value >= 0
        ? value
        : null;
    });
    const [score, honor, dun, eggs, shards, seconds] = numbers;
    const parts = partsKept(fields.get("parts"));
    const won = wonKept(fields.get("won"));
    // (There is no final score without its marks.)
    if (id === "final-score" && parts === null) continue;
    if (
      typeof id !== "string" ||
      !isCard(id) ||
      dragon === undefined ||
      outfit === undefined ||
      typeof score !== "number" ||
      typeof honor !== "number" ||
      typeof dun !== "number" ||
      typeof eggs !== "number" ||
      typeof shards !== "number" ||
      typeof seconds !== "number"
    )
      continue;
    cards.set(id, {
      dragon: dragon.id,
      dun,
      eggs,
      honor,
      id,
      outfit,
      ...(parts === null ? {} : { parts }),
      score,
      seconds,
      shards,
      ...(won === null ? {} : { won }),
    });
  }
  return [...cards.values()];
}
