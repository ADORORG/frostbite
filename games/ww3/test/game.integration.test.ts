import { installFakeAudio } from "@frostbite/game-sdk/audio/fake";
import { recordingRuns } from "@frostbite/test-kit/simulated-game-host";
import { afterEach, describe, expect, it } from "vitest";

import {
  byId,
  closeGame,
  play,
  settle,
  type GameWindow,
} from "./support/page.ts";
import { quicken } from "./support/quick-clock.ts";
import { mapScale, mapSize } from "../src/ui/minimap.ts";
import { openingWords } from "../src/ui/town-words.ts";
import { doorAt } from "../src/world/town-map.ts";

afterEach(closeGame);

// WW3's page, bundled and run against a simulated platform: it connects, says plainly when it cannot draw the arena in 3D, and still
// plays: the opening, the Fate Gate, a Road's first week with its $DUN receipt, and a ride across town to a gym on G.

const click = (window: GameWindow, label: string | RegExp): boolean => {
  const found = [...window.document.querySelectorAll("button")].find(
    (button) =>
      typeof label === "string"
        ? button.textContent === label
        : label.test(button.textContent ?? ""),
  );
  found?.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  return found !== undefined;
};

// Holds `codes` down until `done` is true (polling every 40 ms, for at most `ms`), then lets them go.
async function holdUntil(
  window: GameWindow,
  codes: readonly string[],
  done: () => boolean,
  ms = 6_000,
): Promise<boolean> {
  for (const code of codes)
    window.dispatchEvent(new window.KeyboardEvent("keydown", { code }));
  for (let waited = 0; waited < ms && !done(); waited += 40) await settle(40);
  for (const code of codes)
    window.dispatchEvent(new window.KeyboardEvent("keyup", { code }));
  return done();
}

const useLabel = (window: GameWindow): string =>
  window.document.querySelector(".explore .use")?.textContent ?? "";

describe("WW3, bundled and run against a simulated platform", () => {
  it("connects, says it cannot draw in 3D here, waits for the first press, and opens on the credits with a run in progress", async () => {
    const { window } = await play();
    await settle(200);
    // Nothing moves on by itself, no run is in progress, and the panels stay out of the way until the opening is over.
    const off = (id: string) => byId(window, id)?.hasAttribute("disabled");
    expect(byId(window, "ui")?.textContent).toBe("");
    expect(off("pause")).toBe(true);
    expect(byId(window, "arena")?.className).toContain("quiet");
    expect(off("start")).toBe(false);
    byId(window, "start")?.dispatchEvent(new window.MouseEvent("click"));
    await settle(200);
    expect(off("pause")).toBe(false);
    expect(off("start")).toBe(true);
    expect(byId(window, "arena")?.className).toContain("quiet");
    expect(byId(window, "money")?.hidden).toBe(true);
    expect(byId(window, "status")?.textContent).toBe("Connected.");
    expect(byId(window, "note")?.textContent).toMatch(/3D/);
    expect(byId(window, "ui")?.textContent).toContain(openingWords.presents);
    expect(byId(window, "badges")?.textContent).toContain("/40");
  });

  it("skips to the Fate Gate, lets fate choose, starts the Road with a signing bonus, names the first quest, and walks to the Dance Studio to practise", async () => {
    const recorded = recordingRuns();
    const { window } = await play({ best: 0 }, {}, { runs: recorded.runs });
    installFakeAudio(window);
    quicken(window);
    await settle(200);
    const enter = (): boolean =>
      window.dispatchEvent(
        new window.KeyboardEvent("keydown", { code: "Enter" }),
      );
    enter();
    await settle(150);
    enter();
    await settle(150);
    expect(byId(window, "ui")?.textContent).toContain("The Fate Gate");
    expect(byId(window, "arena")?.className).not.toContain("quiet");
    expect(click(window, /^Let fate choose$/)).toBe(true);
    await settle(400);
    expect(byId(window, "ui")?.textContent).toMatch(/Fate chose/);
    enter();
    await settle(300);
    expect(byId(window, "ui")?.textContent).toContain("Week 1 of 5");
    expect(byId(window, "money")?.textContent).toContain("500");
    expect(byId(window, "receipt")?.textContent).toContain("Signing bonus");
    expect(useLabel(window)).toBe("Go home");
    // The quest box names the first quest, and G says it again; then a tap on the small map at the gym's door walks there.
    expect(
      byId(window, "ui")?.querySelector(".next-quest")?.textContent,
    ).toMatch(/QUEST/);
    await holdUntil(window, ["KeyG"], () => false, 200);
    const map = byId(window, "ui")?.querySelector<HTMLElement>(".minimap");
    const [x = 0, z = 0] = (map?.dataset["at"] ?? "0,0").split(",").map(Number);
    const [dx, dz] = doorAt(Number(map?.dataset["lit"] ?? "0"));
    map?.dispatchEvent(
      new window.MouseEvent("click", {
        clientX: mapSize / 2 + (dx - x) * mapScale,
        clientY: mapSize / 2 + (dz - z) * mapScale,
      }),
    );
    // The first quest is practice: the Dance Studio's door, which offers its runway, a class and a battle.
    expect(
      await holdUntil(
        window,
        [],
        () => useLabel(window).startsWith("Dance Studio"),
        50_000,
      ),
    ).toBe(true);
    enter();
    await settle(300);
    expect(click(window, /^Walk the runway$/)).toBe(true);
    await settle(400);
    expect(byId(window, "ui")?.textContent).not.toContain("Go home");
  }, 100_000);

  it("keeps the world feed going beside the arena", async () => {
    const { window } = await play();
    await settle(200);
    // Not before the first press, nor over the opening.
    const items = () =>
      byId(window, "world")?.querySelectorAll(".world-item").length;
    const enter = (): boolean =>
      window.dispatchEvent(
        new window.KeyboardEvent("keydown", { code: "Enter" }),
      );
    expect(items()).toBe(0);
    enter();
    await settle(200);
    expect(items()).toBe(0);
    enter();
    await settle(400);
    expect(items()).toBeGreaterThan(0);
  });
});
