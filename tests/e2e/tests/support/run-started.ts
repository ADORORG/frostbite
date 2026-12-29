import { expect, type FrameLocator } from "@playwright/test";

// A run begins only once the platform has issued its seed, which is a round trip to the server (and the database behind it), so on a busy
// runner Pause can stay disabled for longer than Playwright's 5 s default while nothing is wrong. A run that never starts never enables it,
// so a generous bound costs nothing when the game works.
const runStartTimeoutMs = 30_000;

// Pause is enabled exactly while a run is in progress, so this is the moment a run has started.
export const expectRunStarted = (game: FrameLocator) =>
  expect(game.locator("#pause")).toBeEnabled({ timeout: runStartTimeoutMs });
