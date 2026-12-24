import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../../audio.ts";
import {
  aloneLines,
  filmLines,
  filmWords,
  playLines,
  relicSeconds,
} from "../../script/films.ts";
import type { RelicFind } from "../../script/finds.ts";
import type { Apart } from "../../view/apart.ts";
import { type Filmed, films } from "../../view/films/films.ts";
import { element } from "../elements.ts";
import { writeWithCaps } from "../keycaps.ts";
import { filmSounds, playSounds } from "./film-sounds.ts";

// A film on the screen: two bars of dark, one line of words under it, its sounds in time, and any key or a tap to end it. The run stands
// still behind it.
export type Showing =
  | { readonly film: Omit<Filmed, "since">; readonly kind: "film" }
  | { readonly kind: "play"; readonly relic: RelicFind };

export interface Screening {
  // The picture a frame later, or null once it is over (`done` is called then, once).
  frame(time: number): Apart | null;
  readonly on: () => boolean;
  start(showing: Showing, time: number, done: () => void): void;
}

// How long a film runs before a key can end it, so the press that began it does not.
export const settledMs = 350;

const lastsOf = (showing: Showing): number =>
  1_000 *
  (showing.kind === "play" ? relicSeconds : films[showing.film.id].lasts);

export function createScreening(sfx: (effect: EffectName) => void): Screening {
  const box = element("film", "div");
  const line = element("film-line", "p");
  const skip = element("film-skip", "p");
  let showing: Showing | null = null;
  let done: () => void = () => undefined;
  let from = 0;
  let now = 0;
  let heard = 0;
  let over = false;
  const end = (): void => {
    if (showing !== null && now - from > settledMs) over = true;
  };
  box.addEventListener("pointerdown", end);
  window.addEventListener(
    "keydown",
    (event) => {
      if (showing === null || event.code === "Tab") return;
      event.stopImmediatePropagation();
      event.preventDefault();
      if (!event.repeat) end();
    },
    true,
  );
  return {
    frame(time) {
      now = time;
      if (showing === null) return null;
      const since = (time - from) / 1_000;
      if (over || time - from >= lastsOf(showing)) {
        const finished = done;
        showing = null;
        box.hidden = true;
        line.textContent = "";
        finished();
        return null;
      }
      const [lines, sounds] =
        showing.kind === "play"
          ? [playLines[showing.relic], playSounds[showing.relic]]
          : [
              showing.film.alone === true
                ? aloneLines
                : filmLines[showing.film.id],
              filmSounds[showing.film.id],
            ];
      const words = lines.filter(([at]) => since >= at).at(-1)?.[1] ?? "";
      if (line.textContent !== words) line.textContent = words;
      for (; heard < sounds.length; heard += 1) {
        const [at, effect] = sounds[heard] ?? [Infinity, "thing"];
        if (since < at) break;
        sfx(effect);
      }
      return showing.kind === "play"
        ? { kind: "play", played: { relic: showing.relic, since } }
        : { film: { ...showing.film, since }, kind: "film" };
    },
    on: () => showing !== null,
    start(next, time, finished) {
      showing = next;
      done = finished;
      from = time;
      now = time;
      heard = 0;
      over = false;
      // (The look at a level as it goes up is part of the making: no bars, no words.)
      const brief = next.kind === "film" && next.film.id === "grow";
      box.dataset.brief = String(brief);
      box.hidden = false;
      writeWithCaps(skip, brief ? "" : byInput(...filmWords.skip));
    },
  };
}
