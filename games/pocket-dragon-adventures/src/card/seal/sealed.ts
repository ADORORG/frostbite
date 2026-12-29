import { milestoneIds } from "../../rules/milestones.ts";
import { type CardId, isCard, trophyIds } from "../../script/cards.ts";
import { type OutfitId, outfitIds } from "../../view/beast/wardrobe.ts";
import { type DragonId, dragons } from "../../view/dragons/catalog.ts";
import { pointsOf } from "../../page/grade.ts";
import type { CardFacts } from "../facts.ts";
import { type Bits, bitsIn, createSealer, type Seal } from "./code.ts";
import { devices, type Won } from "./won.ts";

// What a card's seal says: which card, whose dragon, how the run stood, when it was won, on what kind of device, in which run, and which copy
// it is. So a picture whose numbers were painted over still says what was true.
//
// What it is for: spotting a card that was changed or made up, and telling two copies apart. It is not a lock: the page draws the seal, so
// whoever reads the page can learn to draw one, and nothing of worth may ever hang on it. (`run` is worked out from the run's seed, which is
// in the record the platform replays, so there a card can be checked against the run itself.)
//
// And it is about nobody: no name, no place, no make of phone. The device is one of three words, and the player a number drawn at random on
// the first visit and kept with their own progress.
export interface Sealed {
  readonly card: CardId;
  readonly dragon: DragonId;
  readonly outfit: OutfitId;
  readonly won: Won;
  // Whose it is (a number and no more), and how many copies they had saved before this one, and one.
  readonly owner: number;
  readonly copy: number;
  readonly score: number;
  readonly seconds: number;
  readonly dun: number;
  readonly honor: number;
  readonly eggs: number;
  readonly shards: number;
  // The final score, on the card for it; or none.
  readonly points: number;
}

// Every card there is, in the order they are numbered.
export const everyCard: readonly string[] = [...milestoneIds, ...trophyIds];

// (A seal is read by the order of these: a new one goes at the end, with a new `edition`.)
const edition = 1;
const sealer = createSealer(
  [
    ["edition", 4],
    ["card", 7],
    ["dragon", 6],
    ["outfit", 5],
    ["device", 2],
    ["owner", 20],
    ["run", 25],
    ["at", 23],
    ["score", 21],
    ["seconds", 14],
    ["dun", 17],
    ["honor", 14],
    ["shards", 5],
    ["eggs", 2],
    ["points", 14],
    ["copy", 10],
  ],
  // (Not a secret, and not to be taken for one: it only makes this game's seals its own.)
  "pocket-dragon-adventures card seal 1",
);
export const sealLong = sealer.long;

export const sealOf = (
  card: CardFacts,
  won: Won,
  owner: number,
  copy: number,
  nonce: number,
): Seal =>
  sealer.seal(
    {
      at: won.at,
      card: everyCard.indexOf(card.id),
      copy,
      device: devices.indexOf(won.device),
      dragon: dragons.findIndex(({ id }) => id === card.dragon),
      dun: card.dun,
      edition,
      eggs: card.eggs,
      honor: card.honor,
      outfit: outfitIds.indexOf(card.outfit),
      owner,
      points: card.parts === undefined ? 0 : pointsOf(card.parts),
      run: won.run,
      score: card.score,
      seconds: card.seconds,
      shards: card.shards,
    },
    nonce,
  );

export function sealedIn(bits: Bits | null): Sealed | null {
  const said = sealer.open(bits);
  if (said?.("edition") !== edition) return null;
  const card = everyCard[said("card")];
  const dragon = dragons[said("dragon")];
  const outfit = outfitIds[said("outfit")];
  const device = devices[said("device")];
  if (
    card === undefined ||
    !isCard(card) ||
    dragon === undefined ||
    outfit === undefined ||
    device === undefined
  )
    return null;
  return {
    card,
    copy: said("copy"),
    dragon: dragon.id,
    dun: said("dun"),
    eggs: said("eggs"),
    honor: said("honor"),
    outfit,
    owner: said("owner"),
    points: said("points"),
    score: said("score"),
    seconds: said("seconds"),
    shards: said("shards"),
    won: { at: said("at"), device, run: said("run") },
  };
}
export const sealedAs = (code: string): Sealed | null => sealedIn(bitsIn(code));
