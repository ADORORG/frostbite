import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { bundleGameScript } from "@frostbite/game-sdk/build";
import type { RunsService } from "@frostbite/game-sdk/host";
import { defaultGameHostPolicy } from "@frostbite/game-sdk/policy";
import type { JsonValue } from "@frostbite/game-sdk/protocol";
import {
  runGameInSimulatedHost,
  type SimulatedGame,
} from "@frostbite/test-kit/simulated-game-host";

import { milestoneIds } from "../../src/rules/milestones.ts";

// The game's page, bundled once and run against a simulated platform that keeps what the game saves and unlocks, and (when asked) hands
// out runs and replays what is sent back.
const root = join(import.meta.dirname, "../..");
const milestone = (id: string) => ({
  claimPolicy: "once" as const,
  criteria: id,
  description: id,
  id,
  title: `Title of ${id}`,
});
export const manifest = {
  capabilities: ["milestone:claim", "run:submit"],
  id: "pocket-dragon",
  milestones: milestoneIds.map(milestone),
};

export const settle = (ms = 60) =>
  new Promise((resolve) => setTimeout(resolve, ms));

type Backend = Parameters<typeof runGameInSimulatedHost>[0]["backend"];

// The platform's records of milestones unlocked, from when each was.
export const recordsOf = (unlocked: Readonly<Record<string, string>>) =>
  Object.fromEntries(
    Object.entries(unlocked).map(([id, unlockedAt]) => [
      id,
      { count: 1, unlockedAt, verification: "self-reported" as const },
    ]),
  );

// The records of a player who has these.
export const has = (...ids: string[]) =>
  recordsOf(
    Object.fromEntries(ids.map((id) => [id, "2026-01-01T00:00:00.000Z"])),
  );

// Who the platform says the player is after a change.
export const otherPlayer = {
  id: "account-player-0002",
  kind: "account",
} as const;

// A platform that keeps what the game saves and unlocks.
export function keepingBackend(saved: JsonValue | null = null) {
  const stored: {
    progress: JsonValue | null;
    unlocked: Record<string, string>;
  } = { progress: saved, unlocked: {} };
  const backend: Backend = {
    counters: async () => ({}),
    identity: async () => ({ id: "sample-player-0001", kind: "local" }),
    loadProgress: async () => stored.progress,
    milestones: async () => recordsOf(stored.unlocked),
    player: () => ({ signedIn: true, walletConnected: false }),
    reportProgress: async () => ({
      current: 0,
      newlyUnlocked: false,
      unlockedAt: null,
    }),
    saveProgress: async (value) => void (stored.progress = value),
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
  };
  return { backend, stored };
}

let running: SimulatedGame | undefined;
export const closeGame = (): void => running?.close();

let built: Promise<{ html: string; script: string }> | undefined;
const page = () =>
  (built ??= Promise.all([
    readFile(join(root, "index.html"), "utf8"),
    bundleGameScript(join(root, "src/main.ts")),
  ]).then(([html, script]) => ({ html, script })));

export async function play(
  saved: JsonValue | null = null,
  answers: Partial<Backend> = {},
  runs?: RunsService,
) {
  const { backend, stored } = keepingBackend(saved);
  const { html, script } = await page();
  running = runGameInSimulatedHost({
    backend: { ...backend, ...answers },
    game: manifest,
    html,
    policy: {
      ...defaultGameHostPolicy,
      saveCallsPerMinute: 600,
      unlockCallsPerMinute: 600,
    },
    script,
    services: runs === undefined ? undefined : { runs },
  });
  const { window } = running;
  const byId = (id: string) => window.document.getElementById(id);
  return {
    byId,
    // The platform tells the game it is now someone else's.
    changePlayer: () => running?.host.emit("player.changed", otherPlayer),
    click: (id: string) =>
      byId(id)?.dispatchEvent(
        new window.MouseEvent("click", { bubbles: true }),
      ),
    press: (code: string) =>
      window.dispatchEvent(new window.KeyboardEvent("keydown", { code })),
    release: (code: string) =>
      window.dispatchEvent(new window.KeyboardEvent("keyup", { code })),
    running: () => byId("start")?.hasAttribute("hidden") === true,
    stored,
    text: (id: string) => byId(id)?.textContent,
    window,
  };
}

// Waits while a run goes on, a tenth of a second at a time, for at most `most` tenths.
export async function whileRunning(
  game: Awaited<ReturnType<typeof play>>,
  most: number,
): Promise<void> {
  for (let at = 0; at < most && game.running(); at += 1) await settle(100);
}

type Page = Awaited<ReturnType<typeof play>>;

// Frames as fast as a run can take them: each animation frame the page asks for comes at once, a second later on its clock (so it plays the
// most ticks a frame may), and every sixty-fourth waits for the page's timers, so a run of fifteen minutes is played in a moment.
export function fastFrames(game: Page): void {
  let clock = 0;
  let frames = 0;
  game.window.requestAnimationFrame = (callback) => {
    frames += 1;
    const next = () => callback((clock += 1_000));
    if (frames % 64 === 0) setTimeout(next, 0);
    else queueMicrotask(next);
    return frames;
  };
}

// A finger on the page's screen as a phone sends it, on a stage laid out 390 wide and 470 high at the page's corner. The page is told its
// main pointer is a finger, as a phone's browser says.
export function thumbs(game: Page) {
  const stage = game.byId("stage");
  if (stage === null) throw new Error("no stage");
  game.window.matchMedia = (query: string) =>
    ({ matches: query === "(pointer: coarse)" }) as MediaQueryList;
  stage.getBoundingClientRect = () =>
    game.window.DOMRect.fromRect({ height: 470, width: 390, x: 0, y: 0 });
  return (type: string, finger: number, x: number, y: number) =>
    stage.dispatchEvent(
      new game.window.PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
        pointerId: finger,
        pointerType: "touch",
      }),
    );
}
