import type { EffectName } from "../../audio.ts";
import type { RelicFind } from "../../script/finds.ts";
import type { FilmId } from "../../view/films/films.ts";

// What is heard under each film, and when (seconds from its start).
type Sound = readonly [at: number, effect: EffectName];

export const filmSounds: Readonly<Record<FilmId, readonly Sound[]>> = {
  ancestors: [
    [0.1, "healed"],
    [1.6, "choir"],
    [5, "lit"],
    [7.4, "choir"],
  ],
  family: [
    [0.2, "whoosh"],
    [2.6, "found"],
    [3.2, "choir"],
  ],
  grow: [[0.05, "gather"]],
  hologram: [
    [0.2, "vision"],
    [1.8, "whoosh"],
    [2.9, "level"],
    [4.4, "whale"],
    [7, "whale"],
  ],
  jackets: [
    [0.2, "threads"],
    [2, "threads"],
    [4, "woven"],
    [6.6, "whoosh"],
    [7.4, "gather"],
    [7.95, "gather"],
    [8.5, "gather"],
    [9.05, "gather"],
    [10.2, "lit"],
    [10.9, "choir"],
  ],
  kept: [[0.1, "made"]],
  snake: [
    [0.1, "rise"],
    [1.5, "rise"],
    [3.4, "slide"],
    [5.3, "slide"],
    [7.4, "slide"],
    [9.6, "sigh"],
  ],
  sparky: [
    [0.05, "storm"],
    [1.1, "storm"],
    [2.35, "sparky"],
    [3.9, "whoosh"],
    [5.4, "found"],
  ],
  together: [[0.2, "found"]],
};

const ticks = (from: number, to: number, every: number): readonly Sound[] =>
  Array.from({ length: Math.floor((to - from) / every) }, (_, k) => [
    from + k * every,
    "tick",
  ]);

export const playSounds: Readonly<Record<RelicFind, readonly Sound[]>> = {
  banneker: [
    ...ticks(0.4, 4.4, 0.75),
    [4.6, "strike"],
    [5.4, "strike"],
    [6.2, "strike"],
  ],
  jones: [
    [0.2, "engine"],
    [2.4, "vision"],
    [4.4, "engine"],
  ],
  mccoy: [
    [0.3, "drip"],
    [1.1, "drip"],
    [1.9, "drip"],
    [3, "chug"],
    [4.6, "whistle"],
    [5.4, "chug"],
  ],
  morgan: [
    [0.3, "engine"],
    [1.6, "strike"],
    [5.3, "strike"],
    [5.6, "engine"],
  ],
  walker: [
    [0.6, "gather"],
    [1.4, "woven"],
    [3.2, "found"],
    [5, "made"],
  ],
  woods: [
    [0.3, "chug"],
    [1.1, "key"],
    [1.35, "keyLong"],
    [1.75, "key"],
    [4.5, "strike"],
    [5.1, "whistle"],
  ],
};
