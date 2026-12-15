import type { GameClient } from "@frostbite/game-sdk/client";

import { restore, type Progress } from "../progress.ts";

// What the game saved (bests, Hall of Fame, how far the quest went) belongs to the player. At a change of player, whether another account
// or the browser's own after a sign-out, the new player's is loaded and given to `changed`; one that cannot be had is a fresh start, never
// the last player's. A load answered after a further change is dropped.
export function followSavedProgress(
  client: Pick<GameClient, "on" | "progress">,
  changed: (progress: Progress) => void,
): void {
  let changes = 0;
  client.on("player.changed", () => {
    changes += 1;
    const asked = changes;
    void client.progress
      .load()
      .catch(() => null)
      .then((saved) => {
        if (asked === changes) changed(restore(saved));
      });
  });
}
