import { fateSymbols } from "../rules/fate.ts";
import { gateStage, gateTimes } from "../view/gate-time.ts";
import { showCalling } from "./calling.ts";
import { button, el } from "./dom.ts";
import { gateWords, symbols } from "./feed-words.ts";
import { openingWords } from "./town-words.ts";
import { words } from "./words.ts";

// The Fate Gate's page: the title card over the way in (WW3 landing as the spark reaches the doors, its line flashing in under it,
// fading as the spark opens into the hologram), then the panel beside the hologram of the symbol the player is on: its name, the arrows
// either side to move to the next or the last (the arrow keys and Tab do the same), who it calls to and how strong they are, and fate's
// button to touch it (Enter too). Any key
// or press skips the way in; Enter only skips it, so nobody asks fate by mistake. There is no choosing one's own wrestler at the gate:
// fate picks.

export interface GatePanel {
  readonly root: HTMLElement;
  key(name: string): void;
  hover(): number;
  // Moves the way in on to `time` (seconds), and when it began.
  frame(time: number): void;
  started(): number;
  // Jumps to the end of the way in; false if it was over already.
  skip(): boolean;
}

export interface GateOptions {
  readonly onHover: (symbol: number) => void;
  readonly onPick: (symbol: number) => void;
  readonly onBack: () => void;
  // When the gate opened (seconds), and whether its way in plays (the first visit) or it starts ready.
  readonly at: number;
  readonly wayIn: boolean;
}

// A way in skipped, or not played, is put a second past its end, clear of rounding.
export const pastIn = gateTimes.ready + 1;

export function createGatePanel(options: GateOptions): GatePanel {
  const root = el("div", "gate-stage");
  const panel = el("section", "gate holo");
  let at = 0;
  let now = options.at;
  let began = options.wayIn ? options.at : options.at - pastIn;
  const named = el("p", "symbol-name", symbols[0]?.[1] ?? "");
  const count = el("p", "symbol-count", "");
  const calling = el("div", "calling");
  const light = (index: number): void => {
    at = (index + fateSymbols) % fateSymbols;
    named.textContent = symbols[at]?.[1] ?? "";
    count.textContent = `${String(at + 1)} / ${String(fateSymbols)}`;
    showCalling(calling, at);
    options.onHover(at);
  };
  light(0);
  const cycle = el("div", "cycle");
  const back = button("◀", () => light(at - 1), "turn");
  back.setAttribute("aria-label", gateWords.last);
  const next = button("▶", () => light(at + 1), "turn");
  next.setAttribute("aria-label", gateWords.next);
  cycle.append(back, named, next);
  const actions = el("div", "choices");
  // (Its key is drawn on it, for anybody who has keys.)
  const open = button(gateWords.open, () => options.onPick(at), "primary");
  open.dataset["key"] = "Enter";
  actions.append(open, button(words.back, options.onBack));
  panel.append(
    el("h2", "", gateWords.title),
    el("p", "gate-line", gateWords.line),
    cycle,
    count,
    calling,
    actions,
  );
  const intro = el("div", "gate-intro");
  intro.setAttribute("aria-hidden", "true");
  intro.append(
    el("p", "kicker", openingWords.kicker),
    el("p", "title", openingWords.title),
    el("p", "huss", openingWords.huss),
    el("p", "skip", openingWords.skip),
  );
  root.append(intro, panel);
  const ready = (): boolean => now - began >= gateTimes.ready;
  const show = (): void => {
    root.dataset.stage = gateStage(now - began);
  };
  show();
  const skip = (): boolean => {
    if (ready()) return false;
    began = now - pastIn;
    show();
    return true;
  };
  return {
    frame(time) {
      now = time;
      if (root.dataset.stage !== gateStage(now - began)) show();
    },
    hover: () => at,
    key(name) {
      if (name === "back") return options.onBack();
      if (skip() && name === "enter") return;
      if (name === "left" || name === "up") light(at - 1);
      else if (name === "right" || name === "down" || name === "tab")
        light(at + 1);
      else if (name === "enter") options.onPick(at);
    },
    root,
    skip,
    started: () => began,
  };
}
