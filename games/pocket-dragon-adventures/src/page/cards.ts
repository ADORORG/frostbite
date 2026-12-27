import { type CardFacts, cardFor } from "../card/facts.ts";
import { backArt } from "../card/back.ts";
import { clock } from "../card/front.ts";
import { type CardFace, drawCard, cardFront, faceOf } from "../card/faces.ts";
import { type Parts, pointsOf } from "./grade.ts";
import type { PlayState } from "../rules/types.ts";
import { everyCard } from "../card/seal/sealed.ts";
import type { Register } from "./register.ts";
import {
  type CardId,
  cardTitles,
  cardWords,
  isTrophy,
  isUltimate,
  trophies,
} from "../script/cards.ts";
import type { Choice } from "../view/hero.ts";
import { element } from "./elements.ts";

// The cards the player has won, one for each milestone and each trophy (`card/trophies.ts`): every one of them struck as it is won, in every
// run it is won in, and held up then and there to be looked at, shared or saved (`examine.ts`); and one of each kept in the backpack, from
// one visit to the next. Any of them can be looked at again, and shown to a friend.
export interface Cards {
  // A milestone earned in a run that stands so: its card, held up as soon as there is a quiet moment for it, but not for `after`
  // milliseconds (while its medal has the picture to itself).
  win(id: string, state: PlayState, won?: CardWon): void;
  // The cards of the player the game now has, in place of those held.
  adopt(kept: readonly CardFacts[]): void;
  list(): readonly CardFacts[];
  faces(): readonly CardFace[];
  titleOf(id: string): string;
  // The picture of one, drawn if it has not been.
  picture(card: CardFacts): Promise<HTMLCanvasElement | null>;
  // As it was last won, which is not always as it is kept (a slower drive is held up too, but does not take the best one's place); and
  // as it was last drawn, which is the one that is held up.
  latest(id: CardId): CardFacts | undefined;
  shown(id: CardId): CardFacts | undefined;
  // A copy of one to save or to send, with a seal of its own (`register.ts`); and that it has been.
  copy(card: CardFacts): Promise<HTMLCanvasElement | null>;
  taken(): void;
}

export interface CardWon {
  // Its own time, when it is not the run's; and the marks a final score is made of.
  readonly seconds?: number | undefined;
  readonly parts?: Parts;
  readonly after?: number;
}

// Those of which the best is kept; of the rest it is the last one won.
const measured = ({ id, parts }: CardFacts): boolean =>
  id === "kart-time" || parts !== undefined || isUltimate(id);
// Whether a card won again is worth more than the one there is.
const better = (now: CardFacts, had: CardFacts): boolean =>
  now.id === "kart-time"
    ? now.seconds < had.seconds
    : now.parts !== undefined && had.parts !== undefined
      ? pointsOf(now.parts) > pointsOf(had.parts)
      : isUltimate(now.id) && now.score > had.score;

export function createCards(to: {
  readonly choice: () => Choice;
  readonly figure: (choice: Choice) => Promise<ImageData | null>;
  // Holds one up now; and holds one up as soon as there is a quiet moment for it, `after` milliseconds from now at the soonest.
  readonly hold: (face: CardFace) => void;
  readonly deal: (face: CardFace, after: number) => void;
  readonly keep: (cards: readonly CardFacts[]) => void;
  readonly open: (id: CardId) => void;
  readonly register: Register;
  // The seed of the run that is on.
  readonly seed: () => number;
  readonly titles: () => ReadonlyMap<string, string>;
}): Cards {
  let cards: readonly CardFacts[] = [];
  // Each as it was last won, and in which run; and as it was last drawn.
  const given = new Map<CardId, { card: CardFacts; seed: number }>();
  const drawnAs = new Map<CardId, CardFacts>();
  const shelf = element("pack-cards", "ul");
  const count = element("pack-card-count", "strong");
  const head = element("pack-cards-head", "p");
  const album = [
    ...document.querySelectorAll<HTMLButtonElement>("[data-cards]"),
  ];
  const titleOf = (id: string): string =>
    (isTrophy(id)
      ? trophies[id].title
      : (cardTitles.get(id) ?? to.titles().get(id))) ??
    id.replaceAll("-", " ").replace(/^./u, (letter) => letter.toUpperCase());
  const show = (): void => {
    const many = `${String(cards.length)}/${String(everyCard.length)}`;
    count.textContent = many;
    head.textContent = `${cardWords.album} (${many})`;
    for (const button of album) {
      button.textContent = `${cardWords.album} (${String(cards.length)})`;
      button.hidden = cards.length === 0;
    }
    shelf.replaceChildren(
      ...[...cards].reverse().map((card) => {
        const item = document.createElement("li");
        const held = document.createElement("button");
        held.type = "button";
        held.className = "pack-look";
        held.textContent = titleOf(card.id);
        held.addEventListener("click", () => {
          void picture(card).then(() => to.hold(faceOf(card.id)));
        });
        item.append(held);
        return item;
      }),
    );
  };
  const picture = async (
    card: CardFacts,
  ): Promise<HTMLCanvasElement | null> => {
    const known = cardFront(faceOf(card.id));
    if (known !== null && drawnAs.get(card.id) === card) return known;
    const figure = await to.figure({
      dragon: card.dragon,
      outfit: card.outfit,
    });
    const title =
      card.id === "kart-time"
        ? `${titleOf(card.id)} ${clock(card.seconds)}`
        : titleOf(card.id);
    const drawn = drawCard(card, title, figure, [
      everyCard.indexOf(card.id) + 1,
      everyCard.length,
    ]);
    if (drawn !== null) to.register.seal(drawn, card);
    drawnAs.set(card.id, card);
    return drawn;
  };
  for (const button of album)
    button.addEventListener("click", () => {
      const last = cards.at(-1);
      if (last !== undefined) to.open(last.id);
    });
  // (Read now, so it is there when the first card is turned over.)
  backArt();
  show();
  return {
    async copy(card) {
      const front = await picture(card);
      return front === null ? null : to.register.copyOf(front, card);
    },
    adopt(kept) {
      // (A picture already drawn, or a card still to be held up, may be another player's.)
      drawnAs.clear();
      given.clear();
      cards = kept;
      show();
    },
    faces: () => cards.map((card) => faceOf(card.id)),
    latest: (id) => given.get(id)?.card,
    list: () => cards,
    picture,
    shown: (id) => drawnAs.get(id),
    taken: () => to.register.taken(),
    titleOf,
    win(id, state, { after = 0, parts, seconds } = {}) {
      const facts = cardFor(id, state, to.choice(), seconds, parts);
      if (facts === null) return;
      const card = { ...facts, won: to.register.won() };
      // Once in a run, unless it is a better one.
      const last = given.get(card.id);
      if (last?.seed === to.seed() && !better(card, last.card)) return;
      given.set(card.id, { card, seed: to.seed() });
      const had = cards.find((one) => one.id === card.id);
      if (had === undefined || !measured(card) || better(card, had)) {
        cards = [...cards.filter((one) => one !== had), card];
        show();
        to.keep(cards);
      }
      to.deal(faceOf(card.id), after);
    },
  };
}
