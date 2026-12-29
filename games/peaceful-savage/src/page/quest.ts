import type { PlayState } from "../rules/types.ts";
import { questSteps, type QuestStep, questTitle } from "../script/quest.ts";
import { element } from "./elements.ts";

// The quest in the corner: the step just done, ticked; the one to do now, with how far along it is; and the one after it, faint. What to
// press and which way to go is said by the family (`coach/`); this is only so you can always look up and see what it is all for.
export interface Row {
  readonly mark: "done" | "next" | "now";
  readonly text: string;
}

interface Progress {
  readonly have: number;
  readonly of: number;
  readonly step: QuestStep;
}

const yes = (done: boolean): number => (done ? 1 : 0);
// The steps in the order the story leads through them (the family and the threads may be found in any order).
const progressOf = (state: PlayState): readonly Progress[] => [
  { have: yes(state.touchedTree), of: 1, step: "tree" },
  { have: yes(state.sparky), of: 1, step: "lamp" },
  { have: state.party.length, of: 3, step: "family" },
  { have: state.threads, of: 6, step: "threads" },
  { have: yes(state.jackets), of: 1, step: "loom" },
  { have: yes(state.cause === "lit"), of: 1, step: "hill" },
];

export function questOf(state: PlayState): readonly Row[] {
  const steps = progressOf(state);
  const at = steps.findIndex(({ have, of }) => have < of);
  const row = (index: number, mark: Row["mark"]): Row[] => {
    const step = steps[index];
    if (step === undefined) return [];
    const count = step.of > 1 ? ` ${String(step.have)}/${String(step.of)}` : "";
    return [{ mark, text: `${questSteps[step.step]}${count}` }];
  };
  return at < 0
    ? row(steps.length - 1, "done")
    : [...row(at - 1, "done"), ...row(at, "now"), ...row(at + 1, "next")];
}

export function createQuest(): (state: PlayState | null) => void {
  const box = element("quest", "div");
  const list = element("quest-steps", "ul");
  element("quest-title", "strong").textContent = questTitle;
  let shown = "";
  return (state) => {
    // Out of the way while something else has the screen: a challenge, or the end.
    box.dataset.on = String(
      state !== null &&
        state.lead !== null &&
        !state.ended &&
        state.moment === null,
    );
    if (state === null) return;
    const rows = questOf(state);
    const key = rows.map(({ mark, text }) => `${mark}${text}`).join("|");
    if (key === shown) return;
    shown = key;
    list.replaceChildren(
      ...rows.map(({ mark, text }) => {
        const item = document.createElement("li");
        item.dataset.mark = mark;
        item.textContent = text;
        return item;
      }),
    );
  };
}
