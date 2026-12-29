import type { GameClient } from "./client.ts";
import type { JsonValue } from "./protocol.ts";

// What a game saved (its best, its sound, how far it went) belongs to the player. This loads it for the player the game has now and gives it
// to `adopt`, and loads the new player's each time the player changes (another account, or the browser's own after a sign-out). A failed first
// load throws, for the game to say it could not connect; a failed load for a new player is the game's fresh start (`restore` of nothing), never
// the last player's. A load answered after a newer one was asked for is dropped. Every game that keeps progress calls this once, so the page never
// shows or saves one player's progress under another.
export async function trackProgress<Saved>(
  client: Pick<GameClient, "on" | "progress">,
  restore: (saved: JsonValue | null) => Saved,
  adopt: (progress: Saved) => void,
): Promise<void> {
  let latest = 0;
  const adoptIfLatest = (asked: number, saved: JsonValue | null): void => {
    if (asked === latest) adopt(restore(saved));
  };
  client.on("player.changed", () => {
    latest += 1;
    const asked = latest;
    void client.progress
      .load()
      .catch(() => null)
      .then((saved) => adoptIfLatest(asked, saved));
  });
  latest += 1;
  const asked = latest;
  adoptIfLatest(asked, await client.progress.load());
}
