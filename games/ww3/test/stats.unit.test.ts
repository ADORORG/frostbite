// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { fighterAt, idOf } from "../src/rules/fighters.ts";
import { choose, startRoad } from "../src/rules/road/road.ts";
import type { RoadState } from "../src/rules/road/types.ts";
import { createStats, riseText, standing, statCap } from "../src/ui/stats.ts";
import { statWords } from "../src/ui/town-words.ts";
import { words } from "../src/ui/words.ts";

// The stat panel: what each stat stands at for the next match (born with, trained, gear, street clothes), and the bars that rise where
// the player can see them, with a "+1" for each rise and a sound.

const onTheRoad = (): RoadState => {
  const road = startRoad(12);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  return road;
};
const cells = (panel: HTMLElement, row: number): string[] =>
  [
    ...(panel.querySelectorAll(".stat-row")[row]?.children[1]?.children ?? []),
  ].map((cell) => cell.className);

describe("the stat panel", () => {
  it("adds training to what the wrestler was born with, gear to charisma, and takes a step of power for street clothes", () => {
    const road = onTheRoad();
    const born = fighterAt(road.fighter).stats;
    const rows = standing(road);
    expect(rows.map((row) => row.label)).toEqual([
      ...words.stats,
      statWords.level,
      statWords.momentum,
    ]);
    expect(rows[0]?.have).toBe(born[0]);
    road.boost = [4, 4, 4, 4, 4];
    road.gear = 9;
    road.street = true;
    const trained = standing(road);
    expect(trained[0]?.have).toBe(Math.min(statCap, (born[0] ?? 0) + 3));
    expect(trained[4]?.have).toBe(statCap);
    expect(trained[1]?.base).toBe(born[1]);
    road.xp = 9_999;
    road.momentum = 640;
    const top = standing(road);
    expect(top[5]?.have).toBe(top[5]?.need);
    expect(top[5]?.text).toBe(`${statWords.short} 10`);
    expect(top[6]?.text).toBe("64%");
  });

  it("is hidden off the Road and while a match is live, and lights a stat's new cells one by one when it rises", () => {
    const heard: string[] = [];
    const panel = createStats((label, by) =>
      heard.push(`${label} ${String(by)}`),
    );
    panel.update(null, true);
    expect(panel.root.hidden).toBe(true);
    const road = onTheRoad();
    panel.update(road, false);
    expect(panel.root.hidden).toBe(true);
    panel.update(road, true);
    expect(panel.root.hidden).toBe(false);
    expect(panel.root.querySelectorAll(".stat-row")).toHaveLength(7);
    expect(panel.root.querySelector(".stat-rise")).toBeNull();
    panel.update(road, true);
    expect(heard).toEqual([]);
    road.boost[1] = 2;
    panel.update(road, false);
    expect(heard).toEqual([]);
    panel.update(road, true);
    expect(heard).toEqual([`${words.stats[1] ?? ""} 2`]);
    const speed = cells(panel.root, 1);
    expect(speed.filter((name) => name.includes("new"))).toHaveLength(2);
    expect(speed.filter((name) => name.startsWith("gain"))).toHaveLength(2);
    expect(panel.root.querySelector(".stat-rise")?.textContent).toBe("+2");
  });

  it("fills the experience and momentum bars, and says a new level", () => {
    const heard: string[] = [];
    const panel = createStats((label) => heard.push(label));
    const road = onTheRoad();
    panel.update(road, true);
    road.xp = 100;
    road.momentum = 250;
    panel.update(road, true);
    const rises = [...panel.root.querySelectorAll(".stat-rise")].map(
      (rise) => rise.textContent,
    );
    expect(rises).toEqual([`+100 ${statWords.xp}`, "+25%"]);
    road.xp = 160;
    panel.update(road, true);
    expect(panel.root.textContent).toContain(`${statWords.short} 2!`);
    expect(heard).toEqual([
      statWords.level,
      statWords.momentum,
      statWords.level,
    ]);
    const bar = panel.root.querySelectorAll(".stat-track i")[0];
    expect(bar?.getAttribute("style")).toContain("7%");
  });

  it("starts again quietly for a new Road or a new wrestler", () => {
    const heard: string[] = [];
    const panel = createStats((label) => heard.push(label));
    const road = onTheRoad();
    panel.update(road, true);
    panel.update(null, true);
    road.boost[0] = 3;
    panel.update(road, true);
    road.fighter = idOf("sia-stables");
    panel.update(road, true);
    expect(heard).toEqual([]);
    expect(riseText(0, 1)).toBe("+1");
  });
});
