// @vitest-environment jsdom
import { defaultSound } from "@frostbite/game-sdk/audio/settings";
import { GameHostError } from "@frostbite/game-sdk/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const host = vi.hoisted(() => ({
  list: vi.fn(),
  load: vi.fn(),
  on: vi.fn(),
  ready: vi.fn(),
  save: vi.fn(),
  send: vi.fn(),
  start: vi.fn(),
}));
vi.mock("@frostbite/game-sdk/client", async (original) => ({
  ...(await original<typeof import("@frostbite/game-sdk/client")>()),
  createGameClient: () => ({
    milestones: { list: host.list },
    on: host.on,
    progress: { load: host.load, save: host.save },
    ready: host.ready,
  }),
}));
vi.mock("@frostbite/game-sdk/play", () => ({
  connectToPlatform: async () => ({
    report: vi.fn(),
    runs: { start: host.start },
  }),
  sendRun: host.send,
}));

const { createPlatform } = await import("../src/platform.ts");
const { words } = await import("../src/words.ts");

beforeEach(() => {
  vi.clearAllMocks();
  host.ready.mockResolvedValue(undefined);
  host.load.mockResolvedValue({ best: 12, sound: defaultSound });
  host.save.mockResolvedValue(undefined);
  host.list.mockResolvedValue([
    { id: "first-crystal", status: "unlocked", title: "First light" },
    { id: "first-key", status: "locked", title: "Key catch" },
  ]);
  host.start.mockResolvedValue({ runId: "run-9", seed: 77, status: "started" });
});

// Every `player.changed` handler the page gave the client, called together. The mock records them untyped; one that reads nothing is
// called with nothing.
const changePlayer = (): (() => void) => {
  const handlers = host.on.mock.calls
    .filter(([name]) => name === "player.changed")
    .map(([, handler]) => handler as () => void);
  return () => handlers.forEach((handler) => handler());
};

describe("what the page asks of the platform", () => {
  it("connects, keeps the best and the sound, runs on the platform's seed and sends the run", async () => {
    const platform = createPlatform();
    const adopted = vi.fn();
    const marked = vi.fn();
    expect(await platform.connect(adopted, marked)).toBe(words.connected);
    expect(adopted).toHaveBeenCalledWith({ best: 12, sound: defaultSound });
    expect(platform.best()).toBe(12);
    expect(platform.titleOf("first-crystal")).toBe("First light");
    expect(platform.titleOf("first-egg")).toBe("Egg in hand");
    expect(platform.titleOf("nothing")).toBe("nothing");
    expect(marked).toHaveBeenCalledExactlyOnceWith(["first-crystal"]);
    expect(await platform.start()).toBe(77);
    expect(platform.settle(40)).toBe(true);
    expect(platform.settle(3)).toBe(false);
    expect(host.save).toHaveBeenLastCalledWith({
      best: 40,
      sound: defaultSound,
    });
    platform.keepSound({ ...defaultSound, music: false });
    expect(host.save).toHaveBeenLastCalledWith({
      best: 40,
      sound: { ...defaultSound, music: false },
    });
    platform.report("first-crystal");
    await platform.send({ claims: [] } as never);
    expect(host.send).toHaveBeenCalledWith(expect.anything(), "run-9", {
      claims: [],
    });
  });

  it("says what the platform said when it refuses, and plays on a seed of its own with no run to give", async () => {
    host.load.mockRejectedValue(new GameHostError("unavailable", "down"));
    host.start.mockResolvedValue({
      reason: "not-supported",
      status: "unavailable",
    });
    const platform = createPlatform();
    const marked = vi.fn();
    expect(await platform.connect(vi.fn(), marked)).toBe(
      "The platform said: unavailable",
    );
    expect(marked).not.toHaveBeenCalled();
    const seed = await platform.start();
    expect(Number.isInteger(seed)).toBe(true);
    host.ready.mockRejectedValue(new Error("no frame"));
    host.save.mockRejectedValue(new Error("full"));
    const lonely = createPlatform();
    expect(await lonely.connect(vi.fn(), vi.fn())).toBe(words.offline);
    expect(lonely.settle(1)).toBe(true);
  });

  it("takes the new player's best and sound at a change of player, and never keeps the last player's", async () => {
    const platform = createPlatform();
    const adopted = vi.fn();
    await platform.connect(adopted, vi.fn());
    const changed = changePlayer();
    host.load.mockResolvedValue({
      best: 3,
      sound: { ...defaultSound, music: false },
    });
    changed();
    await vi.waitFor(() => expect(platform.best()).toBe(3));
    expect(adopted).toHaveBeenLastCalledWith({
      best: 3,
      sound: { ...defaultSound, music: false },
    });
    host.load.mockRejectedValue(new Error("no host"));
    changed();
    await vi.waitFor(() => expect(platform.best()).toBe(0));
    platform.keepSound(defaultSound);
    expect(host.save).toHaveBeenLastCalledWith({
      best: 0,
      sound: defaultSound,
    });
  });

  it("lists the new player's milestones at a change of player, none when it cannot, and drops a list answered late", async () => {
    const platform = createPlatform();
    const marked = vi.fn();
    await platform.connect(vi.fn(), marked);
    const changed = changePlayer();
    host.list.mockResolvedValue([
      { id: "first-key", status: "unlocked", title: "Key catch" },
    ]);
    changed();
    await vi.waitFor(() =>
      expect(marked).toHaveBeenLastCalledWith(["first-key"]),
    );
    host.list.mockRejectedValue(new Error("no list"));
    changed();
    await vi.waitFor(() => expect(marked).toHaveBeenLastCalledWith([]));
    // The second player's list is still out when a third arrives: only the third's is counted.
    marked.mockClear();
    let answer: (list: unknown) => void = () => undefined;
    host.list.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    host.list.mockResolvedValue([]);
    changed();
    changed();
    await vi.waitFor(() => expect(marked).toHaveBeenCalled());
    answer([{ id: "first-egg", status: "unlocked", title: "Egg in hand" }]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(marked.mock.calls).toEqual([[[]]]);
  });
});
