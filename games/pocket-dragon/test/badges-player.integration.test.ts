import { afterEach, describe, expect, it } from "vitest";

import { closeGame, has, play, settle } from "./support/page.ts";

afterEach(closeGame);

describe("Pocket Dragon's badge counter and a change of player", () => {
  const counterOf = async (milestones: () => ReturnType<typeof has>) => {
    const game = await play(null, { milestones: async () => milestones() });
    await settle();
    const count = () =>
      game.window.document.querySelector(".badge-count")?.textContent;
    return { ...game, count };
  };

  it("starts over from the platform's list for the new player", async () => {
    let held = has("first-egg", "eggs-60");
    const game = await counterOf(() => held);
    expect(game.count()).toBe("2");
    held = has("fire-breath");
    game.changePlayer();
    await settle();
    expect(game.count()).toBe("1");
  });

  it("does not keep the last player's count when the list cannot be had", async () => {
    let gone = false;
    const game = await counterOf(() => {
      if (gone) throw new Error("no list");
      return has("first-egg");
    });
    expect(game.count()).toBe("1");
    gone = true;
    game.changePlayer();
    await settle();
    expect(game.count()).toBe("0");
  });
});
