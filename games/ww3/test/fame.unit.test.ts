// @vitest-environment jsdom
import { PerspectiveCamera, Scene } from "three";
import { describe, expect, it } from "vitest";

import { homeOffer } from "../src/app-home.ts";
import { createLift, liftSeconds } from "../src/app-lift.ts";
import { createNews } from "../src/app-news.ts";
import { promptFor } from "../src/app-spots.ts";
import { idOf } from "../src/rules/fighters.ts";
import { venue } from "../src/rules/match/props.ts";
import {
  brawlChoice,
  brawledToday,
  challengerOf,
  penthouse,
  roofPrize,
} from "../src/rules/road/brawl.ts";
import {
  collect,
  holds,
  maxPopularity,
  merchOf,
  popularity,
  ticketsOf,
  upgradeHome,
} from "../src/rules/road/fame.ts";
import { sleep } from "../src/rules/road/flow.ts";
import { choose, roadTo, startRoad } from "../src/rules/road/road.ts";
import { homePrices, reason } from "../src/rules/road/shop.ts";
import type { RoadState } from "../src/rules/road/types.ts";
import { createOverlay } from "../src/ui/explore.ts";
import { fameWords, takingsCard } from "../src/ui/fame.ts";
import { receipts } from "../src/ui/feed-words.ts";
import { placeTown } from "../src/view/outside.ts";
import { ringCentres } from "../src/view/arena/layout.ts";
import { addLights } from "../src/view/lights.ts";
import { qualityAt } from "../src/view/quality.ts";
import { createTown } from "../src/view/scenes/town.ts";
import {
  createPenthouse,
  liftTop,
  roofTop,
} from "../src/view/scenes/penthouse.ts";
import {
  liftDoor,
  roofStairs,
  spotAt,
  takingsAt,
} from "../src/world/street.ts";
import { createWalker, inside } from "../src/world/walker.ts";

// Fame and the penthouse: popularity grows with skill; every night merch and tickets bring takings home (as much as the home holds), to
// collect and spend on the next home up; the penthouse sits on top of the plaza's spire, up its glass elevator, with a roof for private
// matches.

const onTheStreet = (): RoadState => {
  const road = startRoad(8);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  Object.assign(road, { classes: 1, fought: 1, walks: 1 });
  return road;
};

describe("fame", () => {
  it("grows popularity with training, dances, badges, experience, Manias and Clout, up to its cap", () => {
    const road = onTheStreet();
    const start = popularity(road);
    const trained = {
      ...road,
      boost: [2, 2, 2, 2, 2] as [number, number, number, number, number],
    };
    expect(popularity(trained)).toBe(start + 60);
    expect(popularity({ ...road, moves: [3, 7, 9] })).toBe(start + 16);
    expect(popularity({ ...road, flags: 0b111 })).toBe(start + 30);
    expect(popularity({ ...road, mania: 2 })).toBe(start + 80);
    expect(popularity({ ...road, clout: road.clout + 500 })).toBe(start + 10);
    expect(popularity({ ...road, clout: 1e9 })).toBe(maxPopularity);
    expect(merchOf(trained)).toBe(Math.floor(popularity(trained) / 5));
    expect(ticketsOf(trained)).toBe(Math.floor(popularity(trained) / 8));
  });

  it("brings the night's takings home with each sleep, as much as the home holds, to collect or spend on a better home", () => {
    const road = onTheStreet();
    road.clout = 20_000;
    expect(choose(road, collect)).toBe("nothing to collect yet");
    expect(choose(road, sleep)).toBeNull();
    const night = merchOf(road) + ticketsOf(road);
    expect(road.vault).toBe(night);
    for (let night2 = 0; night2 < 9; night2 += 1) choose(road, sleep);
    expect(road.vault).toBe(holds(road));
    const dun = road.dun;
    expect(choose(road, collect)).toBeNull();
    expect(road.dun).toBe(dun + holds(road));
    expect(road.vault).toBe(0);
    expect(road.ledger.slice(-2)).toEqual([reason.merch, holds(road)]);
    expect(receipts[reason.merch]).toBe("Merch & tickets");
    // Spent at home on the next home up, while the $DUN lasts, and no further than the best.
    road.dun = 0;
    expect(choose(road, upgradeHome)).toBe("not enough $DUN");
    road.dun = 1e6;
    for (const price of homePrices) {
      expect(price).toBeGreaterThan(0);
      expect(choose(road, upgradeHome)).toBeNull();
    }
    expect(road.home).toBe(homePrices.length);
    expect(choose(road, upgradeHome)).toBe("the best home already");
    expect(holds(road)).toBe(300 + homePrices.length * 250);
  });

  it("shows the takings at home, collects them and moves up from the card", () => {
    const overlay = createOverlay(() => undefined);
    const news = createNews(overlay);
    const road = onTheStreet();
    road.vault = 120;
    const picked: number[] = [];
    const take = (choice: number): boolean => {
      picked.push(choice);
      return choose(road, choice) === null;
    };
    expect(homeOffer({ kind: "tv" }, () => road, overlay, news, take)).toBe(
      false,
    );
    expect(
      homeOffer({ kind: "takings" }, () => road, overlay, news, take),
    ).toBe(true);
    expect(overlay.root.textContent).toContain(
      `${fameWords.takings} · 120 $DUN`,
    );
    const [cash, move] = [
      ...overlay.root.querySelectorAll<HTMLButtonElement>(
        ".takings-card button",
      ),
    ];
    cash?.click();
    move?.click();
    expect(picked).toEqual([collect, upgradeHome]);
    expect(road.vault).toBe(0);
    expect(road.home).toBe(1);
    // Nothing waiting, no money: no collect button and the move greyed out; at the top, the best home.
    const broke = { ...road, dun: 0, vault: 0 };
    const card = takingsCard(
      broke,
      () => undefined,
      () => undefined,
      () => undefined,
    );
    expect(card.querySelector("button")?.disabled).toBe(true);
    expect(
      takingsCard(
        { ...broke, home: 4 },
        () => undefined,
        () => undefined,
        () => undefined,
      ).textContent,
    ).toContain(fameWords.best);
    expect(promptFor({ kind: "takings" }, road)).toEqual([
      `${fameWords.takings} · 0 $DUN`,
      true,
    ]);
  });
});

describe("the penthouse", () => {
  it("has the elevator on the plaza, the takings at home, and the roof's stairs only from the penthouse up", () => {
    expect(spotAt("town", ...liftDoor)).toEqual({ kind: "lift" });
    expect(spotAt("home", ...takingsAt)).toEqual({ kind: "takings" });
    expect(spotAt("home", ...roofStairs, -1, penthouse - 1)?.kind).not.toBe(
      "roof",
    );
    expect(spotAt("home", ...roofStairs, -1, penthouse)).toEqual({
      kind: "roof",
    });
    const road = onTheStreet();
    expect(promptFor({ kind: "lift" }, road)).toEqual([
      fameWords.liftLocked,
      false,
    ]);
    expect(promptFor({ kind: "lift" }, { ...road, home: penthouse })).toEqual([
      fameWords.liftUp,
      true,
    ]);
  });

  it("rides the glass elevator up into the penthouse and back down to the plaza", () => {
    const walker = createWalker();
    const lift = createLift(walker);
    expect(lift.frame(0)).toBe(-1);
    lift.up(10);
    expect(lift.frame(10)).toBe(0);
    expect(lift.frame(10 + liftSeconds / 2)).toBeCloseTo(0.5, 5);
    expect(lift.frame(10 + liftSeconds)).toBe(-1);
    expect(walker.where).toBe("home");
    expect(lift.inTower()).toBe(true);
    lift.down(20);
    expect(lift.frame(20 + liftSeconds * 0.25)).toBeGreaterThan(0.5);
    expect(lift.frame(20 + liftSeconds)).toBe(-1);
    expect([walker.where, walker.x, walker.z]).toEqual(["town", ...liftDoor]);
    expect(lift.inTower()).toBe(false);
    inside(walker, "home");
    lift.up(30);
    lift.reset();
    expect(lift.frame(31)).toBe(-1);
    // The cab in the town rides its rails from the plaza to the penthouse floor.
    const penthouse = createPenthouse();
    penthouse.lift(2);
    penthouse.update(1);
    const cab = penthouse.group.children.at(-1);
    expect(cab?.position.y).toBe(liftTop);
  });

  it("fights a private match on the roof: penthouse only, a day of its own, a bigger purse, and the town under it", () => {
    const road = onTheStreet();
    expect(choose(road, brawlChoice.roof)).toBe("the roof is the penthouse's");
    road.home = penthouse;
    expect(choose(road, brawlChoice.subway)).toBeNull();
    let now = road;
    Object.assign(now.match ?? {}, { over: true, winner: 1 });
    now = roadTo(now, now.tick + 1);
    expect(brawledToday(now, venue.subway)).toBe(true);
    expect(brawledToday(now, venue.roof)).toBe(false);
    expect(choose(now, brawlChoice.roof)).toBeNull();
    expect(now.match?.venue).toBe(venue.roof);
    expect(now.match?.wrestlers[1]?.fighter).toBe(
      challengerOf(now, venue.roof),
    );
    expect(
      choose({ ...now, match: null, phase: 1 }, brawlChoice.roof),
    ).toContain("brawled today");
    const scene = new Scene();
    const town = createTown([], qualityAt(0));
    const [ringX, ringZ] = ringCentres[0] ?? [0, 0];
    placeTown(
      town,
      addLights(scene, qualityAt(0)),
      {
        blings: [0, 0],
        dances: [0, 0],
        kind: "match",
        match: now.match ?? brawlMatchless(),
      },
      "match",
      false,
      [0, 0],
      new PerspectiveCamera(),
      1 / 30,
      1,
    );
    expect(town.group.position.toArray()).toEqual([ringX, -roofTop, ringZ]);
    const clout = now.clout;
    const dun = now.dun;
    Object.assign(now.match ?? {}, { over: true, winner: 0 });
    now = roadTo(now, now.tick + 1);
    expect(now.clout).toBe(clout + roofPrize.clout);
    expect(now.dun).toBe(dun + roofPrize.dun);
    expect(now.ledger.slice(-2)).toEqual([reason.roof, roofPrize.dun]);
    expect(receipts[reason.roof]).toBe("Rooftop purse");
    expect(promptFor({ kind: "roof" }, now)).toEqual([
      fameWords.roofToday,
      false,
    ]);
  });
});

function brawlMatchless(): never {
  throw new Error("no match");
}
