import { join } from "node:path";

import { bundleGameScript } from "@frostbite/game-sdk/build";
import type { JsonValue } from "@frostbite/game-sdk/protocol";

import { describeFollowsPlayerChange } from "../src/game-player-change.ts";
import {
  runGameInSimulatedHost,
  type SimulatedGame,
} from "../src/simulated-game-host.ts";
import { game, memoryBackend } from "./support/game-host.ts";

// The shared check, run here against a small game that does follow the player, so the check itself is exercised where it lives.
let running: SimulatedGame | undefined;

describeFollowsPlayerChange("the following game", {
  closeGame: () => running?.close(),
  play: async (saved) => {
    const stored: { progress: JsonValue | null } = { progress: { ...saved } };
    running = runGameInSimulatedHost({
      backend: memoryBackend({
        loadProgress: async () => stored.progress,
        saveProgress: async (value) => void (stored.progress = value),
      }).backend,
      game,
      html: '<!doctype html><body><p id="best"></p><button data-sound="music"></button></body>',
      script: await bundleGameScript(
        join(import.meta.dirname, "fixtures/following-game/src/main.ts"),
      ),
    });
    return { host: running.host, stored, window: running.window };
  },
  settle: (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms)),
});
