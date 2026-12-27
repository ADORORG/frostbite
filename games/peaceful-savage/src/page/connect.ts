import { type GameClient, GameHostError } from "@frostbite/game-sdk/client";
import { connectToPlatform, type PlatformPlay } from "@frostbite/game-sdk/play";
import { trackProgress } from "@frostbite/game-sdk/track-progress";

import { type Kept, keptIn } from "./keeping.ts";

// Joining the platform: what the player saved is loaded (and loaded again for each new player), and runs and milestones are asked for.
// Where it cannot be joined the game can still be played, and says so.
export interface Joined {
  readonly line: string;
  readonly play: PlatformPlay | null;
}

export async function joinPlatform(
  client: GameClient,
  adopt: (kept: Kept) => void,
): Promise<Joined> {
  try {
    await client.ready();
    await trackProgress(client, keptIn, adopt);
    return { line: "Connected.", play: await connectToPlatform(client) };
  } catch (error) {
    return {
      line:
        error instanceof GameHostError
          ? `The platform said: ${error.code}`
          : "Could not connect to the platform. You can still play.",
      play: null,
    };
  }
}
