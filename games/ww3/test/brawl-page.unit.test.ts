// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { squaringUp } from "../src/app-brawl.ts";
import { walkScene } from "../src/app-contender.ts";
import { createNews } from "../src/app-news.ts";
import { promptFor } from "../src/app-spots.ts";
import { roster } from "../src/roster/index.ts";
import { idOf } from "../src/rules/fighters.ts";
import { venue } from "../src/rules/match/props.ts";
import { brawlChoice, challengerOf } from "../src/rules/road/brawl.ts";
import { choose, roadTo, startRoad } from "../src/rules/road/road.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";
import { brawlWinLine, brawlWords } from "../src/ui/brawl.ts";
import { createOverlay } from "../src/ui/explore.ts";
import { receipts } from "../src/ui/feed-words.ts";
import { practiceWords } from "../src/ui/practice-words.ts";
import { words } from "../src/ui/words.ts";
import {
  arcadeStore,
  challengerAt,
  spotAt,
  spotsIn,
} from "../src/world/street.ts";
import { createWalker, inside } from "../src/world/walker.ts";

// Squaring up on the page: a local waits on the Undercity's platform and in the Mempool Arcade (not in the other stores), the use
// button names them, their card starts the brawl right there or walks away, and the banner after says how it went.

const onTheStreet = (practised = true): RoadState => {
  const road = startRoad(8);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  if (practised) Object.assign(road, { classes: 1, fought: 1, walks: 1 });
  return road;
};
const stroll = { look: 0, moving: false, x: 0, yaw: 0, z: 0 };

describe("squaring up", () => {
  it("has a local waiting on the platform and in the arcade only", () => {
    const [ux, uz] = challengerAt.under;
    const [sx, sz] = challengerAt.store;
    expect(spotAt("under", ux, uz)).toEqual({
      kind: "challenger",
      venue: venue.subway,
    });
    expect(spotAt("store", sx, sz, arcadeStore)).toEqual({
      kind: "challenger",
      venue: venue.arcade,
    });
    expect(spotAt("store", sx, sz, 0)).toBeNull();
    expect(spotsIn("store").some(([spot]) => spot.kind === "challenger")).toBe(
      false,
    );
  });

  it("names who squares up on the use button, until today's brawl is done or the week is off to a gym", () => {
    const road = onTheStreet();
    const spot = { kind: "challenger", venue: venue.subway } as const;
    const name = roster[challengerOf(road, venue.subway)]?.name ?? "";
    expect(promptFor(spot, road)).toEqual([
      `${brawlWords.squareUp} ${name}`,
      true,
    ]);
    expect(promptFor(spot, { ...road, phase: phase.gym })).toEqual([
      brawlWords.later,
      false,
    ]);
    expect(promptFor(spot, { ...road, brawled: road.day })).toEqual([
      brawlWords.today,
      false,
    ]);
  });

  it("shows the local waiting in the scene of the place, and nobody once today's brawl is done", () => {
    const road = onTheStreet();
    const walker = createWalker();
    inside(walker, "under");
    expect(walkScene(road, walker, stroll, 0, [])).toMatchObject({
      challenger: challengerOf(road, venue.subway),
      kind: "under",
    });
    inside(walker, "store", arcadeStore);
    expect(walkScene(road, walker, stroll, 0, [])).toMatchObject({
      challenger: challengerOf(road, venue.arcade),
      kind: "store",
    });
    inside(walker, "store", 0);
    expect(walkScene(road, walker, stroll, 0, [])).not.toHaveProperty(
      "challenger",
    );
    inside(walker, "under");
    expect(
      walkScene({ ...road, brawled: road.day }, walker, stroll, 0, []),
    ).not.toHaveProperty("challenger");
  });

  it("starts the brawl right there from the card, or walks away; and says how it went after", () => {
    const overlay = createOverlay(() => undefined);
    const news = createNews(overlay);
    let road = onTheStreet();
    const chosen: number[] = [];
    const take = (choice: number): boolean => {
      chosen.push(choice);
      return choose(road, choice) === null;
    };
    const card = squaringUp(road, venue.arcade, overlay, news, take);
    overlay.counter(card);
    expect(card.textContent).toContain(brawlWords.squares);
    const [brawl, away] = [...card.querySelectorAll("button")];
    away?.click();
    expect(overlay.open()).toBe(false);
    brawl?.click();
    expect(chosen).toEqual([brawlChoice.arcade]);
    expect(road.phase).toBe(phase.match);
    // A won brawl: the banner says so, with the Clout and the crowd's $DUN.
    Object.assign(road.match ?? {}, { over: true, winner: 0 });
    road = roadTo(road, road.tick + 1);
    news.after(road);
    expect(overlay.root.textContent).toContain(brawlWords.won);
    expect(overlay.root.textContent).toContain(brawlWinLine);
    // Before the first week's practice: refused, with the practice banner; on the platform this time.
    const fresh = onTheStreet(false);
    const refused = squaringUp(fresh, venue.subway, overlay, news, (choice) => {
      chosen.push(choice);
      return choose(fresh, choice) === null;
    });
    refused.querySelector("button")?.click();
    expect(chosen.at(-1)).toBe(brawlChoice.subway);
    expect(overlay.root.textContent).toContain(practiceWords.first);
    expect(receipts[13]).toBe("Street brawl");
    expect(words.stips[5]).toBe("Street brawl");
  });

  it("says when a brawl was lost", () => {
    const overlay = createOverlay(() => undefined);
    const news = createNews(overlay);
    let road = onTheStreet();
    news.sparring(road.xp, road.clout);
    expect(choose(road, brawlChoice.subway)).toBeNull();
    Object.assign(road.match ?? {}, { over: true, winner: 1 });
    road = roadTo(road, road.tick + 1);
    news.after(road);
    expect(overlay.root.textContent).toContain(brawlWords.lost);
    expect(overlay.root.textContent).not.toContain(brawlWinLine);
  });
});
