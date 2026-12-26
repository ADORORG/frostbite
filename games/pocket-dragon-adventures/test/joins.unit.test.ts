// @vitest-environment jsdom
import type { Badges } from "@frostbite/game-sdk/badges";
import {
  type createGameClient,
  GameHostError,
} from "@frostbite/game-sdk/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("@frostbite/game-sdk/play", () => ({
  connectToPlatform: () => Promise.resolve(null),
}));

const { listEarned } = await import("../src/page/badges.ts");
const { joinPlatform } = await import("../src/page/connect.ts");
const { joinHands } = await import("../src/page/hands.ts");
const { startPlay } = await import("../src/page/run.ts");

// Joining the platform (and playing on without it), the list of what was earned, and the player's hands joined to the run: each move
// reaching the run only while it is being played, with its sound.
type Client = ReturnType<typeof createGameClient>;
const clientThat = (ready: () => Promise<void>): Client =>
  ({
    milestones: { list: () => Promise.resolve([]) },
    progress: { load: () => Promise.resolve(null) },
    ready,
  }) as unknown as Client;
const badges = { collect: vi.fn() } as unknown as Badges;

describe("joining the platform", () => {
  it("says how it went, and plays on where the platform cannot be reached", async () => {
    const joined = await joinPlatform(
      clientThat(() => Promise.resolve()),
      badges,
    );
    expect(joined.message).toBe("Connected.");
    expect(joined.play).toBeNull();
    const refused = await joinPlatform(
      clientThat(() =>
        Promise.reject(new GameHostError("not_ready", "not yet")),
      ),
      badges,
    );
    expect(refused.message).toBe("The platform said: not_ready");
    const lost = await joinPlatform(
      clientThat(() => Promise.reject(new Error("gone"))),
      badges,
    );
    expect(lost.message).toMatch(/You can still play/u);
    expect(lost.progress.best).toBe(0);
  });

  it("lists what was earned by its titles", () => {
    const list = document.createElement("ul");
    listEarned(list, ["a", "b"], new Map([["a", "First"]]));
    expect([...list.children].map((item) => item.textContent)).toEqual([
      "First",
      "b",
    ]);
  });
});

describe("the player's hands", () => {
  it("reach the run only while it is played, each with its sound", () => {
    const play = startPlay({ onEarned: vi.fn(), onNews: vi.fn(), seed: 3 });
    // (Its seed goes into the seals of the cards won in it, and is told without ending the run, as asking for the record would.)
    expect(play.seed).toBe(3);
    expect(play.state().ended).toBe(false);
    const sfx = vi.fn();
    let playing = false;
    const hands = joinHands({
      current: () => play,
      end: vi.fn(),
      forward: () => ({ x: 0, z: -1 }),
      pause: vi.fn(),
      playing: () => playing,
      running: () => playing,
      sfx,
      start: vi.fn(),
    });
    hands.hop();
    hands.roll();
    hands.fire(true);
    hands.act();
    hands.drink();
    hands.nova();
    hands.steer({ x: 1, y: 0 }, false);
    expect(sfx).not.toHaveBeenCalled();
    playing = true;
    hands.hop();
    hands.roll();
    hands.fire(true);
    hands.fire(false);
    hands.act();
    hands.drink();
    hands.nova();
    hands.steer({ x: 0, y: 1 }, true);
    hands.steer(null, false);
    expect(sfx.mock.calls.map(([effect]) => effect)).toEqual([
      "hop",
      "roll",
      "fire",
    ]);
    expect(hands.running()).toBe(true);
  });
});
