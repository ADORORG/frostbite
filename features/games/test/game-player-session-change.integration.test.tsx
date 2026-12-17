// @vitest-environment jsdom

import { announceSessionChange } from "@frostbite/client-react";
import type { AccountPort } from "@frostbite/game-sdk/synced-backend";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  flush,
  game,
  harness,
  mount,
  registerHarness,
  send,
} from "./support/player-harness.tsx";

registerHarness();

const playerId = "5b0c1e7a-6d52-4c0f-9a43-7a3e2f1d8b60";
const earned = {
  counters: [],
  milestones: [
    {
      count: 1,
      id: game.milestones[0]?.id ?? "",
      unlockedAt: "2026-10-01T00:00:00.000Z",
      verification: "self-reported",
    },
  ],
  progress: null,
} as const;

// What the page posted to the frame: the mock keeps it untyped, and only the two fields read here are named.
const events = (reply: { mock: { calls: unknown[][] } }) =>
  reply.mock.calls
    .map(([message]) => message as { data?: unknown; event?: string })
    .filter(({ event }) => event === "player.changed")
    .map(({ data }) => data);

// The header says the session changed, as it does after the player signs out.
const sessionChanged = async () => {
  await act(async () => announceSessionChange());
  await flush();
};

describe("the game player when the session changes under it", () => {
  it("tells the game at once that the player signed out, without waiting for a save", async () => {
    let signedIn = true;
    const sync = vi.fn<AccountPort["sync"]>(async () =>
      signedIn
        ? { kind: "synced", playerId, state: earned }
        : { kind: "signed-out" },
    );
    const { reply, target } = await mount(() => ({ sync }));
    send(target, "ready", { sdkVersion: 1 }, "a");
    await flush();
    expect(events(reply)).toEqual([]);
    signedIn = false;
    await sessionChanged();
    expect(events(reply)).toEqual([
      { id: expect.stringMatching(/^[A-Za-z0-9-]{8,64}$/), kind: "local" },
    ]);
  });

  it("picks up a sign-in made after the page opened signed out", async () => {
    let signedIn = false;
    const sync = vi.fn<AccountPort["sync"]>(async () =>
      signedIn
        ? { kind: "synced", playerId, state: earned }
        : { kind: "signed-out" },
    );
    const { reply, target } = await mount(() => ({ sync }));
    send(target, "ready", { sdkVersion: 1 }, "a");
    await flush();
    signedIn = true;
    await sessionChanged();
    expect(events(reply)).toEqual([{ id: playerId, kind: "account" }]);
  });

  it("picks up a sign-in made in another tab when the player returns to this one", async () => {
    let signedIn = false;
    const sync = vi.fn<AccountPort["sync"]>(async () =>
      signedIn
        ? { kind: "synced", playerId, state: earned }
        : { kind: "signed-out" },
    );
    const { reply, target } = await mount(() => ({ sync }));
    send(target, "ready", { sdkVersion: 1 }, "a");
    await flush();
    signedIn = true;
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await flush();
    expect(events(reply)).toEqual([{ id: playerId, kind: "account" }]);
  });

  it("does not announce the milestones a player signing in already had as newly reached", async () => {
    let signedIn = false;
    const sync = vi.fn<AccountPort["sync"]>(async () =>
      signedIn
        ? { kind: "synced", playerId, state: earned }
        : { kind: "signed-out" },
    );
    await mount(() => ({ sync }));
    await flush();
    signedIn = true;
    await sessionChanged();
    const title = game.milestones[0]?.title ?? "";
    expect(harness.container.textContent).not.toContain(`${title} reached`);
    // The dock still shows the milestone as the account's.
    expect(harness.container.textContent).toContain("1 of 2 reached");
  });

  it("tells the game nothing when the session did not really change", async () => {
    const sync = vi.fn<AccountPort["sync"]>(async () => ({
      kind: "signed-out",
    }));
    const { reply, target } = await mount(() => ({ sync }));
    send(target, "ready", { sdkVersion: 1 }, "a");
    await flush();
    await sessionChanged();
    expect(events(reply)).toEqual([]);
  });

  it("stops listening when the page goes away", async () => {
    const sync = vi.fn<AccountPort["sync"]>(async () => ({
      kind: "signed-out",
    }));
    await mount(() => ({ sync }));
    await flush();
    const before = sync.mock.calls.length;
    await act(async () => harness.root.render(null));
    await sessionChanged();
    expect(sync.mock.calls.length).toBe(before);
  });
});
