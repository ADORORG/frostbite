import { describe, expect, it, vi } from "vitest";

import {
  createLocalBackend,
  type LocalSnapshot,
} from "../src/local-backend.ts";
import {
  createSyncedBackend,
  type AccountPort,
  type AccountSyncResult,
} from "../src/synced-backend.ts";

const at = new Date("2026-10-12T10:00:00.000Z");
const empty: LocalSnapshot = { counters: [], milestones: [], progress: null };
const remoteState: LocalSnapshot = {
  counters: [],
  milestones: [
    {
      id: "ten-taps",
      unlockedAt: "2026-10-01T00:00:00.000Z",
      verification: "self-reported",
      count: 1,
    },
  ],
  progress: { savedAt: "2026-10-02T00:00:00.000Z", state: { taps: 10 } },
};

const accountPlayer = "5b0c1e7a-6d52-4c0f-9a43-7a3e2f1d8b60";

function setup(
  answer: (state: LocalSnapshot) => Promise<AccountSyncResult> = async () => ({
    kind: "synced",
    playerId: accountPlayer,
    state: remoteState,
  }),
) {
  const map = new Map<string, string>();
  const local = createLocalBackend({
    gameId: "g",
    storage: {
      getItem: (k) => map.get(k) ?? null,
      removeItem: (k) => void map.delete(k),
      setItem: (k, v) => void map.set(k, v),
    },
  });
  const sync = vi.fn<AccountPort["sync"]>(answer);
  const statuses: string[] = [];
  const backend = createSyncedBackend({
    local,
    onStatus: (s) => statuses.push(s),
    remote: { sync },
  });
  return { backend, local, statuses, sync };
}

describe("the backend that syncs with the account", () => {
  it("gives the game the merged state before its first read", async () => {
    const { backend, statuses } = setup();
    expect(await backend.loadProgress()).toEqual({ taps: 10 });
    expect(Object.keys(await backend.milestones())).toEqual(["ten-taps"]);
    expect(backend.status()).toBe("account");
    expect(statuses).toEqual(["account"]);
    expect(backend.player().signedIn).toBe(true);
  });

  it("sends what the browser held, to be merged", async () => {
    const map = new Map<string, string>();
    map.set("frostbite:game:g:progress", "5");
    map.set("frostbite:game:g:progress-at", JSON.stringify(at.toISOString()));
    const sync = vi.fn<AccountPort["sync"]>(async () => ({
      kind: "synced",
      playerId: accountPlayer,
      state: empty,
    }));
    createSyncedBackend({
      local: createLocalBackend({
        gameId: "g",
        storage: {
          getItem: (k) => map.get(k) ?? null,
          removeItem: (k) => void map.delete(k),
          setItem: (k, v) => void map.set(k, v),
        },
      }),
      remote: { sync },
    });
    expect(sync).toHaveBeenCalledWith({
      counters: [],
      milestones: [],
      progress: { savedAt: at.toISOString(), state: 5 },
    });
  });

  it("stays local and stops asking once the account says nobody is signed in", async () => {
    const { backend, statuses, sync } = setup(async () => ({
      kind: "signed-out",
    }));
    expect(await backend.loadProgress()).toBeNull();
    await backend.saveProgress({ taps: 1 }, at);
    await backend.unlock("first-five", at, 1);
    await Promise.resolve();
    expect(sync).toHaveBeenCalledTimes(1);
    expect(backend.status()).toBe("local");
    expect(backend.player().signedIn).toBe(false);
    expect(statuses).toEqual([]);
    expect(await backend.loadProgress()).toEqual({ taps: 1 });
  });

  it("sends the whole local state after a save and after an unlock", async () => {
    const { backend, sync } = setup();
    await backend.loadProgress();
    await backend.saveProgress({ taps: 11 }, at);
    // Each change asks who the records belong to (nothing sent), then sends the state.
    await vi.waitFor(() => expect(sync).toHaveBeenCalledTimes(3));
    expect(sync.mock.calls[1]?.[0]).toEqual(empty);
    expect(sync.mock.calls[2]?.[0].progress).toEqual({
      savedAt: at.toISOString(),
      state: { taps: 11 },
    });
    const unlocked = await backend.unlock("first-five", at, 1);
    expect(unlocked).toEqual({
      alreadyUnlocked: false,
      count: 1,
      counted: false,
      unlockedAt: at.toISOString(),
    });
    await vi.waitFor(() => expect(sync).toHaveBeenCalledTimes(5));
    expect(sync.mock.calls[4]?.[0].milestones.map(({ id }) => id)).toEqual([
      "ten-taps",
      "first-five",
    ]);
  });

  it("is pending after a failed sync, keeps the game working, and sends again with the next change", async () => {
    let fail = true;
    const { backend, sync } = setup(async () =>
      fail
        ? { kind: "failed" }
        : { kind: "synced", playerId: accountPlayer, state: remoteState },
    );
    expect(await backend.loadProgress()).toBeNull();
    expect(backend.status()).toBe("pending");
    expect(backend.player().signedIn).toBe(true);
    fail = false;
    await backend.saveProgress({ taps: 2 }, at);
    await vi.waitFor(() => expect(backend.status()).toBe("account"));
    expect(sync).toHaveBeenCalledTimes(2);
    // Sent after the failure, the state was never dropped: the account is sent the local state.
    expect(sync.mock.calls[1]?.[0].progress?.state).toEqual({ taps: 2 });
  });

  it("counts a rejected request and storage that refuses the merge as failed syncs", async () => {
    const rejecting = setup(async () => {
      throw new Error("offline");
    });
    expect(await rejecting.backend.loadProgress()).toBeNull();
    expect(rejecting.backend.status()).toBe("pending");
    const full = createSyncedBackend({
      local: {
        ...createLocalBackend({
          gameId: "g",
          storage: {
            getItem: () => null,
            removeItem: () => undefined,
            setItem: () => undefined,
          },
        }),
        replace: () => {
          throw new Error("quota");
        },
      },
      remote: {
        sync: async () => ({
          kind: "synced",
          playerId: accountPlayer,
          state: remoteState,
        }),
      },
    });
    await full.loadProgress();
    expect(full.status()).toBe("pending");
  });

  it("never has two requests in flight, and ends with the latest state", async () => {
    const releases: (() => void)[] = [];
    let inFlight = 0;
    let peak = 0;
    const { backend, sync } = setup(async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise<void>((release) => releases.push(release));
      inFlight -= 1;
      return { kind: "synced", playerId: accountPlayer, state: empty };
    });
    releases.shift()?.call(undefined);
    await vi.waitFor(() => expect(sync).toHaveBeenCalledTimes(1));
    releases.splice(0).forEach((release) => release());
    await backend.loadProgress();
    await backend.saveProgress({ taps: 1 }, at);
    await backend.saveProgress({ taps: 2 }, at);
    await backend.saveProgress({ taps: 3 }, at);
    await vi.waitFor(() => expect(releases.length).toBe(1));
    releases.splice(0).forEach((release) => release());
    await vi.waitFor(() => expect(releases.length).toBe(1));
    releases.splice(0).forEach((release) => release());
    await vi.waitFor(() => expect(sync).toHaveBeenCalledTimes(3));
    expect(peak).toBe(1);
    expect(sync.mock.calls[2]?.[0].progress?.state).toEqual({ taps: 3 });
  });
});

describe("taking back what the platform verified", () => {
  const verified = {
    count: 1,
    id: "first-win",
    unlockedAt: "2026-10-05T00:00:00.000Z",
    verification: "replay-verified" as const,
  };

  it("syncs once more and takes only the replay-verified milestones into the browser's copy", async () => {
    let answers = 0;
    const { backend, sync } = setup(async () => {
      answers += 1;
      return {
        kind: "synced",
        playerId: accountPlayer,
        state:
          answers === 1
            ? empty
            : {
                counters: [],
                milestones: [...remoteState.milestones, verified],
                progress: remoteState.progress,
              },
      };
    });
    await backend.unlock("local-only", at, 1);
    await backend.refreshVerified?.();
    const held = await backend.milestones();
    expect(held["first-win"]).toEqual({
      count: 1,
      unlockedAt: verified.unlockedAt,
      verification: "replay-verified",
    });
    // The reported milestone the account also holds, and the game's own progress, are not brought in by this sync.
    expect(held["ten-taps"]).toBeUndefined();
    expect(await backend.loadProgress()).toBeNull();
    expect(held["local-only"]).toMatchObject({ verification: "self-reported" });
    expect(sync.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("changes nothing when nobody is signed in", async () => {
    const { backend, sync } = setup(async () => ({ kind: "signed-out" }));
    await backend.refreshVerified?.();
    expect(await backend.milestones()).toEqual({});
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it("leaves the browser's copy alone when the account cannot be reached, and says the account is behind", async () => {
    let answers = 0;
    const { backend, statuses } = setup(async () => {
      answers += 1;
      return answers === 1
        ? { kind: "synced", playerId: accountPlayer, state: empty }
        : { kind: "failed" };
    });
    await backend.refreshVerified?.();
    expect(await backend.milestones()).toEqual({});
    expect(statuses.at(-1)).toBe("pending");
  });
});
