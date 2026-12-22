import { byInput } from "@frostbite/game-sdk/touch";

import { beats } from "../view/opening/blinky.ts";
import { openingSeconds, titleAt } from "../view/opening/opening.ts";
import { element } from "./elements.ts";
import { createStorm } from "./storm.ts";

// The opening as the page plays it: once, when the game is first opened, the three-dimensional opening runs (the dragon fleeing the fire
// and leaping into the portal), then the title slams in, bold and shining, over a flash of white, lightning strikes and the subtitle
// burns in with flame and embers (`storm.ts`), Blinky plays with it and comes up to the screen, and then the carousel. Any key, click or
// tap skips straight to the title, and again past it; it never plays where motion is to be kept down, or where there is no
// three-dimensional view. From the moment the page is there until it begins, its first picture stands in for it (`first-screen.ts`).
export interface OpeningShow {
  // Seconds into the opening, or null when none is playing.
  at(time: number): number | null;
  // Starts it (if it has not played yet).
  begin(time: number): void;
  // Gives it up, if it has not begun: a run has, or there is nothing to play it in.
  drop(): void;
  // Whether it may still play (it has neither begun nor been given up).
  pending(): boolean;
  // Keeps its first picture up while it is waited for, or takes it down.
  wait(on: boolean): void;
  // Skips ahead; true if the opening was playing or has only just stopped (so the key or tap that skipped it does nothing else).
  skip(time: number): boolean;
}

// What Blinky is doing to the title, `q` seconds after it came in: it rocks each time he hits it, and makes room as he comes up to the
// screen.
export function actAt(q: number): "" | "swat-1" | "swat-2" | "glass" {
  if (q >= beats.trot) return "glass";
  if (q >= beats.swats[1]) return "swat-2";
  return q >= beats.swats[0] ? "swat-1" : "";
}

// How long after a skip a second press still counts as the same one.
const settleMs = 450;

// The first pictures of the opening are the slowest to draw (everything in them is new to the graphics card), and it starts on a close-up
// half a second long: so for that long its clock takes no more than one short step from picture to picture, until it has given back this
// much, and the close-up is always seen.
const closeUpSeconds = 1.3;
const stepMs = 50;
const givesBackMs = 2_500;

const keepsStill = (): boolean =>
  globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function createOpeningShow(reduced = keepsStill()): OpeningShow {
  const shown = element("opening", "div");
  const hint = element("opening-skip", "p");
  const storm = createStorm(
    element("opening-storm", "canvas"),
    element("opening-title", "h2"),
    element("opening-quest", "p"),
  );
  const main = shown.closest("main");
  let startedAt = Number.NaN;
  let drawnAt = 0;
  let given = 0;
  let endedAt = Number.NEGATIVE_INFINITY;
  let skippedAt = Number.NEGATIVE_INFINITY;
  let dropped = reduced;
  // The page comes with the first picture up.
  let stage = "wait";
  const pending = (): boolean =>
    !dropped && Number.isNaN(startedAt) && endedAt === Number.NEGATIVE_INFINITY;
  const setStage = (next: string): void => {
    if (next === stage) return;
    stage = next;
    shown.dataset.stage = next;
    shown.hidden = next === "";
    main?.toggleAttribute("data-opening", next !== "" && next !== "out");
  };
  const stop = (time: number): void => {
    startedAt = Number.NaN;
    endedAt = time;
    setStage("out");
    storm.clear();
    setTimeout(() => setStage(""), 600);
  };
  return {
    at(time) {
      if (Number.isNaN(startedAt)) return null;
      if ((drawnAt - startedAt) / 1000 < closeUpSeconds) {
        const late = Math.min(
          givesBackMs - given,
          Math.max(0, time - drawnAt - stepMs),
        );
        startedAt += late;
        given += late;
      }
      drawnAt = time;
      const t = (time - startedAt) / 1000;
      if (t >= openingSeconds) {
        stop(time);
        return null;
      }
      setStage(t >= titleAt ? "title" : "run");
      if (t >= titleAt) storm.draw(t - titleAt);
      shown.dataset.act = actAt(t - titleAt);
      return t;
    },
    begin(time) {
      if (!pending()) return;
      startedAt = time;
      drawnAt = time;
      hint.textContent = byInput(
        "Press any key or click to skip",
        "Tap to skip",
      );
    },
    drop() {
      dropped = true;
    },
    pending,
    skip(time) {
      if (time - skippedAt < settleMs || time - endedAt < settleMs) return true;
      if (Number.isNaN(startedAt)) return false;
      skippedAt = time;
      drawnAt = time;
      const t = (time - startedAt) / 1000;
      if (t < titleAt - 0.25) startedAt = time - (titleAt - 0.25) * 1000;
      else stop(time);
      return true;
    },
    wait(on) {
      if (on && stage === "") setStage("wait");
      else if (!on && stage === "wait") setStage("");
    },
  };
}

// Any key, click or tap skips it (without also starting a run).
export function skipOnTouch(opening: OpeningShow, now: () => number): void {
  const skip = (): void => void opening.skip(now());
  window.addEventListener("keydown", skip);
  element("stage", "div").addEventListener("pointerdown", skip);
}
