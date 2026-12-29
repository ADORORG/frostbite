import type { Quest } from "./app-goals.ts";
import { createHelper } from "./app-guide.ts";
import { neighbourAt } from "./app-spots.ts";
import { idOf } from "./rules/fighters.ts";
import type { RoadState } from "./rules/road/types.ts";
import { hintFor, hussWeeks } from "./ui/hints.ts";
import type { Talk } from "./ui/talk.ts";
import { chatter, tips, townWords } from "./ui/town-words.ts";
import type { Stroll } from "./view/scene3.ts";
import type { Walker } from "./world/walker.ts";

// Everything said out walking, in the speaking box: the neighbours, each with a line for the week and a tip after; the HUSS triplets, who
// see every week in whether they were asked or not; and the player's own wrestler, who thinks aloud about the quest when they have been
// left standing, as the two arrows come out to show the way (`app-guide.ts`).

export interface Company {
  // The player did something.
  stir(): void;
  week(week: number): void;
  greet(now: RoadState, at: number): void;
  tip(now: RoadState, at: number): void;
  watch(now: RoadState): void;
  // How long the player has been left alone, and where the arrows point if they are out.
  left(
    walker: Walker,
    now: RoadState,
    quest: Quest,
    dt: number,
  ): Pick<Stroll, "alone" | "guide">;
  reset(): void;
}

const huss = idOf("huss");
// How many times the quest is thought about aloud; after that the arrows are enough.
const aloud = 4;

export function createCompany(talk: Talk): Company {
  const helper = createHelper();
  return {
    greet(now, at) {
      talk.say({
        text: chatter[Math.max(0, now.week - 1)]?.[at] ?? "",
        who: neighbourAt(now, at),
      });
    },
    left(walker, now, quest, dt) {
      const guide = helper.frame(walker, quest, dt, (times) => {
        if (times < aloud)
          talk.say({ text: hintFor(quest.label), who: now.fighter });
      });
      return { alone: helper.idle(), ...(guide === null ? {} : { guide }) };
    },
    reset() {
      helper.stir();
      talk.quiet();
    },
    stir: helper.stir,
    tip(now, at) {
      talk.say({ text: tips[at] ?? "", who: neighbourAt(now, at) });
    },
    watch(now) {
      talk.say({ text: townWords.tvLine, who: now.fighter });
    },
    week(week) {
      talk.say({
        excited: true,
        text: hussWeeks[week - 1] ?? "",
        who: huss + ((week - 1) % 3),
      });
    },
  };
}
