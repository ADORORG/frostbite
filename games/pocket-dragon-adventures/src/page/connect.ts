import {
  freshProgress,
  type Progress,
  restore,
} from "@frostbite/game-sdk/best-progress";
import {
  type createGameClient,
  GameHostError,
} from "@frostbite/game-sdk/client";
import type { Badges } from "@frostbite/game-sdk/badges";
import { connectToPlatform, type PlatformPlay } from "@frostbite/game-sdk/play";

import { learnBadges } from "./badges.ts";

// Joining the platform: the saved progress, the run service and the milestones' titles, and a line for the status saying how it went.
// Where the platform cannot be reached, the game still plays, with nothing saved and nothing sent.
export interface Joined {
  readonly progress: Progress;
  // Whether the first quest has been won, so the second may be chosen: it was kept, or the badge for it says so.
  readonly lair: boolean;
  readonly play: PlatformPlay | null;
  readonly titles: Map<string, string>;
  readonly message: string;
}

// The milestone of the first quest's end.
const firstQuestWon = "hatched";
const lairKept = (saved: unknown): boolean =>
  typeof saved === "object" &&
  saved !== null &&
  "lair" in saved &&
  saved.lair === true;

export async function joinPlatform(
  client: ReturnType<typeof createGameClient>,
  badges: Badges,
): Promise<Joined> {
  let progress = freshProgress;
  let play: PlatformPlay | null = null;
  let lair = false;
  let titles = new Map<string, string>();
  try {
    await client.ready();
    const saved: unknown = await client.progress.load();
    progress = restore(saved);
    play = await connectToPlatform(client);
    const learned = await learnBadges(badges, client);
    ({ titles } = learned);
    lair = lairKept(saved) || learned.earned.includes(firstQuestWon);
    return { lair, message: "Connected.", play, progress, titles };
  } catch (error) {
    return {
      lair,
      message:
        error instanceof GameHostError
          ? `The platform said: ${error.code}`
          : "Could not connect to the platform. You can still play.",
      play,
      progress,
      titles,
    };
  }
}
