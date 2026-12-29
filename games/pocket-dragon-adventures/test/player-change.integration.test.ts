import { describeFollowsPlayerChange } from "@frostbite/test-kit/game-player-change";
import { afterEach, describe, expect, it } from "vitest";

import { byId, closeGame, play, settle } from "./support/page.ts";

describeFollowsPlayerChange("Pocket Dragon Adventures", {
  closeGame,
  play,
  settle,
});

// Besides the best and the sound, this game keeps the player's cards, runs, number in the cards' register and the way into the second
// quest, and counts their badges: all of it must follow the player, and none of the last one's be saved for the next.
describe("Pocket Dragon Adventures: all that is the player's follows them", () => {
  afterEach(closeGame);

  it("saves the new player's number and quest, and counts their badges, at a change of player", async () => {
    const { host, stored, window } = await play({ best: 7 });
    stored.progress = {
      best: 7,
      lair: true,
      register: { copies: 1, owner: 7 },
    };
    stored.unlocked = {
      "first-flame": "2026-12-01T00:00:00.000Z",
      hatched: "2026-12-01T00:00:00.000Z",
    };
    await settle(200);
    const change = async () => {
      host.emit("player.changed", {
        id: "another-player-1",
        kind: "account",
      });
      await settle(200);
    };
    const count = () =>
      window.document.querySelector(".badge-count")?.textContent;
    await change();
    expect(count()).toBe("2");
    stored.progress = { best: 2, register: { copies: 4, owner: 9 } };
    stored.unlocked = { "first-shard": "2026-12-02T00:00:00.000Z" };
    await change();
    expect(count()).toBe("1");
    byId(window, "sound")
      ?.querySelector<HTMLElement>('[data-sound="music"]')
      ?.click();
    await settle(200);
    expect(stored.progress).toMatchObject({
      best: 2,
      cards: [],
      lair: false,
      register: { copies: 4, owner: 9 },
      runs: "",
    });
  });
});
