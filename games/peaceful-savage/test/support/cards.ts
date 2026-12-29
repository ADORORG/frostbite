import { factsOf } from "../../src/card/facts.ts";
import type { Card } from "../../src/page/cards.ts";
import { led } from "./states.ts";

// Share cards with nothing drawn on them, one for each title.
export const cardsOf = (titles: readonly string[]): Card[] =>
  titles.map((title) => ({
    faces: {
      back: document.createElement("canvas"),
      front: document.createElement("canvas"),
    },
    facts: factsOf(led(), { id: "kai", line: "A line.", title }),
    photo: document.createElement("canvas"),
  }));
