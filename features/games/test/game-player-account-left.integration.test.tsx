// @vitest-environment jsdom

import { announceSessionChange } from "@frostbite/client-react";
import type {
  AccountPort,
  AccountSyncResult,
} from "@frostbite/game-sdk/synced-backend";
import { act } from "react";
import { describe, expect, it } from "vitest";

import {
  flush,
  game,
  harness as h,
  mount,
  registerHarness,
  send,
} from "./support/player-harness.tsx";

registerHarness();

const first = "5b0c1e7a-6d52-4c0f-9a43-7a3e2f1d8b60";
const second = "9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const [one] = game.milestones;

const synced = (
  playerId: string,
  ids: readonly string[],
): AccountSyncResult => ({
  kind: "synced",
  playerId,
  state: {
    counters: [],
    milestones: ids.map((id) => ({
      count: 1,
      id,
      unlockedAt: "2026-10-01T00:00:00.000Z",
      verification: "self-reported" as const,
    })),
    progress: null,
  },
});

// An answer the test gives when it chooses.
function later() {
  let give: (answer: AccountSyncResult) => void = () => undefined;
  const promise = new Promise<AccountSyncResult>((resolve) => {
    give = resolve;
  });
  return {
    give: (answer: AccountSyncResult) => act(async () => give(answer)),
    promise,
  };
}

const sent = (reply: { mock: { calls: unknown[][] } }) =>
  reply.mock.calls.map(
    ([message]) => message as { event?: string; id?: string },
  );

// Player one has a game running; then the account is someone else's (another tab), which the next save finds out. The first request after
// the switch asks whose the records are; `onSend` answers the one after it, the old session's own send.
async function switching(
  onSend: (target: Window) => Promise<AccountSyncResult>,
) {
  let switched = false;
  let asked = 0;
  let frame: Window | null = null;
  const account: AccountPort = {
    sync: async () => {
      if (!switched) return synced(first, []);
      asked += 1;
      if (asked === 2 && frame !== null) return onSend(frame);
      return synced(second, []);
    },
  };
  const { reply, target } = await mount(() => account);
  frame = target;
  send(target, "ready", { sdkVersion: 1 }, "a");
  send(target, "progress.load", {}, "load");
  await flush();
  switched = true;
  send(target, "progress.save", { state: { best: 1 } }, "save");
  await flush();
  return { reply, target };
}

describe("an account left while its game runs", () => {
  it("is cut off at once: what the old game says while the next player's records arrive is not taken", async () => {
    const { reply } = await switching(async (target) => {
      send(target, "progress.save", { state: { best: 900 } }, "late");
      return synced(second, []);
    });
    expect(sent(reply).filter(({ id }) => id === "late")).toEqual([]);
    expect(h.started).toHaveLength(2);
  });

  it.each([
    ["succeeds", synced(second, [])],
    ["fails", { kind: "failed" as const }],
  ])(
    "leaves the next game alone when the old session's send %s late",
    async (_name, answer) => {
      const old = later();
      const { reply, target } = await switching(() => old.promise);
      send(target, "ready", { sdkVersion: 1 }, "b");
      await flush();
      await old.give(answer);
      await flush();
      expect(sent(reply).filter(({ event }) => event !== undefined)).toEqual(
        [],
      );
      expect(h.container.textContent).toContain(
        "Your progress is saved to your account and kept in this browser.",
      );
    },
  );

  it.each([
    ["signed out", { kind: "signed-out" as const }],
    ["gave way to another", synced(second, [])],
  ])(
    "shows nothing of it, while the next player's records are on their way, when it %s",
    async (_name, answer) => {
      let left = false;
      let asked = 0;
      // After the account is left only the question that finds it out is answered; every send is held back.
      const held = later();
      const account: AccountPort = {
        sync: async (state) => {
          if (!left) {
            const mine = synced(
              first,
              state.milestones.map(({ id }) => id),
            );
            return mine.kind === "synced"
              ? { ...mine, state }
              : { kind: "failed" };
          }
          asked += 1;
          return asked === 1 ? answer : held.promise;
        },
      };
      // One more milestone, counted toward a target, so that a total of the left account's is on the page too.
      const counted = {
        claimPolicy: "once" as const,
        criteria: "Win ten times.",
        description: "Ten wins.",
        id: "ten-wins",
        target: 10,
        title: "Ten wins",
      };
      const { target } = await mount(() => account, {
        game: { ...game, milestones: [...game.milestones, counted] },
      });
      const shown = () => h.container.textContent ?? "";
      send(target, "ready", { sdkVersion: 1 }, "a");
      await flush();
      send(target, "milestones.unlock", { id: one?.id }, "u");
      await flush();
      expect(shown()).toContain(`${one?.title ?? ""} reached`);
      expect(shown()).toContain("1 of 3 reached");
      expect(shown()).toContain("Connected to the platform");
      send(target, "milestones.progress", { current: 7, id: "ten-wins" }, "p");
      await flush();
      expect(shown()).toMatch(/7\s*(of|\/)\s*10/u);
      left = true;
      await act(async () => announceSessionChange());
      await flush();
      expect(shown()).not.toContain(`${one?.title ?? ""} reached`);
      expect(shown()).toContain("0 of 3 reached");
      expect(shown()).not.toMatch(/7\s*(of|\/)\s*10/u);
      expect(shown()).toContain("Connecting");
      expect(shown()).not.toContain("saved to your account");
    },
  );
});
