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
  readonly play: PlatformPlay | null;
  readonly titles: Map<string, string>;
  readonly message: string;
}

export async function joinPlatform(
  client: ReturnType<typeof createGameClient>,
  badges: Badges,
): Promise<Joined> {
  let progress = freshProgress;
  let play: PlatformPlay | null = null;
  let titles = new Map<string, string>();
  try {
    await client.ready();
    progress = restore(await client.progress.load());
    play = await connectToPlatform(client);
    titles = await learnBadges(badges, client);
    return { message: "Connected.", play, progress, titles };
  } catch (error) {
    return {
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
