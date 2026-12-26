import { type CardFacts, cardFor } from "../card/facts.ts";
import { backArt } from "../card/back.ts";
import { clock } from "../card/front.ts";
import {
  type CardFace,
  drawCard,
  cardFront,
  faceOf,
  forgetCard,
} from "../card/faces.ts";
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
  trophyIds,
} from "../script/cards.ts";
import type { Choice } from "../view/hero.ts";
import { element } from "./elements.ts";

// The cards the player has won, one for each milestone and each trophy (`card/trophies.ts`): struck as its medal lands, held up like anything else that is found (the big
// ones, and the very first), and kept in the backpack, from one visit to the next. Any of them can be looked at again, and shown to a friend.
export interface Cards {
  // A milestone earned in a run that stands so: its card, if it is a new one.
  win(id: string, state: PlayState, seconds?: number, parts?: Parts): void;
  // What was kept from other visits.
  join(kept: readonly CardFacts[]): void;
  list(): readonly CardFacts[];
  faces(): readonly CardFace[];
  titleOf(id: string): string;
  // The picture of one, drawn if it has not been.
  picture(card: CardFacts): Promise<HTMLCanvasElement | null>;
  // A copy of one to save or to send, with a seal of its own (`register.ts`); and that it has been.
  copy(card: CardFacts): Promise<HTMLCanvasElement | null>;
  taken(): void;
}

// The ones that are stopped for; the rest go quietly into the backpack.
const grand: ReadonlySet<CardId> = new Set([
  // (The second quest's great card hangs in the credits.)
  ...trophyIds.filter((id) => id !== "quest-two"),
  "all-shards",
  "crypt-lit",
  "cyan-egg",
  "defus-lair",
  "eggs-saved",
  "light-the-way",
  "rune-scholar",
  "shrine-open",
  "sky-garden",
  "violet-egg",
]);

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
  // Holds one up now; and holds one up as soon as there is a quiet moment for it.
  readonly hold: (face: CardFace) => void;
  readonly deal: (face: CardFace) => void;
  readonly keep: (cards: readonly CardFacts[]) => void;
  readonly open: (id: CardId) => void;
  readonly register: Register;
  readonly titles: () => ReadonlyMap<string, string>;
}): Cards {
  let cards: readonly CardFacts[] = [];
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
    if (known !== null) return known;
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
    join(kept) {
      const here = new Set(cards.map((card) => card.id));
      cards = [...kept.filter((card) => !here.has(card.id)), ...cards];
      show();
    },
    faces: () => cards.map((card) => faceOf(card.id)),
    list: () => cards,
    picture,
    taken: () => to.register.taken(),
    titleOf,
    win(id, state, seconds, parts) {
      const had = cards.find((card) => card.id === id);
      const facts = cardFor(id, state, to.choice(), seconds, parts);
      if (facts === null) return;
      const card = { ...facts, won: to.register.won() };
      // One of each: but a better drive takes the place of the last, and so does a better finish.
      if (had !== undefined && !better(card, had)) return;
      if (had !== undefined) forgetCard(card.id);
      const first = cards.length === 0;
      cards = [...cards.filter((one) => one !== had), card];
      show();
      to.keep(cards);
      if (first || grand.has(card.id))
        void picture(card).then((drawn) => {
          if (drawn !== null) to.deal(faceOf(card.id));
        });
    },
  };
}
