import { type CardFacts, setOf } from "../card/facts.ts";
import { markOfWords, numberOf, since } from "../card/register.ts";
import { heroIds } from "../rules/constants.ts";

// Gives each copy of a card its number (`card/register.ts`), from the clock, the run and what the game is played on.
export type Registrar = (facts: CardFacts) => string;

interface Thing {
  readonly device: number;
  readonly kind: number;
}

// What it is played on, told no nearer than it need be: whether it is a phone, a tablet or a computer, and a mark made of the size of its
// screen that one in every 256 shares. Nothing that could tell one player from another.
export function playedOn(): Thing {
  const { height, width } = window.screen;
  const [short, tall] = [Math.min(width, height), Math.max(width, height)];
  const touched = navigator.maxTouchPoints > 0;
  return {
    device:
      markOfWords(
        [short, tall, window.devicePixelRatio, touched].map(String).join(" "),
      ) & 0xff,
    kind: touched ? (short < 600 ? 1 : 2) : 3,
  };
}

export function createRegistrar(now: () => number = Date.now): Registrar {
  let copy = 0;
  return ({ words, lead, ...facts }) => {
    copy = (copy + 1) % 64;
    return numberOf({
      ...playedOn(),
      card: Math.max(0, setOf.indexOf(words.id)),
      colour: facts.colour,
      copy,
      grade: facts.grade?.points ?? 0,
      healed: facts.healed,
      lead: lead === null ? 0 : heroIds.indexOf(lead) + 1,
      level: facts.level,
      made: now() / 1_000 - since,
      score: facts.score,
      seconds: facts.seconds,
      session: markOfWords(String(facts.seed)) & 0xffff,
      threads: facts.threads,
    });
  };
}
