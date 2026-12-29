import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../audio.ts";
import { type ElderMood, flightFor, type Scene } from "../encore.ts";
import { ticksPerSecond } from "../rules/constants.ts";
import { finaleWords, flightLines } from "../script/finale.ts";
import type { Line } from "../script/speech.ts";
import { element } from "./elements.ts";

// The page's part of the last flight: the sounds of it and what is said on the way, each at its moment; and then the last title, over the
// morning, till any press (or a while with none) takes the player back to the dragons.
export interface Leaving {
  begin(score: number, best: boolean): void;
  end(): void;
  // Whatever is said just now, if anything is.
  show(scene: Scene, before: Scene | null): Line | null;
}

// So many seconds after the ancient dragon is told to fly.
export const flightSounds: readonly (readonly [number, EffectName])[] = [
  [0, "elder"],
  [1.2, "wingbeats"],
  [2.8, "wingbeats"],
  [4, "elderRoar"],
  [5.4, "wingbeats"],
  [6.9, "windsong"],
  [8.2, "wingbeats"],
  [9.4, "windsong"],
  [10.6, "wingbeats"],
  [12.4, "scorchA"],
  [13.5, "scorchB"],
  [14.6, "scorchA"],
  [15.7, "scorchB"],
  [16.8, "scorchA"],
  [17.9, "scorchB"],
  [19, "scorchA"],
  [20.1, "scorchB"],
  [21.4, "wingbeats"],
  [22.6, "homeSong"],
  [25, "wingbeats"],
  [28, "windsong"],
];
// How long the title stands before it goes by itself, and before a press counts.
export const titleStays = 26 * ticksPerSecond;
const settleMs = 900;
const presses = ["Space", "KeyE", "Escape"];

export function createLeaving(
  sfx: (effect: EffectName) => void,
  choose: () => void,
): Leaving {
  const box = element("finale", "section");
  const end = element("finale-end", "p");
  const safe = element("finale-safe", "p");
  const score = element("finale-score", "p");
  const thanks = element("finale-thanks", "p");
  const on = element("finale-on", "button");
  end.textContent = finaleWords.end;
  safe.textContent = finaleWords.safe;
  thanks.textContent = finaleWords.thanks;
  let shownAt = Number.POSITIVE_INFINITY;
  const press = (): void => {
    if (box.hidden || performance.now() - shownAt < settleMs) return;
    choose();
  };
  box.addEventListener("click", press);
  // (Enter is the page's own: it goes back from anywhere after the end.)
  window.addEventListener("keydown", (event) => {
    if (presses.includes(event.code)) press();
  });
  const hide = (): void => {
    box.hidden = true;
    shownAt = Number.POSITIVE_INFINITY;
  };
  const flying = (mood: ElderMood | undefined): boolean =>
    mood === "fly" || mood === "title";
  const intoFlight = (scene: Scene): number =>
    (scene.ticks - scene.since + (scene.mood === "title" ? flightFor : 0)) /
    ticksPerSecond;
  return {
    begin(points, best) {
      hide();
      score.textContent = `${best ? finaleWords.best : finaleWords.score}: ${String(points)}`;
    },
    end: hide,
    show(scene, before) {
      if (!flying(scene.mood)) {
        if (!box.hidden) hide();
        return null;
      }
      const from =
        flying(before?.mood) && before !== null ? intoFlight(before) : -1;
      const now = intoFlight(scene);
      // Cut short, what was still to come is not all heard at once.
      if (now - from < 2)
        for (const [at, effect] of flightSounds)
          if (at > from && at <= now) sfx(effect);
      if (scene.mood === "title") {
        if (box.hidden) {
          box.hidden = false;
          shownAt = performance.now();
          on.textContent = byInput(...finaleWords.on);
          if (before?.mood === "fly" && now - from >= 2) sfx("homeSong");
          sfx("thunder");
        }
        if (scene.ticks - scene.since >= titleStays) choose();
        return null;
      }
      return flightLines.find(([at]) => at > from && at <= now)?.[1] ?? null;
    },
  };
}
