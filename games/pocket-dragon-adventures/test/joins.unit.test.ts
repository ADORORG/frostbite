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
const { joinPlatform, makeView } = await import("../src/page/connect.ts");
const { joinHands } = await import("../src/page/hands.ts");
const { startPlay } = await import("../src/page/run.ts");

// Joining the platform (and playing on without it), the list of what was earned, and the player's hands joined to the run: each move
// reaching the run only while it is being played, with its sound.
type Client = ReturnType<typeof createGameClient>;
const clientThat = (
  ready: () => Promise<void>,
  list: () => Promise<unknown[]> = () => Promise.resolve([]),
) => {
  const changed: (() => void)[] = [];
  const client = {
    milestones: { list },
    on: (_: string, handler: () => void) => void changed.push(handler),
    progress: { load: () => Promise.resolve(null) },
    ready,
  } as unknown as Client;
  return { change: () => changed.forEach((handler) => handler()), client };
};
const badges = { collect: vi.fn(), reset: vi.fn() } as unknown as Badges;
const parts = () => ({
  cards: { adopt: vi.fn() },
  keeping: { adopt: vi.fn(), proven: vi.fn() },
  named: vi.fn(),
  redraw: vi.fn(),
});
const hatched = [{ id: "hatched", status: "unlocked", title: "Hatched!" }];

describe("joining the platform", () => {
  it("says how it went, and plays on where the platform cannot be reached", async () => {
    const joined = await joinPlatform(
      clientThat(() => Promise.resolve()).client,
      badges,
      parts(),
    );
    expect(joined.message).toBe("Connected.");
    expect(joined.play).toBeNull();
    const refused = await joinPlatform(
      clientThat(() =>
        Promise.reject(new GameHostError("not_ready", "not yet")),
      ).client,
      badges,
      parts(),
    );
    expect(refused.message).toBe("The platform said: not_ready");
    const page = parts();
    const lost = await joinPlatform(
      clientThat(() => Promise.reject(new Error("gone"))).client,
      badges,
      page,
    );
    expect(lost.message).toMatch(/You can still play/u);
    expect(page.keeping.adopt).not.toHaveBeenCalled();
  });

  it("asks again at a change of player, and drops a list answered late", async () => {
    let answer: (list: unknown[]) => void = () => undefined;
    const list = vi.fn(() => Promise.resolve<unknown[]>(hatched));
    const { change, client } = clientThat(() => Promise.resolve(), list);
    const page = parts();
    await joinPlatform(client, badges, page);
    expect(page.keeping.proven).toHaveBeenLastCalledWith(true);
    expect(page.cards.adopt).toHaveBeenCalledExactlyOnceWith([]);
    // The second player's list is still out when a third arrives: only the third's is counted.
    page.keeping.proven.mockClear();
    list.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    list.mockResolvedValue([]);
    change();
    change();
    await new Promise((resolve) => setTimeout(resolve, 0));
    answer(hatched);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(page.keeping.proven.mock.calls).toEqual([[false]]);
    expect(badges.reset).toHaveBeenCalledExactlyOnceWith([]);
  });

  it("makes the view and the first screen over it, and says whether it is three-dimensional", async () => {
    for (const deep of [true, false]) {
      const made = vi.fn();
      const lobbyReady = vi.fn(() => true);
      const screen = { build: () => deep, lobbyReady };
      expect(await makeView(screen, { made }, () => 5)).toBe(deep);
      expect(made).toHaveBeenCalledExactlyOnceWith(deep, 5);
      expect(lobbyReady.mock.calls.length > 0).toBe(deep);
    }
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
