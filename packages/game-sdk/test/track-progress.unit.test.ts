import { describe, expect, it, vi } from "vitest";

import type { JsonValue, PlayerIdentity } from "../src/protocol.ts";
import { trackProgress } from "../src/track-progress.ts";

const someone: PlayerIdentity = { id: "another-player-1", kind: "account" };

// The game's client as far as the page uses it: the handler it registered, and what the platform holds for the player.
function setup(load: () => Promise<JsonValue>) {
  let handler: (identity: PlayerIdentity) => void = () => undefined;
  const adopt = vi.fn();
  const asked: string[] = [];
  const tracked = trackProgress(
    {
      on: (name, added) => {
        asked.push(name);
        // The only event whose handler is kept is `player.changed`, whose data is a PlayerIdentity: a generic handler cannot be narrowed by name.
        if (name === "player.changed")
          handler = added as (identity: PlayerIdentity) => void;
        return () => undefined;
      },
      progress: { load, save: async () => undefined },
    },
    (saved) => (typeof saved === "number" ? saved : -1),
    adopt,
  );
  return { adopt, asked, change: () => handler(someone), tracked };
}

describe("the progress that follows the player", () => {
  it("gives the game the first player's progress, and loads again only at a change of player", async () => {
    const load = vi.fn<() => Promise<JsonValue>>(async () => 40);
    const game = setup(load);
    await game.tracked;
    expect(game.adopt.mock.calls).toEqual([[40]]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(game.asked).toEqual(["player.changed"]);
    load.mockResolvedValue(55);
    game.change();
    await vi.waitFor(() => expect(game.adopt).toHaveBeenLastCalledWith(55));
    expect(game.adopt).toHaveBeenCalledTimes(2);
  });

  it("fails when the first load fails, so the game can say it could not connect, and adopts nothing", async () => {
    const game = setup(async () => {
      throw new Error("no host");
    });
    await expect(game.tracked).rejects.toThrow("no host");
    expect(game.adopt).not.toHaveBeenCalled();
  });

  it("is the game's fresh start when a new player's load fails, never the last player's", async () => {
    const load = vi.fn<() => Promise<JsonValue>>(async () => 40);
    const game = setup(load);
    await game.tracked;
    load.mockRejectedValue(new Error("no host"));
    game.change();
    await vi.waitFor(() => expect(game.adopt).toHaveBeenLastCalledWith(-1));
  });

  it("drops a load answered after a newer one was asked for", async () => {
    const answers: ((value: JsonValue) => void)[] = [];
    const first = vi.fn<() => Promise<JsonValue>>(async () => 1);
    const game = setup(first);
    await game.tracked;
    first.mockImplementation(
      () => new Promise((answer) => answers.push(answer)),
    );
    game.change();
    game.change();
    answers[1]?.(7);
    await vi.waitFor(() => expect(game.adopt).toHaveBeenLastCalledWith(7));
    answers[0]?.(99);
    await Promise.resolve();
    await Promise.resolve();
    expect(game.adopt.mock.calls).toEqual([[1], [7]]);
  });

  it("drops a first load answered after the player already changed", async () => {
    const answers: ((value: JsonValue) => void)[] = [];
    const game = setup(() => new Promise((answer) => answers.push(answer)));
    game.change();
    answers[1]?.(8);
    await vi.waitFor(() => expect(game.adopt).toHaveBeenCalledWith(8));
    answers[0]?.(3);
    await game.tracked;
    expect(game.adopt.mock.calls).toEqual([[8]]);
  });
});
