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
// How many times a part of the farewell is drawn before it is photographed, when the player has gone past it: everybody is in their place.
export const posed = 8;
// The lit tree's: the big hug at the tree, facing the screen, the ancestors behind; the show; and the family lifting off, three seconds in.
export const hugMs = farewell.portrait * 1_000;
export const showMs = (farewell.show[0] + 20) * 1_000;
export const flightMs = (farewell.liftOff + 3) * 1_000;

// A picture to take: when, and, for the lit tree's, how many seconds into the farewell it is of.
interface Due {
  readonly at: number;
  readonly facts: CardFacts;
  readonly part: number | null;
}

export interface CardMaker {
  // The cards of this run so far.
  readonly cards: () => readonly Card[];
  // Hears the news of a run: a turning point is a picture to take.
  readonly hear: (news: News, state: PlayState, now: number) => void;
  // The player has gone on: every picture still to be taken is taken now.
  readonly hurry: () => void;
  // Whether there is one.
  readonly owes: () => boolean;
  // The part of the farewell to show for the next one, if it has been gone past (in seconds), or null.
  readonly part: () => number | null;
  // Called just after the screen is drawn: takes a picture that is due from it. `alone` films one of the family by themself.
  readonly snap: (
    screen: HTMLCanvasElement | null,
    now: number,
    alone?: (hero: HeroId) => HTMLCanvasElement | null,
  ) => Card | null;
  readonly clear: () => void;
}

const sheet = (
  width: number,
  height: number,
  paint: (pen: Pen) => void,
  kept = false,
): HTMLCanvasElement | null => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d", { willReadFrequently: kept });
  if (pen === null) return null;
  paint(pen);
  return canvas;
};
// The middle of the screen, as much of it as is the shape of a photograph (16 to 9), so nobody comes out thin from a wide window or a phone.
export const middleOf = ({
  height,
  width,
}: Readonly<Record<"height" | "width", number>>): readonly [
  number,
  number,
  number,
  number,
] => {
  const wide = Math.min(width, (height * 16) / 9);
  const high = Math.min(height, (width * 9) / 16);
  return [(width - wide) / 2, (height - high) / 2, wide, high];
};
// What the graphics card holds is gone if it is reset, or a phone runs short of memory, and the picture is blank from then on. So a picture
// to keep is copied out of it.
const keep = (made: HTMLCanvasElement | null): HTMLCanvasElement | null => {
  if (made === null) return null;
  const { height, width } = made;
  const kept = sheet(width, height, (pen) => pen.drawImage(made, 0, 0), true);
  made.width = made.height = 0;
  return kept;
};

export function createCardMaker(): CardMaker {
  let cards: Card[] = [];
  let due: Due[] = [];
  // Whether they are all to be taken now; and how many times the part the next is of has been drawn.
  let hurried = false;
  let drawn = 0;
  // The back is the same for all, so it is painted once.
  let back: HTMLCanvasElement | null = null;
  return {
    cards: () => cards,
    clear() {
      cards = [];
      due = [];
      hurried = false;
    },
    hear(news, state, now) {
      const words = cardFor(news, state);
      // The same thing done again in one run has its card already.
      const had = [...cards, ...due].some(
        ({ facts }) => facts.words.id === words?.id,
      );
      if (words === null || had) return;
      const later = (after: number, said: CardWords, part = false): void => {
        due.push({
          at: now + after,
          facts: factsOf(state, said),
          part: part ? after / 1_000 : null,
        });
      };
      hurried = false;
      if (news.kind !== "lit") {
        later(settleMs, words);
        return;
      }
      later(hugMs, words, true);
      later(showMs, showCard, true);
      later(flightMs, flyingCard, true);
    },
    hurry() {
      hurried = due.length > 0;
      drawn = 0;
    },
    owes: () => due.length > 0,
    part: () => (hurried ? (due[0]?.part ?? null) : null),
    snap(screen, now, alone) {
      const next = due[0];
      if (next === undefined) return null;
      if (hurried) {
        drawn += 1;
        if (next.part !== null && drawn < posed) return null;
        drawn = 0;
      } else if (now < next.at) return null;
      due = due.slice(1);
      const { facts } = next;
      const shoot = (pen: Pen): void => {
        pen.fillStyle = "#1d1347";
        pen.fillRect(0, 0, 960, 540);
        if (screen !== null)
          pen.drawImage(screen, ...middleOf(screen), 0, 0, 960, 540);
      };
      const photo = sheet(960, 540, shoot, true);
      if (photo === null) return null;
      const figure = facts.hero === null ? null : (alone?.(facts.hero) ?? null);
      const place = [setOf.indexOf(facts.words.id) + 1, setOf.length] as const;
      const front = keep(
        sheet(cardWide, cardHigh, (pen) =>
          paintFront(pen, facts, photo, figure, place),
        ),
      );
      back ??= keep(sheet(cardWide, cardHigh, paintBack));
      if (front === null || back === null) return null;
      const card = { faces: { back, front }, facts, photo };
      cards = [...cards, card];
      return card;
    },
  };
}
