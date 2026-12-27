import type { CardFace } from "../card/faces.ts";

// The cards won and not yet held up, in the order they were won: each comes up in its turn, once its time has come (its medal has flown), it
// has been drawn, and the dragon has its feet on the ground (or has kept it waiting long enough). None is ever dropped, unless the player says so.
export interface Dealing {
  deal(card: CardFace, from: number): void;
  // Has the next one drawn, so that it is there as soon as this one is put down.
  prepare(): void;
  // The one to hold up now, if there is one.
  next(now: number, aloft: boolean): CardFace | null;
  waiting(): number;
  clear(): void;
}

// The longest a hop keeps a card waiting.
export const patience = 2_500;

export function createDealing(
  // Draws a card; false where it cannot be drawn.
  draw: (card: CardFace) => Promise<boolean>,
): Dealing {
  let queue: readonly { readonly card: CardFace; readonly from: number }[] = [];
  let asked: CardFace | null = null;
  let drawn: CardFace | null = null;
  const prepare = (): void => {
    const [first] = queue;
    if (first === undefined || asked === first.card) return;
    asked = first.card;
    void draw(first.card).then((made) => {
      if (asked !== first.card) return;
      if (made) drawn = first.card;
      else {
        queue = queue.slice(1);
        asked = null;
      }
    });
  };
  return {
    clear() {
      queue = [];
      asked = drawn = null;
    },
    deal(card, from) {
      queue = [...queue, { card, from }];
    },
    next(now, aloft) {
      const [first] = queue;
      if (first === undefined) return null;
      if (now < first.from + (aloft ? patience : 0)) return null;
      if (drawn !== first.card) {
        prepare();
        return null;
      }
      queue = queue.slice(1);
      asked = drawn = null;
      return first.card;
    },
    prepare,
    waiting: () => queue.length,
  };
}
