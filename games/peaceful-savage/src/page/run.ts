import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { type HeroId, heroIds } from "../rules/constants.ts";
import type { News, PlayState } from "../rules/types.ts";
import { createRunSession, type InputType, type Outcome } from "../session.ts";
import { suggestedSkill } from "./practice.ts";
import { type Ground, wayFor } from "./steer.ts";

// One run as the page plays it: the session, with the player's hands turned into the rules' inputs. The lead is chosen first. A way to
// walk is fixed when the player's push changes (seen from where the camera looked then), so a camera swinging round behind the lead
// never bends a straight walk; and while a push is held it is asked for again whenever the lead stands still without meaning to (after
// a moment ends, say). Running is asked for only while walking, and only when it changes. Every piece of news is heard once.
export interface Play {
  readonly act: (down: boolean) => void;
  readonly choose: (option: number) => void;
  // Closes the run where it stands (the player's choice to stop): it is sent as it is.
  readonly end: () => void;
  readonly practise: (skill: number) => void;
  // The state before the last ticks, to ease between.
  readonly previous: () => PlayState;
  readonly record: () => RunRecord;
  readonly state: () => PlayState;
  // Where the player pushes, seen from the camera's `forward`, and whether they run.
  readonly steer: (
    push: { readonly x: number; readonly y: number } | null,
    forward: Ground,
    fast?: boolean,
  ) => void;
  readonly tick: (ticks: number) => void;
  readonly vision: () => void;
}

// How long a new push must be held, in ticks, for the lead to walk away from the moment they are in: longer than a key brushed by accident.
export const leaveTicks = 14;

export interface PlayOptions {
  readonly hero: HeroId;
  readonly onEarned?: (milestone: string) => void;
  readonly onNews?: (news: News) => void;
  readonly seed: number;
}

export function startPlay(options: PlayOptions): Play {
  const session = createRunSession({
    ...(options.onEarned === undefined ? {} : { onEarned: options.onEarned }),
    seed: options.seed,
  });
  let heard: News | null = null;
  let wanted = -1;
  let hurried = false;
  // The tick at which a push began in the middle of a moment (-1: none has).
  let turning = -1;
  const listen = (): void => {
    const news = session.state().news;
    if (news === null || news === heard) return;
    heard = news;
    options.onNews?.(news);
  };
  const input = (
    type: InputType,
    fields?: Readonly<Record<string, number>>,
  ): Outcome => {
    const outcome = session.input(type, fields);
    listen();
    return outcome;
  };
  // Walks the way wanted, if the lead is not already and may.
  const keepWalking = (): void => {
    const state = session.state();
    if (state.ended || state.moment !== null) return;
    const fast = hurried && wanted >= 0;
    if (state.hurrying !== fast) input("hurry", { fast: fast ? 1 : 0 });
    if (state.moving !== wanted) input("move", { way: wanted });
  };
  input("lead", { hero: heroIds.indexOf(options.hero) });
  let before = session.state();
  return {
    act(down) {
      const state = session.state();
      if (down) input("act");
      else if (state.moment !== null && state.moment.holding >= 0)
        input("release");
    },
    choose(option) {
      input("choose", { option });
    },
    end() {
      input("end");
    },
    practise(skill) {
      const state = session.state();
      input("practice", { skill: skill < 0 ? suggestedSkill(state) : skill });
    },
    previous: () => before,
    record: () => session.record(),
    state: () => session.state(),
    steer(push, forward, fast = false) {
      const state = session.state();
      if (push === null || state.moment === null) turning = -1;
      else if (wanted < 0) turning = state.tick;
      wanted = push === null ? -1 : wayFor(push, forward);
      hurried = fast;
      keepWalking();
    },
    tick(ticks) {
      if (ticks <= 0) return;
      before = session.state();
      for (let at = 0; at < ticks && !session.state().ended; at += 1) {
        session.tick();
        listen();
      }
      if (turning >= 0 && session.state().tick - turning >= leaveTicks) {
        turning = -1;
        input("leave");
      }
      keepWalking();
    },
    vision() {
      input("vision");
    },
  };
}
