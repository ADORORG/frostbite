import type { JsonValue } from "@frostbite/game-sdk/protocol";
import { afterEach, describe, expect, it } from "vitest";

import type { SimulatedGame } from "./simulated-game-host.ts";

// What a game's own page-test support offers: the game run in a simulated platform that keeps what the game saves.
export interface PlayerChangeSupport {
  readonly closeGame: () => void;
  readonly play: (saved: { best: number; sound: JsonValue }) => Promise<{
    host: SimulatedGame["host"];
    stored: { progress: JsonValue | null };
    window: SimulatedGame["window"];
  }>;
  readonly settle: (ms?: number) => Promise<unknown>;
}

const someoneElse = { id: "another-player-1", kind: "account" } as const;
const first = { effects: false, music: true, volume: 0.2 };
const second = { effects: true, music: false, volume: 0.5 };

// The one check every game that keeps a best and sound settings must pass: when the platform says the player changed (another account, or
// the browser's own after a sign-out), the page shows and saves the new player's progress, never the last player's. A game that loaded its
// progress once and kept it would write one player's best into another's records.
export function describeFollowsPlayerChange(
  name: string,
  { closeGame, play, settle }: PlayerChangeSupport,
): void {
  describe(`${name}: the progress follows the player`, () => {
    afterEach(closeGame);

    const music = (page: Awaited<ReturnType<typeof play>>) =>
      page.window.document.querySelector<HTMLElement>('[data-sound="music"]');

    it("shows the new player's sound and saves their best, not the last player's", async () => {
      const page = await play({ best: 7, sound: first });
      await settle();
      expect(music(page)?.textContent).toBe("Music on");
      page.stored.progress = { best: 2, sound: second };
      page.host.emit("player.changed", someoneElse);
      await settle();
      expect(music(page)?.textContent).toBe("Music off");
      // A game that writes the best on its page redraws it at once, not at the next run.
      const best = page.window.document.getElementById("best");
      if (best !== null) expect(best.textContent).toBe("2");
      music(page)?.dispatchEvent(new page.window.MouseEvent("click"));
      await settle();
      // A game may keep more of the player's than these two; what else follows them is its own test's to show.
      expect(page.stored.progress).toMatchObject({
        best: 2,
        sound: { ...second, music: true },
      });
    });

    it("starts fresh for a player with nothing saved, never keeping the last player's best", async () => {
      const page = await play({ best: 7, sound: first });
      await settle();
      page.stored.progress = null;
      page.host.emit("player.changed", someoneElse);
      await settle();
      music(page)?.dispatchEvent(new page.window.MouseEvent("click"));
      await settle();
      expect(page.stored.progress).toMatchObject({ best: 0 });
    });
  });
}
