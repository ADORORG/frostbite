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
  rerender,
  send,
} from "./support/player-harness.tsx";

registerHarness();

// What the server renders again (after a sign-out, say) is equal to what it rendered before, in new objects.
const again = () => ({
  id: game.id,
  milestones: game.milestones.map((milestone) => ({ ...milestone })),
});

describe("the game player when the page is rendered again", () => {
  it("leaves the running game alone, and restarts it once only when the account is left", async () => {
    let signedIn = true;
    const sync = vi.fn<AccountPort["sync"]>(async () =>
      signedIn
        ? {
            kind: "synced",
            playerId: "5b0c1e7a-6d52-4c0f-9a43-7a3e2f1d8b60",
            state: { counters: [], milestones: [], progress: null },
          }
        : { kind: "signed-out" },
    );
    const accountFor = () => ({ sync });
    const { target } = await mount(accountFor);
    send(target, "ready", { sdkVersion: 1 }, "a");
    await flush();
    signedIn = false;
    await rerender({ game: again() }, accountFor);
    expect(harness.started).toHaveLength(1);
    await act(async () => announceSessionChange());
    await flush();
    expect(harness.started).toHaveLength(2);
    await rerender({ game: again() }, accountFor);
    expect(harness.started).toHaveLength(2);
    expect(harness.container.textContent).not.toContain(
      "saved to your account",
    );
  });

  it("starts the game again when what the game declares has changed", async () => {
    await mount();
    await rerender({
      game: { id: game.id, milestones: game.milestones.slice(0, 1) },
    });
    expect(harness.started).toHaveLength(2);
  });
});
