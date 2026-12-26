// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createHud } from "../src/page/hud.ts";
import { startPlay } from "../src/page/run.ts";
import type { News } from "../src/page/news.ts";
import { north } from "../src/page/steer.ts";
import { eggs } from "../src/rules/level.ts";
import { movesOf } from "../src/rules/moves.ts";
import { startRun } from "../src/rules/state.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";

// What sits over the picture, written into the page's own elements: the readouts, the bars, the tracker, the prompt, the toasts and clues,
// the danger warning and the round map. And one run as the page plays it.
beforeEach(() => {
  loadPage();
  const drawn = recorder();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => drawn.context as never,
  );
});

describe("the readouts over the picture", () => {
  it("show the run's eggs, shards, score, best, bars and potions", () => {
    const hud = createHud();
    hud.show(
      {
        ...startRun(1),
        eggs: 0b011,
        fire: 500,
        health: 250,
        shards: 0b111,
        stamina: 1000,
      },
      4_200,
      0,
    );
    expect(byId("eggs").textContent).toBe("2/3");
    expect(byId("shards").textContent).toBe("3/24");
    expect(byId("score").textContent).toBe("2150");
    expect(byId("best").textContent).toBe("4200");
    expect(byId("health-fill").style.inlineSize).toBe("25%");
    expect(byId("fire-meter").getAttribute("aria-valuenow")).toBe("50");
    expect(byId("potions").textContent).toBe("1");
    expect(byId("quest-title").textContent).toBe(
      "EXPLORE THE FORGOTTEN DEPTHS",
    );
    expect(byId("quest-steps").children).toHaveLength(3);
    hud.show(
      { ...startRun(1), eggs: 0b011, fire: 500, health: 250, shards: 0b111 },
      4_200,
      10,
    );
    expect(byId("quest-steps").children).toHaveLength(3);
  });

  it("fill the plasma bar toward a nova, and light it up once one is ready", () => {
    const hud = createHud();
    hud.show({ ...startRun(1), plasma: 10 }, 0, 0);
    expect(byId("plasma-fill").style.inlineSize).toBe("50%");
    expect(byId("plasma-meter").classList.contains("ready")).toBe(false);
    hud.show({ ...startRun(1), plasma: 45 }, 0, 0);
    expect(byId("plasma-meter").getAttribute("aria-valuenow")).toBe("100");
    expect(byId("plasma-meter").classList.contains("ready")).toBe(true);
    hud.show({ ...startRun(1), novaRest: 30, plasma: 45 }, 0, 0);
    expect(byId("plasma-meter").classList.contains("ready")).toBe(false);
  });

  it("prompts for what is in reach, and warns when the collapse is close behind", () => {
    const hud = createHud();
    const egg = eggs[0] ?? { x: 0, z: 0 };
    hud.show({ ...startRun(1), x: egg.x + 600, z: egg.z }, 0, 0);
    expect(byId("prompt").hidden).toBe(false);
    expect(byId("prompt").textContent).toMatch(/Lift the neon egg/u);
    hud.show(
      {
        ...startRun(1),
        eggs: 0b111,
        front: -1_000,
        phase: "escape",
        x: -3_000,
        z: -40_000,
      },
      0,
      0,
    );
    expect(byId("prompt").hidden).toBe(true);
    expect(byId("danger").hidden).toBe(false);
  });

  it("shows a toast for a moment, and a rune stone's clue a little longer", () => {
    const hud = createHud();
    hud.toast("The brazier blazes", 1_000);
    hud.clue("Four flames", 1_000);
    hud.show(startRun(1), 0, 2_000);
    expect(byId("toast").hidden).toBe(false);
    expect(byId("clue").hidden).toBe(false);
    hud.show(startRun(1), 0, 6_500);
    expect(byId("toast").hidden).toBe(true);
    expect(byId("clue").hidden).toBe(false);
    hud.show(startRun(1), 0, 11_000);
    expect(byId("clue").hidden).toBe(true);
  });
});

describe("a run as the page plays it", () => {
  it("sends a way only when the push changes, turns no faster than every few ticks, and hears the news", () => {
    const heard: News[] = [];
    const earned: string[] = [];
    const play = startPlay({
      onEarned: (id) => earned.push(id),
      onNews: (news) => heard.push(news),
      seed: 21,
    });
    play.steer({ x: 0, y: 1 }, north);
    play.steer({ x: 0, y: 1 }, north);
    play.steer({ x: 1, y: 0 }, north, true);
    expect(play.state().way).toBe(0);
    play.tick(4);
    expect(play.state()).toMatchObject({ running: true, way: 4 });
    expect(play.previous().tick).toBe(0);
    play.steer(null, north);
    expect(play.state().way).toBe(-1);
    play.fire(true);
    play.fire(true);
    play.tick(2);
    play.fire(false);
    expect(earned).toContain("first-flame");
    play.hop();
    play.roll();
    play.drink();
    play.tick(0);
    play.act();
    play.end();
    const record = play.record();
    const types = movesOf(record.inputs).map((input) => input.type);
    expect(types.filter((type) => type === "move")).toHaveLength(3);
    expect(types.filter((type) => type === "fire")).toHaveLength(2);
    expect(types).toContain("hop");
    expect(types.at(-1)).toBe("end");
    expect(heard).toEqual([]);
  });

  it("tells the page each piece of news once, as it happens", () => {
    const heard: string[] = [];
    const play = startPlay({
      onNews: (news) => heard.push(news.kind),
      seed: 2,
    });
    play.steer({ x: 0, y: 1 }, north);
    for (let tick = 0; tick < 200 && !heard.includes("shard"); tick += 1)
      play.tick(1);
    expect(heard).toContain("shard");
  });
});
