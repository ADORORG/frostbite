// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { homeOf } from "../src/app-spots.ts";
import { breathAt, flowDays, perDay } from "../src/rules/road/flow.ts";
import { phase } from "../src/rules/road/types.ts";
import { storeWords } from "../src/ui/feed-words.ts";
import { practiceWords, questPractice } from "../src/ui/practice-words.ts";
import { mapSize } from "../src/ui/minimap.ts";
import {
  questWords,
  statWords,
  tips,
  townWords,
} from "../src/ui/town-words.ts";
import { neighbourSpots } from "../src/world/street.ts";
import { frontOf } from "../src/world/town-map.ts";
import { aroundDoor } from "../src/world/walker.ts";
import {
  at,
  down,
  left,
  onTheRoad,
  practiseFirst,
  shown,
  still,
  tapTo,
  up,
  whereAndLook,
  type Player,
} from "./support/town-walk.ts";
import { installFakeCanvas } from "./support/fake-canvas.ts";

// The town walked through the app, as a player does: across town by tapping the small map (to a store's counter, ordered from by
// number), a neighbour's word, the three parks (Hodl Park's meditations, a spar at the Sparring Grounds, the Hover Park's bowl), the TV
// and the bed at the start pad, the hint that walks the player on, and six days of calm meditation that earn Flow State.

let remove = (): void => undefined;
beforeAll(() => {
  remove = installFakeCanvas(window);
});
afterAll(() => remove());

const storeName = (which: number): string =>
  `${townWords.enter} ${storeWords[which]?.[0] ?? ""}`;

// Sits at Hodl Park's stones and breathes with the circle, pressing on every breath's turn, until the meditation is over.
function meditate(player: Player): void {
  const { driven } = player;
  tapTo(player, frontOf("park", 0), townWords.meditate);
  expect(driven.use()).toBe(true);
  driven.run(1, 1 / 15);
  expect(driven.road?.phase).toBe(phase.meditate);
  for (
    let frame = 0;
    frame < 400 && driven.road?.phase === phase.meditate;
    frame += 1
  ) {
    const drill = driven.road.drill;
    if (drill !== null && Math.abs(drill.tick - breathAt(drill.at)) <= 6)
      driven.app.press(0);
    driven.run(1, 1 / 15);
  }
  driven.run(1);
}

// To the start pad, past the TV to the bed, and to sleep.
function sleepAtHome(player: Player, home: number): void {
  const { driven } = player;
  tapTo(player, frontOf("home", home), townWords.goHome);
  driven.use();
  driven.run(1);
  expect(driven.hold(up, at(driven, townWords.tv), 30)).toBe(true);
  driven.use();
  expect(shown(driven, ".speech .heard")).toBe(townWords.tvLine);
  expect(driven.hold(left, at(driven, townWords.sleep), 30)).toBe(true);
  driven.use();
  driven.run(1);
}
// Out of the front door again.
function out(player: Player, home: number): void {
  const { driven } = player;
  expect(driven.hold(down, at(driven, townWords.goHome), 40)).toBe(true);
  player.here = aroundDoor(frontOf("home", home), -1.2);
}

describe("walking the town", () => {
  it("taps the map across town, talks to a neighbour on the Strip, and orders at the café's counter by number", async () => {
    const player = await onTheRoad(5);
    const { driven } = player;
    expect(driven.mode).toBe("walk");
    expect(driven.prompt()).toBe(townWords.goHome);
    expect(shown(driven, ".arrival")).not.toBe("");
    // To the arcade on the Strip, then across its court to the neighbour hanging about there, steering by the stick: the stick is the
    // camera's, which swings round behind the walker, so up walks the way it looks.
    tapTo(player, frontOf("store", 1), storeName(1));
    const [nx, nz] = neighbourSpots[1] ?? [0, 0];
    for (
      let frame = 0;
      frame < 80 && !at(driven, townWords.talk)();
      frame += 1
    ) {
      const [x, z, look] = whereAndLook(driven);
      const screen = look + Math.PI / 2 - Math.atan2(nz - z, nx - x);
      driven.stick = ((Math.round(screen / (Math.PI / 4)) % 8) + 8) % 8;
      driven.run(1);
    }
    driven.stick = still;
    const [x, z] = whereAndLook(driven);
    expect(driven.prompt()).toContain(townWords.talk);
    expect(shown(driven, ".speech .heard")).not.toBe("");
    driven.use();
    expect(shown(driven, ".speech .heard")).toContain(tips[1] ?? "");
    player.here = [x, z];
    const cafe = storeName(0);
    tapTo(player, frontOf("store", 0), cafe);
    driven.use();
    driven.run(1);
    expect(driven.road?.phase).toBe(phase.shop);
    expect(driven.prompt()).toBe(townWords.out);
    driven.use();
    driven.run(1);
    expect(driven.prompt()).toBe(cafe);
    driven.use();
    driven.run(1);
    driven.hold(up, () => false, 14);
    expect(driven.hold(0, at(driven, townWords.counter), 30)).toBe(true);
    driven.use();
    driven.run(1);
    expect(driven.mode).toBe("off");
    const dun = driven.road?.dun ?? 0;
    driven.app.key("1");
    driven.run(1);
    expect(driven.road?.dun).toBeLessThan(dun);
    driven.app.key("back");
    driven.run(1);
    expect(driven.mode).toBe("walk");
    // Tapping the map indoors does nothing.
    driven.ui
      .querySelector(".explore .minimap")
      ?.dispatchEvent(new MouseEvent("click", { clientX: 0, clientY: 0 }));
    driven.run(2);
    expect(driven.prompt()).toBe(townWords.counter);
    driven.use();
    driven.run(1);
    expect(driven.click(townWords.done)).toBe(true);
    driven.run(1);
    expect(driven.hold(down, at(driven, cafe), 60)).toBe(true);
  });

  it("names one quest at a time with no way drawn to it: G says it again, and a map tap walks to the door tapped", async () => {
    const player = await onTheRoad(6);
    const { driven } = player;
    // The quest box names the first thing to practise, and only its door glows on the map.
    expect(driven.ui.querySelector(".next-quest")?.textContent).toContain(
      questPractice.runway,
    );
    expect(driven.ui.querySelector(".explore .next")).toBeNull();
    driven.paused = true;
    driven.app.key("go");
    driven.paused = false;
    driven.app.key("go");
    driven.run(1);
    expect(driven.ui.querySelector(".arrival")?.textContent).toContain(
      questWords.title,
    );
    // A map shown at twice its size still walks to the door tapped: here, the start pad's own.
    const map = driven.ui.querySelector(".explore .minimap");
    const box = map?.getBoundingClientRect.bind(map);
    if (map !== null)
      map.getBoundingClientRect = () =>
        new DOMRect(10, 20, mapSize * 2, mapSize * 2);
    map?.dispatchEvent(
      new MouseEvent("click", { clientX: 10 + mapSize, clientY: 20 + mapSize }),
    );
    driven.run(4);
    expect(driven.prompt()).toBe(townWords.goHome);
    if (map !== null && box !== undefined) map.getBoundingClientRect = box;
    // The week's practice at the Dance Studio, then a walk across town to the first gym's door, tapped on the map.
    practiseFirst(player);
    expect(driven.ui.querySelector(".next-quest")?.textContent).toContain(
      questPractice.game,
    );
    tapTo(player, frontOf("gym", 0), townWords.trainAt);
    driven.use();
    driven.run(1);
    expect(driven.road?.phase).toBe(phase.drill);
  });

  it("spars at the Sparring Grounds with no entrance, comes back to town with experience, and rides the Hover Park's bowl", async () => {
    const player = await onTheRoad(7);
    const { driven } = player;
    practiseFirst(player);
    tapTo(player, frontOf("park", 1), townWords.spar);
    driven.use();
    driven.run(1);
    expect(driven.road?.sparring).toBe(true);
    expect(driven.mode).toBe("fight");
    expect(driven.ui.querySelector(".banner")).toBeNull();
    for (
      let frame = 0;
      frame < 4_000 && driven.road?.sparring === true;
      frame += 1
    )
      driven.run(1);
    driven.run(1);
    expect(driven.mode).toBe("walk");
    expect(shown(driven, ".arrival")).toContain(statWords.xp);
    expect(shown(driven, ".explore .use")).toBe(townWords.sparredToday);
    tapTo(player, frontOf("park", 2), practiceWords.parkPrompt);
    driven.use();
    expect(driven.click(practiceWords.ride)).toBe(true);
    expect(shown(driven, ".arrival")).toContain(townWords.hoverPark);
  }, 60_000);

  it("meditates in Hodl Park three times a day, sleeps at the start pad, and earns Flow State after six days", async () => {
    const player = await onTheRoad(8);
    const { driven } = player;
    const home = driven.road === null ? 0 : homeOf(driven.road);
    meditate(player);
    expect(driven.road?.calm).toBe(1);
    expect(shown(driven, ".arrival")).toContain(townWords.calm);
    sleepAtHome(player, home);
    expect(driven.road?.day).toBe(2);
    expect(shown(driven, ".arrival")).toContain(townWords.streakLost);
    for (let day = 0; day < flowDays; day += 1) {
      out(player, home);
      for (let time = 0; time < perDay; time += 1) meditate(player);
      expect(shown(driven, ".explore .use")).toBe(townWords.rested);
      expect(driven.use()).toBe(false);
      sleepAtHome(player, home);
    }
    expect(driven.road?.flow).toBe(1);
    expect(shown(driven, ".arrival")).toContain(townWords.flowEarned);
    expect(shown(driven, ".days")).toContain(townWords.flowReady);
  }, 120_000);
});
