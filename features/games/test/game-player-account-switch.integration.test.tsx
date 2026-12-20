// @vitest-environment jsdom

import { defineShareConfig } from "@frostbite/share";
import type { AccountPort } from "@frostbite/game-sdk/synced-backend";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

import type { ClaimsApi } from "../src/client/claims-api.ts";
import {
  claimAt,
  claimGame,
  fakeApi,
  milestoneId,
  wallet,
} from "./support/claims-ui.tsx";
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
const title = game.milestones[0]?.title ?? "";
const config = defineShareConfig({
  hashtags: [],
  platforms: [
    {
      accent: "#000000",
      id: "x",
      label: "X",
      mark: "X",
      template: "https://x.example/post?text={text}&url={url}",
    },
  ],
});

// Another tab signs out and in as someone else: the header of this page announces nothing, and the page finds out when the game next saves.
function switchingAccount(secondHas: readonly string[] = []) {
  let playerId = first;
  const account: AccountPort = {
    sync: async () => ({
      kind: "synced",
      playerId,
      state: {
        counters: [],
        milestones: (playerId === first ? [] : secondHas).map((id) => ({
          count: 1,
          id,
          unlockedAt: "2026-10-01T00:00:00.000Z",
          verification: "self-reported" as const,
        })),
        progress: {
          savedAt: "2026-10-02T00:00:00.000Z",
          state: { best: 100 },
        },
      },
    }),
  };
  return { account, switchAccount: () => void (playerId = second) };
}

const save = async (target: unknown, best: number, id: string) => {
  send(target, "progress.save", { state: { best } }, id);
  await flush();
  await flush();
};

async function started(
  account: AccountPort,
  extra: Parameters<typeof mount>[1] = {},
) {
  const { reply, target } = await mount(() => account, extra);
  send(target, "ready", { sdkVersion: 1 }, "a");
  send(target, "progress.load", {}, "load");
  await flush();
  return { reply, target };
}
// The answers given to the request a game made with this id.
const answersTo = (reply: { mock: { calls: unknown[][] } }, id: string) =>
  reply.mock.calls.filter(
    ([message]) => (message as { id?: string }).id === id,
  );

describe("the game player when the account changes in another tab", () => {
  it("restarts the game, which carries nothing of the last player into the new one's", async () => {
    const { account, switchAccount } = switchingAccount();
    const { target } = await started(account);
    expect(h.started).toHaveLength(1);
    switchAccount();
    await save(target, 900, "b");
    expect(h.started).toHaveLength(2);
    send(target, "ready", { sdkVersion: 1 }, "c");
    await flush();
    expect(h.started).toHaveLength(2);
  });

  it("does not announce what the new player already had as newly reached", async () => {
    const id = game.milestones[0]?.id ?? "";
    const { account, switchAccount } = switchingAccount([id]);
    const { target } = await started(account);
    switchAccount();
    await save(target, 1, "b");
    expect(h.container.textContent).toContain("1 of 2 reached");
    expect(h.container.textContent).not.toContain(`${title} reached`);
  });

  it("takes back the offer to share the last player's new best", async () => {
    const { account, switchAccount } = switchingAccount();
    const { target } = await started(account, {
      share: config,
      sharesApi: { create: vi.fn() },
    });
    const chip = () =>
      h.container.querySelector(".arcade-stage__bar-end .share-trigger");
    await save(target, 250, "b");
    expect(chip()).not.toBeNull();
    switchAccount();
    await save(target, 250, "c");
    expect(chip()).toBeNull();
  });

  it("drops the last player's claims and asks for the new player's", async () => {
    const { account, switchAccount } = switchingAccount();
    const api = fakeApi({
      list: vi
        .fn()
        .mockResolvedValueOnce({ claims: [claimAt("complete")] })
        .mockResolvedValue({ claims: [] }),
    });
    const { target } = await started(account, {
      claims: { api, wallet },
      game: claimGame,
    });
    expect(h.container.textContent).toContain("Claimed");
    switchAccount();
    await save(target, 1, "b");
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(h.container.textContent).toContain(
      "You have not claimed anything from this game.",
    );
  });
});

// A route that answers only when the test says, so the answer can come after the account changed.
function held<Answer>() {
  const answers: ((answer: Answer) => void)[] = [];
  return {
    answer: (value: Answer) =>
      act(async () => answers.splice(0).forEach((give) => give(value))),
    ask: vi.fn(() => new Promise<Answer>((give) => answers.push(give))),
  };
}

const review = () => h.container.querySelector('[data-testid="claim-review"]');
const nothingClaimed = "You have not claimed anything from this game.";

describe("a game the page has left", () => {
  it("is sent no answer that comes after the page is gone", async () => {
    const start = held<Awaited<ReturnType<ClaimsApi["start"]>>>();
    const { account } = switchingAccount();
    const { reply, target } = await started(account, {
      claims: { api: fakeApi({ start: start.ask }), wallet },
      game: claimGame,
    });
    send(target, "milestones.claim", { id: milestoneId }, "b");
    await flush();
    await act(async () => h.root.render(null));
    await start.answer({
      claim: claimAt("awaiting-signature"),
      resumed: false,
      status: "started",
    });
    await flush();
    expect(answersTo(reply, "b")).toEqual([]);
  });
});

describe("an answer for the last player's claim that comes after the account changed", () => {
  it("does not show a claim that was being started", async () => {
    const start = held<Awaited<ReturnType<ClaimsApi["start"]>>>();
    const { account, switchAccount } = switchingAccount();
    const { reply, target } = await started(account, {
      claims: { api: fakeApi({ start: start.ask }), wallet },
      game: claimGame,
    });
    send(target, "milestones.claim", { id: milestoneId }, "b");
    await flush();
    switchAccount();
    await save(target, 1, "c");
    await start.answer({
      claim: claimAt("awaiting-signature"),
      resumed: false,
      status: "started",
    });
    await flush();
    expect(review()).toBeNull();
    expect(h.container.textContent).toContain(nothingClaimed);
    expect(answersTo(reply, "b")).toEqual([]);
  });

  it("does not show a claim that was being looked at", async () => {
    const refresh = held<Awaited<ReturnType<ClaimsApi["refresh"]>>>();
    const api = fakeApi({
      list: vi
        .fn()
        .mockResolvedValueOnce({ claims: [claimAt("pending")] })
        .mockResolvedValue({ claims: [] }),
      refresh: refresh.ask,
    });
    const { account, switchAccount } = switchingAccount();
    const { target } = await started(account, {
      claims: { api, pollMs: 10, wallet },
      game: claimGame,
    });
    expect(refresh.ask).toHaveBeenCalled();
    switchAccount();
    await save(target, 1, "b");
    await refresh.answer({ claim: claimAt("complete"), status: "ok" });
    await flush();
    expect(h.container.textContent).toContain(nothingClaimed);
  });

  it("does not show a claim that was being signed", async () => {
    const submit = held<Awaited<ReturnType<ClaimsApi["submit"]>>>();
    const api = fakeApi({ submit: submit.ask });
    const { account, switchAccount } = switchingAccount();
    const { target } = await started(account, {
      claims: { api, sign: async (transaction) => transaction, wallet },
      game: claimGame,
    });
    send(target, "milestones.claim", { id: milestoneId }, "b");
    await flush();
    await act(async () => {
      [...h.container.querySelectorAll("button")]
        .find((button) => button.textContent === "Sign with your wallet")
        ?.click();
    });
    expect(submit.ask).toHaveBeenCalledTimes(1);
    switchAccount();
    await save(target, 1, "c");
    await submit.answer({ claim: claimAt("pending"), status: "submitted" });
    await flush();
    expect(h.container.textContent).toContain(nothingClaimed);
  });
});
