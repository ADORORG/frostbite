import type { RunRecord } from "@frostbite/game-sdk/run-record";

import type { QuestId } from "../rules/quests.ts";
import type { PlayState } from "../rules/types.ts";
import { createEncore, type Scene } from "../encore.ts";
import {
  createRunSession,
  type InputType,
  type RunSession,
} from "../session.ts";
import { type News, newsOf } from "./news.ts";
import { type Ground, north, wayFor } from "./steer.ts";

// One run as the page plays it: the session, with the player's hands turned into the rules' inputs. A way to walk is fixed when the
// player's push changes (seen from where the camera looked then), so a camera swinging round behind the dragon never bends a straight walk.
// Inputs go only when what the player wants changes, and a turn from one way to another waits a few ticks after the last, so a finger
// wandering on the glass cannot fill the run's record. Every piece of news is heard once.
export interface Play {
  readonly act: () => void;
  readonly drink: () => void;
  // Closes the run where it stands (the player's choice to stop): it is sent as it is.
  readonly end: () => void;
  readonly fire: (on: boolean) => void;
  readonly hop: () => void;
  readonly nova: () => void;
  readonly blast: (on: boolean) => void;
  readonly vision: () => void;
  readonly call: () => void;
  readonly fly: (on: boolean) => void;
  readonly roll: () => void;
  // The state before the last ticks, to ease between.
  readonly previous: () => PlayState;
  readonly record: () => RunRecord;
  // What its chances were drawn from. (Asking for the record ends a run, so this is told by itself.)
  readonly seed: number;
  // What the ancient dragon is about, after the end (null in a run).
  readonly scene: () => Scene | null;
  readonly state: () => PlayState;
  readonly steer: (
    push: { readonly x: number; readonly y: number } | null,
    forward: Ground,
    fast?: boolean,
  ) => void;
  readonly tick: (ticks: number) => void;
}

// What the player's hands move: a run, or what comes after one.
type Steps = Pick<RunSession, "input" | "state" | "tick">;

export interface PlayOptions {
  readonly onEarned?: (milestone: string) => void;
  readonly onNews?: (news: News) => void;
  readonly seed: number;
  // Which quest it starts in (the Forgotten Depths, unless said).
  readonly quest?: QuestId;
}

// Ticks between one turn and the next.
export const turnTicks = 3;

export function startPlay(options: PlayOptions): Play {
  const session = createRunSession({
    ...(options.onEarned === undefined ? {} : { onEarned: options.onEarned }),
    ...(options.quest === undefined ? {} : { quest: options.quest }),
    seed: options.seed,
  });
  return {
    ...playOn(session, options.onNews),
    record: () => session.record(),
    scene: () => null,
    seed: options.seed,
  };
}

// On after the end, from the run that was won: nothing of it is recorded.
export function startEncore(won: Play, onNews?: (news: News) => void): Play {
  const encore = createEncore(won.state());
  return {
    ...playOn(encore, onNews),
    act: encore.act,
    record: won.record,
    scene: encore.scene,
    seed: won.seed,
  };
}

// The player's hands on anything that steps.
export function playOn(
  session: Steps,
  onNews?: (news: News) => void,
): Omit<Play, "record" | "scene" | "seed"> {
  let wanted = -1;
  let fast = false;
  let turnedAt = -turnTicks;
  let before = session.state();
  const hear = (from: PlayState): void => {
    for (const news of newsOf(from, session.state())) onNews?.(news);
  };
  const input = (
    type: InputType,
    fields?: Readonly<Record<string, number>>,
  ): void => {
    const from = session.state();
    if (session.input(type, fields).ok) hear(from);
  };
  // Walks the way wanted (and runs if wanted), if the dragon is not already and may.
  const keepWalking = (): void => {
    const state = session.state();
    if (state.ended || state.phase === "hatching") return;
    const running = fast && wanted >= 0;
    if (state.running !== running) input("run", { on: running ? 1 : 0 });
    if (state.way === wanted) return;
    const turning = wanted >= 0 && state.way >= 0;
    if (turning && state.tick - turnedAt < turnTicks) return;
    turnedAt = state.tick;
    input("move", { way: wanted });
  };
  return {
    act: () => input("act"),
    drink: () => input("drink"),
    end: () => input("end"),
    fire(on) {
      if (session.state().breathing !== on) input("fire", { on: on ? 1 : 0 });
    },
    hop: () => input("hop"),
    nova: () => input("super"),
    blast(on) {
      if (session.state().charging !== on) input("blast", { on: on ? 1 : 0 });
    },
    vision: () => input("vision"),
    call: () => input("call"),
    fly(on) {
      if (session.state().flapping !== on) input("fly", { on: on ? 1 : 0 });
    },
    previous: () => before,
    roll: () => input("roll"),
    state: () => session.state(),
    steer(push, forward, hurry = false) {
      // On the road, up is down the road and right is right, wherever the camera was before.
      const facing = session.state().phase === "chase" ? north : forward;
      wanted = push === null ? -1 : wayFor(push, facing);
      fast = hurry;
      keepWalking();
    },
    tick(ticks) {
      if (ticks <= 0) return;
      before = session.state();
      for (let at = 0; at < ticks && !session.state().ended; at += 1) {
        const from = session.state();
        session.tick();
        hear(from);
        keepWalking();
      }
    },
  };
}
