import type { EffectName } from "../audio.ts";
import { soundOf, wordsOf } from "../feedback.ts";
import type { Hud } from "./hud.ts";
import type { News } from "./news.ts";
import type { Sounding } from "./sounding.ts";

// What the run tells of, heard and read: a sound for each piece of news, a cascade of coins for the hoard, and the words that go with it.
export function createHearing(
  sfx: (effect: EffectName) => void,
  sounding: Sounding,
  hud: Hud,
  now: () => number,
): (news: News) => void {
  return (news) => {
    const effect = soundOf(news);
    if (effect !== null) sfx(effect);
    if (news.kind === "satchel") sounding.hoard(now());
    const words = wordsOf(news);
    if (words.clue !== undefined) hud.clue(words.clue, now());
    if (words.toast !== undefined) hud.toast(words.toast, now());
  };
}
