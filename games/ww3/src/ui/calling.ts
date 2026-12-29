import { calledBy, callings } from "../rules/fate.ts";
import { fighterAt } from "../rules/fighters.ts";
import { bar, el } from "./dom.ts";
import { gateWords } from "./feed-words.ts";
import { words } from "./words.ts";

// What a symbol on the Fate Gate calls to, as the rules have it (`rules/fate.ts`): how strong the wrestlers who might answer are, all of
// them together, in each of the five; how many they are; and how many Legends are among them. Everything here is counted, none of it said
// for show.

export interface Calling {
  readonly many: number;
  readonly legends: number;
  // Each stat's average among them, in tenths (10 to 100).
  readonly stats: readonly number[];
}

export function callingOf(symbol: number): Calling {
  const answer = calledBy(symbol).map(fighterAt);
  const many = Math.max(1, answer.length);
  return {
    legends: answer.filter(({ tier }) => tier === "legend").length,
    many: answer.length,
    stats: words.stats.map((_, at) =>
      Math.round(
        (10 * answer.reduce((sum, { stats }) => sum + (stats[at] ?? 0), 0)) /
          many,
      ),
    ),
  };
}

const stat = (at: number): string => words.stats[at] ?? "";

// "Calls to power, then toughness", and the rest of it, drawn into `box`.
export function showCalling(box: HTMLElement, symbol: number): void {
  const { legends, many, stats } = callingOf(symbol);
  const wants = callings[symbol] ?? null;
  const line =
    wants === null
      ? gateWords.callsAll
      : `${gateWords.calls} ${stat(wants[0]).toLowerCase()}, ${gateWords.then} ${stat(wants[1]).toLowerCase()}`;
  const rows = stats.map((value, at) => {
    const row = el(
      "div",
      wants?.includes(at) === true ? "stat wanted" : "stat",
    );
    row.append(
      el("span", "", stat(at)),
      bar("gold", value / 100),
      el("b", "", (value / 10).toFixed(1)),
    );
    return row;
  });
  const table = el("div", "stats");
  table.append(...rows);
  box.replaceChildren(
    el("p", "calls", line),
    table,
    el(
      "p",
      "answers",
      `${String(many)} ${gateWords.answer} · ${String(legends)} ${legends === 1 ? gateWords.legend : gateWords.legends}`,
    ),
  );
}
