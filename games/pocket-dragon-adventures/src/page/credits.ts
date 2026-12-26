import type { PlayState } from "../rules/types.ts";
import { scoreOf } from "../rules/score.ts";
import { countOf } from "../rules/state.ts";
import { credits } from "../script/credits.ts";
import { countsOf, honorOf, purseOf } from "./tally.ts";

// The credits, going slowly up beside the picture while the little dragon and the ancient one pass the time: what the player did on the
// quest, who was in it, and whose work it stands on. They come round again for as long as anybody stays.
type Row = readonly [string, string];

const clock = (ticks: number): string => {
  const seconds = Math.trunc(ticks / 30);
  return `${String(Math.trunc(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
};

// What the run came to, a line for each thing that there was to do in the quests it played.
export function deedsOf(
  state: PlayState,
  best: number,
  newBest: boolean,
): readonly Row[] {
  const counts = countsOf(state);
  const of = (count: number, all: number): string =>
    `${String(count)} of ${String(all)}`;
  const depths: readonly Row[] =
    state.bornAt < 0
      ? []
      : [
          ["Neon eggs", of(counts.eggs, 3)],
          ["Shards", of(counts.shards, 24)],
          ["Relics", of(counts.relics, 13)],
          ["Clue scrolls", of(counts.scrolls, 6)],
          ["Secret walls", of(counts.secrets, 3)],
          ["Bananas toasted", of(counts.bananas, 16)],
        ];
  const lair: readonly Row[] =
    state.lair === null
      ? []
      : [
          ["Coins on the road", String(counts.coins)],
          ["Keys", of(countOf(state.lair.keys), 3)],
          ["Pumps stopped", of(counts.pumps, 3)],
          ["Cores broken", of(counts.cores, 3)],
          ["Rockets lost", String(state.lair.rockets)],
        ];
  return [
    [newBest ? "Score, your best yet" : "Score", String(scoreOf(state))],
    ...(newBest ? [] : [["Best", String(best)] as const]),
    ["Time", clock(state.tick - state.pondered)],
    ...depths,
    ...lair,
    ["Best combo", `x${String(state.bestChain)}`],
    ["Honor", String(honorOf(counts))],
    ["$DUN", String(purseOf(counts))],
  ];
}

const line = (kind: string, text: string): HTMLElement => {
  const one = document.createElement("p");
  one.className = kind;
  one.textContent = text;
  return one;
};
const table = (rows: readonly Row[]): HTMLElement => {
  const list = document.createElement("dl");
  for (const [name, value] of rows) {
    const term = document.createElement("dt");
    const what = document.createElement("dd");
    term.textContent = name;
    what.textContent = value;
    list.append(term, what);
  }
  return list;
};

// The player's own card, last of all (`winnings.ts` hangs it there once it is drawn).
const picture = (): HTMLImageElement => {
  const card = document.createElement("img");
  card.className = "credits-card";
  card.dataset.ultimate = "";
  card.hidden = true;
  return card;
};

export function fillCredits(
  roll: HTMLElement,
  deeds: readonly Row[],
  star: string,
): void {
  roll.replaceChildren(
    line("end", credits.end),
    line("game", credits.game),
    line("quest", credits.quest),
    line("head", credits.run),
    table(deeds),
    line("head", credits.cast),
    table([[star, "the little dragon"], ...credits.roles]),
    line("head", credits.made),
    ...credits.thanks.map((text) => line("thanks", text)),
    line("last", credits.last),
    picture(),
  );
}
