import { fighterAt } from "../rules/fighters.ts";
import { level } from "../rules/road/settle.ts";
import type { RoadState } from "../rules/road/types.ts";
import { el } from "./dom.ts";
import { foldable, smallScreen } from "./fold.ts";
import { statWords } from "./town-words.ts";
import { words } from "./words.ts";

// The wrestler's stats on the Road as neon bars at the side of the picture, in the spirit of Degen Dungeon's meters: the five stats as
// rows of twelve cells (what they were born with dim, what training and gear added in gold), the level's experience and the momentum
// carried to the next match as glowing bars. When one rises it shows: the new cells light one after another, the bar fills, and a
// "+1" floats up beside it. Hidden while a match or drill is live.

// The most a stat can be in a match (`rules/match/create.ts` caps them there).
export const statCap = 12;
const xpPerLevel = 150;
const hues = ["#ff5d73", "#38e8ff", "#b48cff", "#7dff9a", "#ffd166"];

export interface Row {
  readonly label: string;
  readonly hue: string;
  // What the wrestler was born with (cells only), what they have now, and out of how many.
  readonly base: number;
  readonly have: number;
  readonly need: number;
  readonly cells: boolean;
  readonly text: string;
}

// Each stat as it stands for the next match: born with, plus training, plus gear on charisma, less a step of power in street clothes.
export function standing(road: RoadState): Row[] {
  const born = fighterAt(road.fighter).stats;
  const stats = words.stats.map((label, at): Row => {
    const base = born[at] ?? 1;
    const extra =
      (road.boost[at] ?? 0) +
      (at === 4 ? road.gear : 0) -
      (at === 0 && road.street ? 1 : 0);
    const have = Math.max(1, Math.min(statCap, base + extra));
    return {
      base: Math.min(base, have),
      cells: true,
      have,
      hue: hues[at] ?? "#ffffff",
      label,
      need: statCap,
      text: String(have),
    };
  });
  const reached = level(road.xp);
  const top = reached >= 10;
  return [
    ...stats,
    {
      base: 0,
      cells: false,
      have: top ? xpPerLevel : road.xp % xpPerLevel,
      hue: "#f2c74a",
      label: statWords.level,
      need: xpPerLevel,
      text: `${statWords.short} ${String(reached)}`,
    },
    {
      base: 0,
      cells: false,
      have: Math.min(1_000, road.momentum),
      hue: "#ff9f43",
      label: statWords.momentum,
      need: 1_000,
      text: `${String(Math.floor(road.momentum / 10))}%`,
    },
  ];
}

// How a rise reads: a stat's cells, the experience, or momentum as the bar's percent.
export function riseText(at: number, by: number): string {
  const past = at - words.stats.length;
  if (past < 0) return `+${String(by)}`;
  return past === 0
    ? `+${String(by)} ${statWords.xp}`
    : `+${String(Math.floor(by / 10))}%`;
}

export interface StatsPanel {
  readonly root: HTMLElement;
  update(road: RoadState | null, shown: boolean): void;
}

// `onRise` hears each rise (to play a sound): the row's label and by how much.
export function createStats(
  onRise: (label: string, by: number) => void,
): StatsPanel {
  const root = el("section", "stats-panel");
  root.setAttribute("aria-label", statWords.title);
  const title = foldable(
    root,
    statWords.title,
    smallScreen(root.ownerDocument),
  );
  title.classList.add("stats-title");
  root.append(title);
  root.hidden = true;
  const parts: { row: HTMLElement; gauge: HTMLElement; value: HTMLElement }[] =
    [];
  let last: number[] | null = null;
  let fighter = -1;
  let rank = 0;
  const build = (rows: readonly Row[]): void => {
    for (const one of rows) {
      const row = el("div", "stat-row");
      row.style.setProperty("--hue", one.hue);
      const gauge = el("span", one.cells ? "stat-cells" : "stat-track");
      if (one.cells)
        for (let cell = 0; cell < one.need; cell += 1)
          gauge.append(el("i", ""));
      else gauge.append(el("i", ""));
      const value = el("span", "stat-value");
      row.append(el("span", "stat-name", one.label), gauge, value);
      root.append(row);
      parts.push({ gauge, row, value });
    }
  };
  const paint = (rows: readonly Row[], before: readonly number[]): void => {
    rows.forEach((one, at) => {
      const part = parts[at];
      if (part === undefined) return;
      part.value.textContent = one.text;
      const was = before[at] ?? one.have;
      if (one.cells)
        [...part.gauge.children].forEach((cell, index) => {
          const fresh = index >= was && index < one.have;
          cell.className =
            index < one.base ? "born" : index < one.have ? "gain" : "";
          if (fresh) {
            cell.classList.add("new");
            cell.setAttribute(
              "style",
              `animation-delay: ${String((index - was) * 0.18)}s`,
            );
          }
        });
      else
        part.gauge.firstElementChild?.setAttribute(
          "style",
          `inline-size: ${String(Math.round((100 * one.have) / one.need))}%`,
        );
    });
  };
  const rise = (part: HTMLElement, by: string): void => {
    part.querySelector(".stat-rise")?.remove();
    part.append(el("span", "stat-rise", by));
  };
  return {
    root,
    update(road, shown) {
      root.hidden = road === null || !shown;
      if (road === null) {
        last = null;
        return;
      }
      if (!shown) return;
      const rows = standing(road);
      if (parts.length === 0) build(rows);
      const reached = level(road.xp);
      if (last === null || road.fighter !== fighter) {
        fighter = road.fighter;
        rank = reached;
        last = rows.map((one) => one.have);
        paint(rows, last);
        return;
      }
      const before = last;
      if (rows.every((one, at) => one.have === before[at])) return;
      rows.forEach((one, at) => {
        const part = parts[at]?.row;
        const was = before[at] ?? one.have;
        if (part === undefined) return;
        if (!one.cells && at === words.stats.length && reached > rank) {
          rise(part, `${statWords.short} ${String(reached)}!`);
          onRise(one.label, reached - rank);
        } else if (one.have > was) {
          rise(part, riseText(at, one.have - was));
          onRise(one.label, one.have - was);
        }
      });
      rank = reached;
      paint(rows, before);
      last = rows.map((one) => one.have);
    },
  };
}
