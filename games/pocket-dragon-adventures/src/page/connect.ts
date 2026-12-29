import {
  type createGameClient,
  GameHostError,
} from "@frostbite/game-sdk/client";
import type { Badges } from "@frostbite/game-sdk/badges";
import { connectToPlatform, type PlatformPlay } from "@frostbite/game-sdk/play";
import { trackProgress } from "@frostbite/game-sdk/track-progress";

import type { Cards } from "./cards.ts";
import type { createFirstScreen } from "./first-screen.ts";
import { type Keeping, rememberedIn } from "./keeping.ts";
import { learnBadges } from "./badges.ts";
import type { createScreen } from "./screen.ts";

// Joining the platform: what is saved of the player and the milestones' list, asked for again at each new player, the run service, and a
// line for the status saying how it went. Where the platform cannot be reached, the game still plays, with nothing saved and nothing sent.
export interface Joined {
  readonly play: PlatformPlay | null;
  readonly message: string;
}
// The parts of the page that hold what is the player's: told it at joining, and again of each new player.
export interface PlayersParts {
  readonly cards: Pick<Cards, "adopt">;
  readonly keeping: Pick<Keeping, "adopt" | "proven">;
  // The milestones' titles, by id.
  readonly named: (titles: Map<string, string>) => void;
  // Draws again what depends on any of it.
  readonly redraw: () => void;
}

// Said after how the joining went, where there is no three-dimensional view.
export const flatNote = " No graphics card here, so you play on a map.";

// Waits until something is so (and a moment more, for it to be drawn), but never longer than `most` milliseconds.
const lookMs = 50;
export async function settled(so: () => boolean, most: number): Promise<void> {
  const pass = (ms: number) => new Promise((done) => setTimeout(done, ms));
  for (let waited = 0; !so() && waited < most; waited += lookMs)
    await pass(lookMs);
  await pass(lookMs);
}

// Makes the view and the first screen over it, and answers whether the view is in three dimensions.
export async function makeView(
  screen: Pick<ReturnType<typeof createScreen>, "build" | "lobbyReady">,
  front: Pick<ReturnType<typeof createFirstScreen>, "made">,
  now: () => number,
): Promise<boolean> {
  await settled(() => true, 0);
  const deep = screen.build();
  front.made(deep, now());
  if (deep) await settled(screen.lobbyReady, 20_000);
  return deep;
}

// The milestone of the first quest's end.
const firstQuestWon = "hatched";

export async function joinPlatform(
  client: ReturnType<typeof createGameClient>,
  badges: Badges,
  page: PlayersParts,
): Promise<Joined> {
  let play: PlatformPlay | null = null;
  let changes = 0;
  // A list answered after a change of player may be the last player's, so it is dropped.
  const learn = async (count: (earned: readonly string[]) => void) => {
    const asked = changes;
    const learned = await learnBadges(client);
    if (asked !== changes) return;
    count(learned.earned);
    page.named(learned.titles);
    page.keeping.proven(learned.earned.includes(firstQuestWon));
    page.redraw();
  };
  try {
    await client.ready();
    client.on("player.changed", () => {
      changes += 1;
      void learn((earned) => badges.reset(earned));
    });
    await trackProgress(client, rememberedIn, (remembered) => {
      page.keeping.adopt(remembered);
      page.cards.adopt(remembered.cards);
      page.redraw();
    });
    play = await connectToPlatform(client);
    await learn((earned) => badges.collect(earned));
    return { message: "Connected.", play };
  } catch (error) {
    return {
      message:
        error instanceof GameHostError
          ? `The platform said: ${error.code}`
          : "Could not connect to the platform. You can still play.",
      play,
    };
  }
}
