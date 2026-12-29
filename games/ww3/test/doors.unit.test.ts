// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { enterFront, type Doors } from "../src/app-doors.ts";
import { createNews, questOf, weekBanner } from "../src/app-news.ts";
import { idOf } from "../src/rules/fighters.ts";
import { climb } from "../src/rules/road/climb.ts";
import { studio } from "../src/rules/road/dance.ts";
import { choose, startRoad } from "../src/rules/road/road.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";
import { createMetro, metroWords } from "../src/app-metro.ts";
import { createOverlay, rankOf } from "../src/ui/explore.ts";
import {
  doorsOpen,
  nextStop,
  rideDistance,
  rideSeconds,
  undercity,
} from "../src/world/metro.ts";
import { pick } from "../src/world/pick.ts";
import { foldAfter, foldable } from "../src/ui/fold.ts";
import { resetTour, tourOf } from "../src/view/tour.ts";
import { practiceWords } from "../src/ui/practice-words.ts";
import { ranks, townWords } from "../src/ui/town-words.ts";
import { flag } from "../src/rules/road/flags.ts";
import { turnTo } from "../src/world/street.ts";
import { courts, frontOf } from "../src/world/town-map.ts";
import { createWalker } from "../src/world/walker.ts";

// The WAGMI trail and the stairs down to the Underground as doors: the trail starts the day's climb (and only that), the stairs take
// the player down to the platform; and the banners after a climb, made or out of time, with the outdoor rings suggested next.

const onTheStreet = (): RoadState => {
  const road = startRoad(8);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  return road;
};

// The doors, with every banner said and every card offered kept.
const said: string[] = [];
const offered: (HTMLElement | null)[] = [];

function doorsFor(road: RoadState, climbed: number[]): Doors {
  return {
    banner: (big) => said.push(big),
    choose: (choice) => choose(road, choice) === null,
    climbing: (summit) => climbed.push(summit),
    offer: (card) => offered.push(card),
    pending: () => undefined,
    phaseNow: () => road.phase,
    sparring: () => undefined,
    store: () => undefined,
    walker: createWalker(),
  };
}

describe("the practice doors", () => {
  it("offers the Dance Studio's practice and the Hover Park's game, and holds the spar and the gyms until week one's practice is done", () => {
    const road = onTheStreet();
    const doors = doorsFor(road, []);
    const card = (): HTMLElement => {
      const last = offered.at(-1);
      if (last === null || last === undefined) throw new Error("no card");
      return last;
    };
    const press = (label: RegExp): void =>
      [...card().querySelectorAll("button")]
        .find((button) => label.test(button.textContent ?? ""))
        ?.click();
    enterFront(doors, road, frontOf("park", 1));
    enterFront(doors, road, frontOf("gym", 0));
    expect(said.filter((big) => big === practiceWords.first)).toHaveLength(2);
    expect(road.phase).toBe(phase.story);
    enterFront(doors, road, frontOf("park", 2));
    press(new RegExp(`^${practiceWords.ride}`));
    expect(doors.walker.board).toBe(true);
    enterFront(doors, road, frontOf("park", 2));
    press(new RegExp(`^${practiceWords.back}`));
    enterFront(doors, road, frontOf("park", 2));
    press(new RegExp(`^${practiceWords.game}`));
    expect(road.phase).toBe(phase.practice);
    road.phase = phase.story;
    enterFront(doors, road, frontOf("gym", studio));
    expect(card().textContent).not.toContain(practiceWords.train);
    press(new RegExp(`^${practiceWords.back}`));
    Object.assign(road, { classes: 1, fought: 1, walks: 1 });
    enterFront(doors, road, frontOf("gym", studio));
    press(new RegExp(`^${practiceWords.train}`));
    expect(road.phase).toBe(phase.drill);
    expect(offered.at(-1)).toBeNull();
  });
});

describe("the trail and the stairs down", () => {
  it("starts the day's climb at the trailhead, once, and takes the stairs down to the Underground", () => {
    const road = onTheStreet();
    const climbed: number[] = [];
    const doors = doorsFor(road, climbed);
    enterFront(doors, road, frontOf("trail", 0));
    expect(road.phase).toBe(phase.climb);
    expect(climbed).toEqual([0]);
    road.phase = phase.story;
    enterFront(doors, road, frontOf("trail", 0));
    expect(climbed).toEqual([0]);
    enterFront(doors, road, frontOf("metro", 0));
    expect(doors.walker.where).toBe("under");
    expect(turnTo(0, Math.PI * 1.5)).toBeCloseTo(-Math.PI / 2);
    expect(turnTo(0, -Math.PI * 1.5)).toBeCloseTo(Math.PI / 2);
  });

  it("says how a climb went, made or out of time", () => {
    const overlay = createOverlay(() => undefined);
    document.body.replaceChildren(overlay.root);
    const news = createNews(overlay);
    const road = onTheStreet();
    expect(choose(road, climb)).toBeNull();
    news.climbing(0);
    road.summit = 1;
    road.phase = phase.story;
    news.after(road);
    expect(overlay.root.textContent).toContain(townWords.climbMade);
    news.climbing(1);
    news.after(road);
    expect(overlay.root.textContent).toContain(townWords.climbMissed);
  });
});

describe("the panels and cards of the town", () => {
  it("folds a panel away by its title and opens it again", () => {
    const panel = document.createElement("aside");
    const title = foldable(panel, "LIVE");
    title.click();
    expect(panel.classList.contains("folded")).toBe(true);
    expect(title.getAttribute("aria-expanded")).toBe("false");
    title.click();
    expect(panel.classList.contains("folded")).toBe(false);
  });

  it("boards the metro only while its doors are open, rides to the next stop, and gets off there or stays on", () => {
    const overlay = createOverlay(() => undefined);
    const walker = createWalker();
    const metro = createMetro(overlay, walker);
    expect(metro.stop()).toBe(undercity);
    expect(metro.frame(0)).toBe(-1);
    expect(metro.board(0)).toBe(false);
    expect(overlay.root.textContent).toContain(metroWords.coming);
    expect(doorsOpen(5)).toBe(true);
    expect(metro.board(5)).toBe(true);
    expect(metro.frame(5 + rideSeconds / 2)).toBeCloseTo(0.5, 5);
    expect(rideDistance(0)).toBe(0);
    expect(rideDistance(1)).toBeGreaterThan(rideDistance(0.5));
    // At the next stop: off the train on its platform, and a card to get off or stay on.
    expect(metro.frame(5 + rideSeconds)).toBe(-1);
    expect(metro.stop()).toBe(nextStop(undercity));
    expect(walker.where).toBe("under");
    const [off, stay] = [
      ...overlay.root.querySelectorAll<HTMLButtonElement>(
        ".counter-card button",
      ),
    ];
    expect(off?.textContent).toContain(pick(courts, metro.stop()).name);
    stay?.click();
    expect(metro.frame(5 + rideSeconds + 1)).toBeGreaterThan(0);
    expect(metro.frame(5 + rideSeconds * 3)).toBe(-1);
    expect(metro.stop()).toBe(nextStop(nextStop(undercity)));
    overlay.root
      .querySelector<HTMLButtonElement>(".counter-card button")
      ?.click();
    expect(overlay.open()).toBe(false);
    metro.reset();
    expect(metro.stop()).toBe(undercity);
  });

  it("fills the quest box for the week as it stands: training, the gyms, the inspection and the main event", () => {
    const overlay = createOverlay(() => undefined);
    const road = onTheStreet();
    const seen = new Set<string>();
    for (const [week, now] of [
      [1, phase.story],
      [1, phase.gym],
      [4, phase.story],
      [5, phase.story],
    ] as const) {
      road.week = week;
      road.phase = now;
      road.contender = week === 5 ? 1 : 0;
      questOf(overlay, road);
      weekBanner(overlay, road);
      seen.add(overlay.root.textContent);
    }
    expect(seen.size).toBe(4);
  });
});

describe("the rank in the quest box", () => {
  it("rises from newbie with level, to champion with a belt, and to legend with the Genesis Block", () => {
    const road = onTheStreet();
    const seen = [rankOf(road)];
    for (const xp of [300, 600]) {
      road.xp = xp;
      seen.push(rankOf(road));
    }
    road.belts = 1;
    seen.push(rankOf(road));
    road.flags |= flag("genesis-champion");
    seen.push(rankOf(road));
    expect(seen).toEqual([...ranks]);
  });
});

describe("the panels folding themselves away", () => {
  it("folds an opened panel again after fifteen seconds, and starts the count again on each opening", () => {
    vi.useFakeTimers();
    const panel = document.createElement("aside");
    const title = foldable(panel, "STATS");
    vi.advanceTimersByTime(foldAfter - 1);
    expect(panel.classList.contains("folded")).toBe(false);
    vi.advanceTimersByTime(1);
    expect(panel.classList.contains("folded")).toBe(true);
    title.click();
    vi.advanceTimersByTime(foldAfter / 2);
    title.click();
    title.click();
    vi.advanceTimersByTime(foldAfter / 2 + 1);
    expect(panel.classList.contains("folded")).toBe(false);
    vi.advanceTimersByTime(foldAfter);
    expect(panel.classList.contains("folded")).toBe(true);
    vi.useRealTimers();
  });

  it("does not fold while it is out of sight, so that nothing changes just as a run begins on a slow machine", () => {
    vi.useFakeTimers();
    const arena = document.createElement("div");
    const panel = document.createElement("aside");
    arena.append(panel);
    arena.className = "quiet";
    foldable(panel, "LIVE");
    vi.advanceTimersByTime(foldAfter * 3);
    expect(panel.classList.contains("folded")).toBe(false);
    arena.className = "";
    panel.hidden = true;
    vi.advanceTimersByTime(foldAfter * 3);
    expect(panel.classList.contains("folded")).toBe(false);
    panel.hidden = false;
    vi.advanceTimersByTime(foldAfter);
    expect(panel.classList.contains("folded")).toBe(true);
    vi.useRealTimers();
  });
});

describe("the turn round a district", () => {
  it("turns round each district's court the first time the player walks in after their start, and then hands back", () => {
    resetTour();
    const [home, next] = courts;
    if (home === undefined || next === undefined) throw new Error("no courts");
    expect(tourOf(home.x, home.z, 0)).toBeNull();
    expect(tourOf(0, 0, 1)).toBeNull();
    const turn = tourOf(next.x, next.z, 2);
    expect(turn?.kind).toBe("fly");
    expect(tourOf(next.x, next.z, 4)?.kind).toBe("fly");
    expect(tourOf(next.x, next.z, 7)).toBeNull();
  });
});
