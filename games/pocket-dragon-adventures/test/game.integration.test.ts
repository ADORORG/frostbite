import { installFakeAudio } from "@frostbite/game-sdk/audio/fake";
import { recordingRuns } from "@frostbite/test-kit/simulated-game-host";
import { afterEach, describe, expect, it } from "vitest";

import { byId, closeGame, play, settle } from "./support/page.ts";

afterEach(closeGame);

// jsdom has no WebGL 2, so the page says so and the game is played on the flat map instead.
const flat = "This device has no WebGL 2, so you play on a map.";

describe("Pocket Dragon Adventures: Dungeon Quest, bundled and run against a simulated platform", () => {
  it("connects, says it plays on the map here, and lets the player start only once it has", async () => {
    const { window } = await play();
    await settle();
    expect(byId(window, "status")?.textContent).toBe(`Connected. ${flat}`);
    expect(byId(window, "world")?.hasAttribute("hidden")).toBe(true);
    expect(byId(window, "start")?.hasAttribute("disabled")).toBe(false);
    expect(byId(window, "hop")?.hasAttribute("disabled")).toBe(true);
    expect(byId(window, "main")?.dataset.phase).toBe("ready");
    expect(byId(window, "quest-title")?.textContent).toBe(
      "EXPLORE THE FORGOTTEN DEPTHS",
    );
  });

  it("carries on from the best the platform hands back", async () => {
    const { window } = await play({ best: 41 });
    await settle(100);
    expect(byId(window, "best")?.textContent).toBe("41");
  });

  it("starts a quest on Enter, walks, breathes fire, pauses, and sends the run when it is ended", async () => {
    const recorded = recordingRuns();
    const { stored, window } = await play(
      { best: 0 },
      {},
      { runs: recorded.runs },
    );
    installFakeAudio(window);
    await settle();
    const key = (type: "keydown" | "keyup", code: string): boolean =>
      window.dispatchEvent(new window.KeyboardEvent(type, { code }));
    key("keydown", "Enter");
    await settle(100);
    expect(byId(window, "main")?.dataset.phase).toBe("running");
    expect(byId(window, "note")?.textContent).toContain("F breathes fire");
    key("keydown", "KeyW");
    key("keydown", "KeyF");
    await settle(400);
    key("keyup", "KeyF");
    key("keyup", "KeyW");
    key("keydown", "KeyP");
    expect(byId(window, "pause")?.textContent).toBe("Resume");
    key("keydown", "KeyP");
    expect(byId(window, "pause")?.textContent).toBe("Pause");
    const earned = [
      ...(byId(window, "earned")?.querySelectorAll("li") ?? []),
    ].map((item) => item.textContent);
    expect(earned).toContain("first-flame");
    expect(Object.keys(stored.unlocked)).toContain("first-flame");
    byId(window, "end")?.dispatchEvent(new window.MouseEvent("click"));
    await settle(1_700);
    expect(byId(window, "main")?.dataset.phase).toBe("over");
    expect(byId(window, "start")?.textContent).toBe("Go again");
    expect(recorded.submitted).toHaveLength(1);
    const record = recorded.submitted[0]?.record;
    expect(record).toMatchObject({ gameId: "pocket-dragon-adventures" });
    expect(stored.saves).toBeGreaterThan(0);
  });
});
