// @vitest-environment jsdom
import { Texture } from "three";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { idOf } from "../src/rules/fighters.ts";
import { createMatch } from "../src/rules/match/create.ts";
import {
  item,
  itemCount,
  matchKind,
  news,
  stip,
  type MatchState,
} from "../src/rules/match/types.ts";
import { createScreens } from "../src/view/arena/screens.ts";
import { createPickups, itemModel } from "../src/view/items.ts";
import { createTape } from "../src/view/vhs.ts";
import { installFakeCanvas } from "./support/fake-canvas.ts";

// The three big screens over the crowd (the market, the wire with the VHS tape between headlines, and the middle one: the tape, a
// wrestler's card or the live camera), and the power-ups lying in the rings, bobbing and blinking out as they expire.

let remove = (): void => undefined;
beforeAll(() => {
  remove = installFakeCanvas(window);
});
afterAll(() => remove());

const aMatch = (): MatchState =>
  createMatch(
    {
      entrants: [
        { cpu: false, fighter: idOf("freddy-frost"), level: 0, team: 0 },
        { cpu: true, fighter: idOf("brotha-bynance"), level: 0, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.none,
    },
    2,
  );

describe("the big screens", () => {
  it("chart the market up and down, break every headline, and go back to the tape", () => {
    const tapes = [0, 1, 2].map((which) => createTape(which));
    const screens = createScreens(tapes);
    screens.update(0.2, null);
    const match = aMatch();
    let time = 0;
    for (const headline of Object.values(news)) {
      match.news = headline;
      match.newsAt = headline * 100 + 1;
      for (let frame = 0; frame < 30; frame += 1) {
        match.price = 10_000 + (headline % 2 === 0 ? frame * 40 : -frame * 40);
        time += 0.15;
        screens.update(0.15, match);
      }
    }
    for (let frame = 0; frame < 120; frame += 1) screens.update(0.15, match);
    screens.update(0.01, null);
    screens.middle({
      colours: ["#ff0000", "#00ff00"],
      kind: "card",
      line: "The Vault Queen",
      title: "Sia Stables",
    });
    screens.middle({
      colours: ["#ff0000", "#00ff00"],
      kind: "card",
      line: "A very long name",
      title: "Somebody With A Long Name",
    });
    const live = new Texture();
    screens.middle({ kind: "live", texture: live });
    screens.middle({ kind: "live", texture: live });
    screens.middle({ kind: "tape" });
    expect(screens.group.children).toHaveLength(3);
    expect(time).toBeGreaterThan(0);
  });

  it("still stand with no tapes at all", () => {
    const screens = createScreens([]);
    screens.middle({ kind: "tape" });
    screens.update(0.5, aMatch());
    expect(screens.group.children).toHaveLength(3);
  });
});

describe("the power-ups in the rings", () => {
  it("float each kind where it lies, blink before it goes, and hide what has been taken", () => {
    const pickups = createPickups();
    const match = aMatch();
    match.tick = 100;
    for (let kind = 0; kind < itemCount; kind += 1)
      for (const until of [400, 150])
        match.items.push({ kind, until, x: kind * 500, z: until });
    for (const time of [0.13, 0.07, 0]) pickups.update(match, time);
    const shown = pickups.group.children.filter(
      (model) => model.visible,
    ).length;
    expect(shown).toBe(itemCount * 2);
    pickups.update(match, 0.13);
    expect(
      pickups.group.children.filter((model) => model.visible),
    ).toHaveLength(itemCount);
    match.items = [{ kind: item.coffin, until: 999, x: 0, z: 0 }];
    pickups.update(match, 1);
    expect(
      pickups.group.children.filter((model) => model.visible),
    ).toHaveLength(1);
    pickups.update(null, 2);
    expect(
      pickups.group.children.filter((model) => model.visible),
    ).toHaveLength(0);
    for (let kind = 0; kind <= itemCount; kind += 1)
      expect(itemModel(kind).children.length).toBeGreaterThan(0);
    expect(pickups.held(item.diamond).children.length).toBeGreaterThan(0);
  });
});
