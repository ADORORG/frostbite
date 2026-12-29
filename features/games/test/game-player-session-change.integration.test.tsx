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
  it("restarts the game at once when the player signs out, so nothing the game holds is saved for the next one", async () => {
    let signedIn = true;
    const sync = vi.fn<AccountPort["sync"]>(async () =>
      signedIn
        ? { kind: "synced", playerId, state: earned }
        : { kind: "signed-out" },
    );
    const { reply, target } = await mount(() => ({ sync }));
    send(target, "ready", { sdkVersion: 1 }, "a");
    await flush();
    expect(harness.started).toHaveLength(1);
    expect(harness.container.textContent).toContain("saved to your account");
    signedIn = false;
    await sessionChanged();
    expect(harness.started).toHaveLength(2);
    expect(harness.started[1]).toBe(harness.started[0]);
    // The game that was running is told nothing: it is gone.
    expect(events(reply)).toEqual([]);
    expect(harness.container.textContent).not.toContain(
      "saved to your account",
    );
    expect(harness.container.textContent).toContain("0 of 2 reached");
    // What the old page still says is refused; the game started in its place is this browser's player.
    reply.mockClear();
    send(target, "progress.save", { state: { best: 900 } }, "old");
    send(target, "ready", { sdkVersion: 1 }, "b");
    send(target, "player.identity", {}, "c");
    send(target, "progress.load", {}, "d");
    await flush();
    const answers = reply.mock.calls.map(([message]) => message);
    expect(answers).toContainEqual(
      expect.objectContaining({ id: "old", ok: false }),
    );
    expect(answers).toContainEqual(
      expect.objectContaining({
        id: "c",
        result: expect.objectContaining({ kind: "local" }),
      }),
    );
    expect(answers).toContainEqual(
      expect.objectContaining({ id: "d", result: { state: null } }),
    );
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
    // Signing in leaves no account, so the game that is running carries on.
    expect(harness.started).toHaveLength(1);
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
