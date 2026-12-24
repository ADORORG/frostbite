import { type GameClient, GameHostError } from "@frostbite/game-sdk/client";
import { connectToPlatform, type PlatformPlay } from "@frostbite/game-sdk/play";

// Joining the platform: what was saved is loaded, and runs and milestones are asked for. Where it cannot be joined the game can still be
// played, and says so.
export interface Joined {
  readonly line: string;
  readonly play: PlatformPlay | null;
}

export async function joinPlatform(
  client: GameClient,
  onProgress: (loaded: unknown) => void,
): Promise<Joined> {
  try {
    await client.ready();
    onProgress(await client.progress.load());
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
