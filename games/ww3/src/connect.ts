import { type GameClient, GameHostError } from "@frostbite/game-sdk/client";
import { connectToPlatform, type PlatformPlay } from "@frostbite/game-sdk/play";
import { trackProgress } from "@frostbite/game-sdk/track-progress";

import { restoreSave, type Saved } from "./progress.ts";

// Joining the platform: what the player saved and the milestones they have. Both belong to the player, so when the player changes (another
// account, or the browser's own after a sign-out) both are asked for again, and nobody plays on with somebody else's.
export interface Joined {
  // What the player saved, now and each time the player changes.
  adopt(saved: Saved): void;
  // The milestones by id, with their titles, and those the player has.
  learned(titles: ReadonlyMap<string, string>, has: readonly string[]): void;
  // The way to report milestones and hand in runs.
  play(play: PlatformPlay): void;
}

// Answers with what to say of it.
export async function connect(
  client: Pick<GameClient, "milestones" | "on" | "progress" | "ready" | "run">,
  { adopt, learned, play }: Joined,
): Promise<string> {
  let latest = 0;
  const learn = async (): Promise<void> => {
    latest += 1;
    const asked = latest;
    const listed = await client.milestones.list().catch(() => []);
    // (An answer about the player before is let go.)
    if (asked !== latest) return;
    learned(
      new Map(listed.map(({ id, title }) => [id, title])),
      listed.filter(({ status }) => status === "unlocked").map(({ id }) => id),
    );
  };
  try {
    await client.ready();
    client.on("player.changed", () => void learn());
    await trackProgress(client, restoreSave, adopt);
    play(await connectToPlatform(client));
    await learn();
    return "Connected.";
  } catch (error) {
    return error instanceof GameHostError
      ? `The platform said: ${error.code}`
      : "Could not connect to the platform. You can still play.";
  }
}
