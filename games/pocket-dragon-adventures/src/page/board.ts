import { clock } from "../card/front.ts";
import {
  boardNames,
  boardWords,
  partWords,
  rankWords,
} from "../script/board.ts";
import { dragonOf } from "../view/dragons/catalog.ts";
import { element } from "./elements.ts";
import { partNames, rankOf } from "./grade.ts";
import { type Board, boards, ranked, type Run } from "./runs.ts";

// The leaderboard: a tab for each thing to be best at (the final score, with its rank and the five marks it is made of; the points; the
// three times; what was found; the milestones), and the best runs at it, the one just played picked out. It opens from the carousel, the credits and the card at the end of a run.
export interface Boards {
  open(): void;
  isOpen(): boolean;
}

export function createBoards(
  runs: () => readonly Run[],
  latest: () => Run | null,
): Boards {
  const box = element("board", "div");
  const tabs = element("board-tabs", "div");
  const what = element("board-what", "p");
  const list = element("board-list", "ol");
  const made = element("board-marks", "dl");
  const shut = element("board-close", "button");
  element("board-title", "h2").textContent = boardWords.title;
  element("board-note", "p").textContent = boardWords.note;
  shut.textContent = boardWords.close;
  let shown = 0;
  const row = (run: Run, { by, fast }: Board): HTMLElement => {
    const item = document.createElement("li");
    const who = document.createElement("span");
    const much = document.createElement("strong");
    const when = document.createElement("small");
    who.textContent = dragonOf(run.dragon).name;
    // (A day is the same day wherever it is read.)
    when.textContent = new Date(run.day * 86_400_000).toLocaleDateString(
      "en-US",
      { day: "numeric", month: "short", timeZone: "UTC", year: "numeric" },
    );
    if (by === "overall") {
      const rank = rankOf(run.overall);
      const letter = document.createElement("b");
      letter.className = "board-rank";
      letter.dataset.rank = rank;
      letter.textContent = rank;
      when.prepend(`${rankWords[rank]}, `);
      item.append(letter);
    }
    much.textContent = fast ? clock(run[by]) : run[by].toLocaleString("en-US");
    who.append(when);
    item.append(who);
    if (run === latest()) {
      item.dataset.latest = "true";
      const mark = document.createElement("em");
      mark.textContent = boardWords.yours;
      item.append(mark);
    }
    item.append(much);
    return item;
  };
  // What the final score just made (or the best there is) comes from.
  const marks = (run: Run | undefined): void => {
    made.hidden = run === undefined;
    if (run === undefined) return;
    made.replaceChildren(
      ...partNames.map((name, k) => {
        const line = document.createElement("div");
        const kind = document.createElement("dt");
        const mark = document.createElement("dd");
        const bar = document.createElement("meter");
        bar.max = 100;
        bar.value = run.parts[k] ?? 0;
        bar.setAttribute("aria-label", partWords[name]);
        kind.textContent = partWords[name];
        mark.append(bar, String(run.parts[k] ?? 0));
        line.append(kind, mark);
        return line;
      }),
    );
  };
  const show = (index: number): void => {
    shown = (index + boards.length) % boards.length;
    const board = boards[shown];
    if (board === undefined) return;
    what.textContent = boardNames[board.by][1];
    [...tabs.children].forEach((tab, k) =>
      tab.setAttribute("aria-selected", String(k === shown)),
    );
    const best = ranked(runs(), board);
    marks(board.by === "overall" ? (latest() ?? best[0]) : undefined);
    if (best.length > 0) {
      list.replaceChildren(...best.map((run) => row(run, board)));
      return;
    }
    const none = document.createElement("li");
    none.className = "board-none";
    none.textContent = boardWords.empty;
    list.replaceChildren(none);
  };
  tabs.replaceChildren(
    ...boards.map((board, k) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.setAttribute("role", "tab");
      [tab.textContent] = boardNames[board.by];
      tab.addEventListener("click", () => show(k));
      return tab;
    }),
  );
  const close = (): void => {
    box.hidden = true;
  };
  const open = (): void => {
    box.hidden = false;
    show(shown);
    shut.focus({ preventScroll: true });
  };
  shut.addEventListener("click", close);
  box.addEventListener("click", (event) => {
    if (event.target === box) close();
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-board]",
  )) {
    button.textContent = boardWords.open;
    button.addEventListener("click", open);
  }
  // Its keys are its own: the arrows go from board to board, Escape shuts it, and nothing reaches the game.
  window.addEventListener(
    "keydown",
    (event) => {
      if (box.hidden) return;
      event.stopImmediatePropagation();
      if (event.code === "Escape") close();
      else if (event.target instanceof HTMLInputElement) return;
      else if (event.code === "ArrowLeft") show(shown - 1);
      else if (event.code === "ArrowRight") show(shown + 1);
    },
    true,
  );
  return { isOpen: () => !box.hidden, open };
}
