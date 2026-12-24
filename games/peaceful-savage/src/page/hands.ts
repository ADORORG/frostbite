import type { Pause } from "@frostbite/game-sdk/pause";
import type { RunLoop } from "@frostbite/game-sdk/run-loop";

import type { EffectName } from "../audio.ts";
import { aimOf } from "../rules/act.ts";
import { stepOf } from "../rules/moment.ts";
import type { PlayState } from "../rules/types.ts";
import type { Aside } from "./aside/aside.ts";
import type { CardPanel } from "./card-panel.ts";
import type { CardMaker } from "./cards.ts";
import type { Hands } from "./controls.ts";
import type { Play } from "./run.ts";
import type { Screen } from "./screen.ts";

// What each of the player's hands does (see controls.ts), as the page stands just now: nothing reaches the run while something is over it,
// a pause, the cards, a film, or a thing held up close.
export interface Holding {
  readonly aside: Pick<Aside, "clear" | "pack" | "still">;
  readonly cardPanel: Pick<CardPanel, "isOpen" | "open">;
  readonly cards: Pick<CardMaker, "cards">;
  readonly current: () => Play | null;
  // Plays out the end of a run the player has just ended.
  readonly finish: (run: Play) => void;
  readonly loop: Pick<RunLoop, "active" | "running" | "stop">;
  readonly pause: Pick<Pause, "paused" | "set" | "toggle">;
  readonly running: () => boolean;
  readonly screen: Pick<Screen, "forward" | "hug" | "jump">;
  readonly sfx: (effect: EffectName) => void;
  readonly start: () => void;
  readonly state: () => PlayState;
  readonly turn: (by: number) => void;
}

export function handsOn(page: Holding): Hands {
  const { aside, cardPanel, cards, loop, pause, running, screen } = page;
  // Whether the player's hands are on the run.
  const playing = (): boolean =>
    running() && loop.active() && !cardPanel.isOpen() && !aside.still();
  const play = (does: (run: Play) => void): void => {
    const run = page.current();
    if (playing() && run !== null) does(run);
  };
  const hug = (): void => {
    const { moment, party } = page.state();
    if (moment === null && party.length > 0 && playing() && !pause.paused())
      screen.hug(performance.now());
  };
  return {
    act(down) {
      // With nothing to put a hand to, and somebody there, the hand goes round them.
      if (down && page.state().moment === null && aimOf(page.state()) === null)
        hug();
      play((run) => {
        run.act(down);
      });
    },
    cards() {
      if (cards.cards().length === 0) return;
      if (running() && !pause.paused()) pause.set(true);
      cardPanel.open(cards.cards());
    },
    choose(option) {
      play((run) => {
        run.choose(option);
      });
    },
    choosing: () => stepOf(page.state())?.kind === "choose",
    end() {
      const run = page.current();
      if (!running() || run === null) return;
      aside.clear();
      run.end();
      loop.stop();
      page.finish(run);
    },
    hug,
    inMoment: () => page.state().moment !== null,
    jump() {
      if (playing() && !pause.paused() && screen.jump(performance.now()))
        page.sfx("jump");
    },
    pack: aside.pack.toggle,
    pause() {
      if (loop.running()) pause.toggle();
    },
    practise(skill) {
      play((run) => {
        run.practise(skill);
      });
    },
    running,
    start: page.start,
    steer(push, fast) {
      if (running()) page.current()?.steer(push, screen.forward(), fast);
    },
    turn: page.turn,
    vision() {
      play((run) => {
        run.vision();
      });
    },
  };
}

// On a touch screen a tap starts a run only once Start has been on offer for a moment (`ready`), so the tap that ends a run does not begin
// the next.
export const tapping = (hands: Hands, ready: () => boolean): Hands => ({
  ...hands,
  start() {
    if (ready()) hands.start();
  },
});
