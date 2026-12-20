import { describe, expect, it, vi } from "vitest";

import {
  createLocalBackend,
  type LocalSnapshot,
} from "../src/local-backend.ts";
import type { PlayerIdentity } from "../src/protocol.ts";
import {
  createSyncedBackend,
  type AccountPort,
  type AccountSyncResult,
} from "../src/synced-backend.ts";

const at = new Date("2026-10-12T10:00:00.000Z");
const empty: LocalSnapshot = { counters: [], milestones: [], progress: null };
const first = "5b0c1e7a-6d52-4c0f-9a43-7a3e2f1d8b60";
const second = "9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const browser = "11111111-2222-4333-8444-555555555555";

const earned = (id: string): LocalSnapshot => ({
  ...empty,
  milestones: [
    {
      count: 1,
      id,
      unlockedAt: at.toISOString(),
      verification: "self-reported",
    },
  ],
});

// A browser whose account answers from a queue of replies, and the identities the game would be told of.
function setup(
  replies: (AccountSyncResult | Error)[],
  // The account the browser's records already belong to when the page opens.
  owner?: string,
) {
  const map = new Map<string, string>();
  const local = createLocalBackend({
    gameId: "g",
    newId: () => browser,
    storage: {
      getItem: (k) => map.get(k) ?? null,
      removeItem: (k) => void map.delete(k),
      setItem: (k, v) => void map.set(k, v),
    },
  });
  if (owner !== undefined) local.setOwner(owner);
  const sync = vi.fn<AccountPort["sync"]>(async () => {
    const next = replies.shift() ?? { kind: "failed" as const };
    if (next instanceof Error) throw next;
    return next;
  });
  const told: PlayerIdentity[] = [];
  // The records the browser held each time the page was told an account was left.
  const left: LocalSnapshot[] = [];
  const backend = createSyncedBackend({
    local,
    onIdentity: (identity) => told.push(identity),
    onLeft: () => left.push(local.snapshot()),
    remote: { sync },
  });
  return { backend, local, sync, told, left };
}

const synced = (playerId: string, state: LocalSnapshot): AccountSyncResult => ({
  kind: "synced",
  playerId,
  state,
});

describe("a player who signs out while the game runs", () => {
  it("is told the player is the browser's again, and the account's records are gone", async () => {
    const { backend, told } = setup([
      synced(first, earned("from-account")),
      { kind: "signed-out" },
    ]);
    expect(Object.keys(await backend.milestones())).toEqual(["from-account"]);
    expect(told).toEqual([{ id: first, kind: "account" }]);
    await backend.saveProgress({ taps: 1 }, at);
    await vi.waitFor(() => expect(told).toHaveLength(2));
    expect(told[1]).toEqual({ id: browser, kind: "local" });
    expect(await backend.milestones()).toEqual({});
    expect(await backend.identity()).toEqual({ id: browser, kind: "local" });
    expect(backend.player().signedIn).toBe(false);
  });

  it("still ends signed out, and the game keeps working, when the browser cannot make its own id", async () => {
    const map = new Map<string, string>();
    const local = createLocalBackend({
      gameId: "g",
      storage: {
        getItem: (k) => map.get(k) ?? null,
        removeItem: (k) => void map.delete(k),
        setItem: (k, v) => {
          if (k.endsWith("player-id")) throw new Error("storage is full");
          map.set(k, v);
        },
      },
    });
    const replies = [
      synced(first, earned("from-account")),
      { kind: "signed-out" as const },
    ];
    const told: PlayerIdentity[] = [];
    const backend = createSyncedBackend({
      local,
      onIdentity: (identity) => told.push(identity),
      onStatus: () => undefined,
      remote: { sync: async () => replies.shift() ?? { kind: "failed" } },
    });
    await backend.milestones();
    await backend.saveProgress({ taps: 1 }, at);
    await vi.waitFor(() => expect(backend.player().signedIn).toBe(false));
    expect(told).toEqual([{ id: first, kind: "account" }]);
    expect(await backend.milestones()).toEqual({});
  });

  it("is not told anything when nobody was ever signed in", async () => {
    const { backend, told } = setup([{ kind: "signed-out" }]);
    await backend.saveProgress({ taps: 1 }, at);
    await backend.identity();
    expect(told).toEqual([]);
  });
});

describe("an account that changes while the game runs", () => {
  it("never receives the records of the account before it, and is told who the player is", async () => {
    const { backend, sync, told } = setup([
      synced(first, earned("first-only")),
      synced(second, empty),
      synced(second, earned("second-only")),
    ]);
    await backend.milestones();
    await backend.unlock("later", at, 1);
    await vi.waitFor(() => expect(told).toHaveLength(2));
    expect(told[1]).toEqual({ id: second, kind: "account" });
    for (const [sent] of sync.mock.calls.slice(1))
      expect(sent.milestones.map(({ id }) => id)).not.toContain("first-only");
    expect(Object.keys(await backend.milestones())).toEqual(["second-only"]);
  });
});

describe("a switch of account whose first send fails", () => {
  it("still brings the new account's records into the browser when a later send succeeds", async () => {
    const { backend, told } = setup([
      synced(first, earned("first-only")),
      synced(second, empty),
      { kind: "failed" },
      synced(second, earned("second-only")),
    ]);
    await backend.milestones();
    await backend.unlock("later", at, 1);
    await vi.waitFor(() => expect(backend.status()).toBe("pending"));
    await backend.unlock("again", at, 1);
    await vi.waitFor(() => expect(backend.status()).toBe("account"));
    expect(told.at(-1)).toEqual({ id: second, kind: "account" });
    expect(Object.keys(await backend.milestones())).toContain("second-only");
  });
});

describe("an account that cannot be asked who the records belong to", () => {
  it.each([
    ["is down", { kind: "failed" as const }],
    ["rejects the request", new Error("network")],
  ])("is pending and sends nothing when it %s", async (_name, answer) => {
    const { backend, sync } = setup([
      synced(first, earned("from-account")),
      answer,
      // The next change asks again, and is sent.
      synced(first, earned("from-account")),
      synced(first, earned("from-account")),
    ]);
    await backend.milestones();
    await backend.unlock("later", at, 1);
    await vi.waitFor(() => expect(backend.status()).toBe("pending"));
    // The first reconcile, then the probe that failed: the state was never sent.
    expect(sync).toHaveBeenCalledTimes(2);
    expect(sync.mock.calls[1]?.[0]).toEqual(empty);
    await backend.unlock("again", at, 1);
    await vi.waitFor(() => expect(backend.status()).toBe("account"));
  });
});

describe("asking again at once, when the page says the session changed", () => {
  it("tells the game of a sign-out without waiting for a save", async () => {
    const { backend, told } = setup([
      synced(first, earned("from-account")),
      { kind: "signed-out" },
    ]);
    await backend.milestones();
    await backend.recheck();
    expect(told.at(-1)).toEqual({ id: browser, kind: "local" });
    expect(await backend.milestones()).toEqual({});
    expect(backend.player().signedIn).toBe(false);
  });

  it("picks up a sign-in made after the game found nobody signed in", async () => {
    const { backend, told } = setup([
      { kind: "signed-out" },
      synced(first, earned("from-account")),
    ]);
    await backend.milestones();
    expect(backend.player().signedIn).toBe(false);
    await backend.recheck();
    expect(told).toEqual([{ id: first, kind: "account" }]);
    expect(Object.keys(await backend.milestones())).toEqual(["from-account"]);
    expect(backend.player().signedIn).toBe(true);
  });

  it("changes nothing, and tells nobody, when nobody was and nobody is signed in", async () => {
    const { backend, told } = setup([
      { kind: "signed-out" },
      { kind: "signed-out" },
    ]);
    await backend.milestones();
    await backend.recheck();
    expect(told).toEqual([]);
    expect(backend.status()).toBe("local");
  });
});

describe("leaving an account the game may hold records of", () => {
  it.each([
    ["signs out", [{ kind: "signed-out" as const }]],
    [
      "gives way to another",
      [synced(second, empty), synced(second, earned("second-only"))],
    ],
  ])(
    "is told once, with nothing of anyone's in the browser yet, when the account %s",
    async (_name, then) => {
      const { backend, left } = setup([
        synced(first, earned("first-only")),
        ...then,
      ]);
      await backend.milestones();
      expect(left).toEqual([]);
      await backend.recheck();
      expect(left).toEqual([empty]);
    },
  );

  it.each([
    ["signed out", [{ kind: "signed-out" as const }]],
    ["another account", [synced(second, empty), synced(second, empty)]],
  ])(
    "is not told at the first reconcile, before the game has read anything, when it finds %s",
    async (_name, replies) => {
      const { backend, left, local } = setup(replies, first);
      await backend.milestones();
      expect(local.owner()).not.toBe(first);
      expect(left).toEqual([]);
    },
  );

  it("is not told of a sign-in, nor of staying signed out", async () => {
    const { backend, left } = setup([
      { kind: "signed-out" },
      { kind: "signed-out" },
      synced(first, earned("from-account")),
    ]);
    await backend.milestones();
    await backend.recheck();
    await backend.recheck();
    expect(backend.player().signedIn).toBe(true);
    expect(left).toEqual([]);
  });
});
