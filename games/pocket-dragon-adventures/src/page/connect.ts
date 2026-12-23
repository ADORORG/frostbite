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

import { type Run, runsKept } from "./runs.ts";
import { type CardFacts, cardsKept } from "../card/facts.ts";
import { learnBadges } from "./badges.ts";

// Joining the platform: the saved progress, the run service and the milestones' titles, and a line for the status saying how it went.
// Where the platform cannot be reached, the game still plays, with nothing saved and nothing sent.
export interface Joined {
  readonly progress: Progress;
  // The cards won on other visits.
  readonly cards: readonly CardFacts[];
  // And the runs with a place on the leaderboard.
  readonly runs: readonly Run[];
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
  let cards: readonly CardFacts[] = [];
  let runs: readonly Run[] = [];
  let titles = new Map<string, string>();
  try {
    await client.ready();
    const saved: unknown = await client.progress.load();
    progress = restore(saved);
    cards = cardsKept(saved);
    runs = runsKept(saved);
    play = await connectToPlatform(client);
    const learned = await learnBadges(badges, client);
    ({ titles } = learned);
    lair = lairKept(saved) || learned.earned.includes(firstQuestWon);
    const message = "Connected.";
    return { cards, lair, message, play, progress, runs, titles };
  } catch (error) {
    return {
      cards,
      lair,
      message:
        error instanceof GameHostError
          ? `The platform said: ${error.code}`
          : "Could not connect to the platform. You can still play.",
      play,
      progress,
      runs,
      titles,
    };
  }
}
