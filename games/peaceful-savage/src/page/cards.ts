import { paintBack } from "../card/back.ts";
import { type CardFacts, factsOf, setOf } from "../card/facts.ts";
import { paintFront } from "../card/front.ts";
import { cardHigh, cardWide, type Pen } from "../card/metals.ts";
import type { HeroId } from "../rules/constants.ts";
import type { News, PlayState } from "../rules/types.ts";
import {
  type CardWords,
  cardFor,
  flyingCard,
  showCard,
} from "../script/cards.ts";
import { farewell } from "../view/farewell.ts";

// Share cards: at each turning point of the story the page takes two pictures (a second or so after it, once the camera has found it):
// the moment as it was on the screen, and whoever the card is of, alone, as they were dressed. The card is painted from them (`card/`)
// when it is first looked at. The lit tree has three: the big hug at the tree, the show, and the lift-off.
export interface Card {
  readonly facts: CardFacts;
  readonly photo: HTMLCanvasElement;
  readonly faces: Faces;
}

export interface Faces {
  readonly back: HTMLCanvasElement;
  readonly front: HTMLCanvasElement;
}

// How long after the news the picture is taken.
export const settleMs = 1_200;
// The lit tree's: the big hug at the tree, facing the screen, the ancestors behind; the show; and the family lifting off, three seconds in.
export const hugMs = farewell.portrait * 1_000;
export const showMs = (farewell.show[0] + 20) * 1_000;
export const flightMs = (farewell.liftOff + 3) * 1_000;

export interface CardMaker {
  // The cards of this run so far.
  readonly cards: () => readonly Card[];
  // Hears the news of a run: a turning point is a picture to take.
  readonly hear: (news: News, state: PlayState, now: number) => void;
  // Called just after the screen is drawn: takes a picture that is due from it. `alone` films one of the family by themself.
  readonly snap: (
    screen: CanvasImageSource | null,
    now: number,
    alone?: (hero: HeroId) => HTMLCanvasElement | null,
  ) => Card | null;
  readonly clear: () => void;
}

const sheet = (
  width: number,
  height: number,
  paint: (pen: Pen) => void,
): HTMLCanvasElement | null => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  if (pen === null) return null;
  paint(pen);
  return canvas;
};

export function createCardMaker(): CardMaker {
  let cards: Card[] = [];
  let due: { at: number; facts: CardFacts }[] = [];
  // The back is the same for all, so it is painted once.
  let back: HTMLCanvasElement | null = null;
  return {
    cards: () => cards,
    clear() {
      cards = [];
      due = [];
    },
    hear(news, state, now) {
      const words = cardFor(news, state);
      if (words === null) return;
      const later = (after: number, said: CardWords): void => {
        due.push({ at: now + after, facts: factsOf(state, said) });
      };
      if (news.kind !== "lit") {
        later(settleMs, words);
        return;
      }
      later(hugMs, words);
      later(showMs, showCard);
      later(flightMs, flyingCard);
    },
    snap(screen, now, alone) {
      const next = due[0];
      if (next === undefined || now < next.at) return null;
      due = due.slice(1);
      const { facts } = next;
      const photo = sheet(960, 540, (pen) => {
        pen.fillStyle = "#1d1347";
        pen.fillRect(0, 0, 960, 540);
        if (screen !== null) pen.drawImage(screen, 0, 0, 960, 540);
      });
      if (photo === null) return null;
      const figure = facts.hero === null ? null : (alone?.(facts.hero) ?? null);
      const front = sheet(cardWide, cardHigh, (pen) => {
        paintFront(pen, facts, photo, figure, [
          setOf.indexOf(facts.words.id) + 1,
          setOf.length,
        ]);
      });
      back ??= sheet(cardWide, cardHigh, paintBack);
      if (front === null || back === null) return null;
      const card = { faces: { back, front }, facts, photo };
      cards = [...cards, card];
      return card;
    },
  };
}
