import { describe, expect, it, vi } from "vitest";

import { freshProgress } from "../src/progress.ts";
import { followSavedProgress } from "../src/page/saved-progress.ts";

const saved = (score: number) => ({
  best: { quest: score },
  fame: [],
  plasma: 3,
  unlocked: 2,
  won: false,
});

// The game's client as far as the page uses it: the handler it registered, and what the platform holds for the player.
function setup(load: () => Promise<unknown>) {
  let handler: () => void = () => undefined;
  const changed = vi.fn();
  followSavedProgress(
    {
      on: (_name: string, added: () => void) => {
        handler = added;
        return () => undefined;
      },
      progress: { load, save: async () => undefined },
    } as never,
    changed,
  );
  return { change: () => handler(), changed };
}

describe("the progress that follows the player", () => {
  it("is loaded for the new player at a change of player", async () => {
    const game = setup(async () => saved(40));
    game.change();
    await vi.waitFor(() => expect(game.changed).toHaveBeenCalledOnce());
    expect(game.changed.mock.calls[0]?.[0]).toMatchObject({
      best: { quest: 40 },
      plasma: 3,
      unlocked: 2,
    });
  });

  it("starts fresh for a player with nothing saved, and when the load fails", async () => {
    const none = setup(async () => null);
    none.change();
    await vi.waitFor(() =>
      expect(none.changed).toHaveBeenCalledWith(freshProgress),
    );
    const broken = setup(async () => {
      throw new Error("no host");
    });
    broken.change();
    await vi.waitFor(() =>
      expect(broken.changed).toHaveBeenCalledWith(freshProgress),
    );
  });

  it("drops a load answered after a further change of player", async () => {
    const answers: ((value: unknown) => void)[] = [];
    const game = setup(() => new Promise((answer) => answers.push(answer)));
    game.change();
    game.change();
    answers[1]?.(saved(7));
    await vi.waitFor(() => expect(game.changed).toHaveBeenCalledOnce());
    answers[0]?.(saved(99));
    await Promise.resolve();
    await Promise.resolve();
    expect(game.changed).toHaveBeenCalledOnce();
    expect(game.changed.mock.calls[0]?.[0]).toMatchObject({
      best: { quest: 7 },
    });
  });
});
