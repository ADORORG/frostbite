import { describeFollowsPlayerChange } from "@frostbite/test-kit/game-player-change";
import { afterEach, describe, expect, it } from "vitest";

import { closeGame, play, settle } from "./support/page.ts";

describeFollowsPlayerChange("Shard Match", { closeGame, play, settle });

// The best is drawn on the canvas, which the test page does not have: a stand-in counts what the game draws on it.
const countingCanvas = `
window.draws = 0;
const pen = new Proxy({}, {
  get: (kept, name) => name in kept ? kept[name] : () => {
    if (name === "clearRect" || name === "fillRect") window.draws += 1;
    return { addColorStop() {}, width: 0 };
  },
});
HTMLCanvasElement.prototype.getContext = () => pen;
`;

describe("Shard Match's screen at a change of player", () => {
  afterEach(closeGame);

  it("is drawn again at once, so the last player's best does not stay on it", async () => {
    const page = await play({ best: 7 }, {}, {}, countingCanvas);
    await settle();
    // `draws` is set on the page's window by the stand-in canvas above, which the window's type does not know.
    const drawn = () => (page.window as unknown as { draws: number }).draws;
    const before = drawn();
    await settle();
    expect(drawn()).toBe(before);
    page.host.emit("player.changed", {
      id: "another-player-1",
      kind: "account",
    });
    await settle();
    expect(drawn()).toBeGreaterThan(before);
  });
});
