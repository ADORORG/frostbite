import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { bundleGameScript } from "@frostbite/game-sdk/build";
import type { HostServices } from "@frostbite/game-sdk/host";
import { defaultGameHostPolicy } from "@frostbite/game-sdk/policy";
import type { JsonValue } from "@frostbite/game-sdk/protocol";
import {
  runGameInSimulatedHost,
  type SimulatedGame,
} from "@frostbite/test-kit/simulated-game-host";
import { vi } from "vitest";

import { milestoneIds } from "../../src/rules/milestones.ts";

// Peaceful Savage: Light the Tree's page, bundled and run against a simulated platform that keeps what the game saves and unlocks.
const root = join(import.meta.dirname, "../..");
const milestone = (id: string, title: string) => ({
  claimPolicy: "once" as const,
  criteria: title,
  description: title,
  id,
  title,
});
const manifest = {
  capabilities: ["run:submit"],
  id: "peaceful-savage",
  milestones: milestoneIds.map((id) => milestone(id, id)),
};

export const settle = (ms = 60) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Waits until the page has finished connecting: the last thing it does is add how the picture is drawn to its status, a moment after
// Start is enabled. A fixed wait is too short on a busy machine.
export const connected = (window: Parameters<typeof byId>[0]) =>
  vi.waitFor(
    () => {
      if (!byId(window, "status")?.textContent?.endsWith("on a map."))
        throw new Error("the page is still connecting");
    },
    { interval: 20, timeout: 4_000 },
  );

type Backend = Parameters<typeof runGameInSimulatedHost>[0]["backend"];

let running: SimulatedGame | undefined;
export const closeGame = (): void => running?.close();

export async function play(
  saved?: { best: number; sound?: JsonValue },
  answers: Partial<Backend> = {},
  services: HostServices = {},
) {
  const stored: {
    progress: JsonValue | null;
    // How many times the game saved its progress.
    saves: number;
    unlocked: Record<string, string>;
  } = {
    progress: saved === undefined ? null : { ...saved },
    saves: 0,
    unlocked: {},
  };
  const html = await readFile(join(root, "index.html"), "utf8");
  const script = await bundleGameScript(join(root, "src/main.ts"));
  running = runGameInSimulatedHost({
    backend: {
      counters: async () => ({}),
      identity: async () => ({ id: "sample-player-0001", kind: "local" }),
      loadProgress: async () => stored.progress,
      reportProgress: async () => ({
        current: 0,
        newlyUnlocked: false,
        unlockedAt: null,
      }),
      milestones: async () =>
        Object.fromEntries(
          Object.entries(stored.unlocked).map(([id, unlockedAt]) => [
            id,
            { count: 1, unlockedAt, verification: "self-reported" as const },
          ]),
        ),
      player: () => ({ signedIn: false, walletConnected: false }),
      saveProgress: async (value) => {
        stored.progress = value;
        stored.saves += 1;
      },
      unlock: async (id, now) => {
        const already = stored.unlocked[id];
        stored.unlocked[id] ??= now.toISOString();
        return {
          alreadyUnlocked: already !== undefined,
          count: 1,
          counted: false,
          unlockedAt: stored.unlocked[id] ?? "",
        };
      },
      ...answers,
    },
    game: manifest,
    html,
    policy: {
      ...defaultGameHostPolicy,
      saveCallsPerMinute: 600,
      unlockCallsPerMinute: 600,
    },
    script,
    services,
  });
  const game = running;
  return {
    // The platform tells the game it is now someone else's.
    changePlayer: () =>
      game.host.emit("player.changed", {
        id: "account-player-0002",
        kind: "account",
      }),
    host: game.host,
    stored,
    window: game.window,
  };
}

export type GameWindow = Awaited<ReturnType<typeof play>>["window"];
export const byId = (window: GameWindow, id: string) =>
  window.document.getElementById(id);
