import type { BrowserContext } from "@playwright/test";

// The processor cores a game page is tested with, as on GitHub's runners. A game may choose what it draws by them (on a screen drawn in
// software, Peaceful Savage and Pocket Dragon Adventures draw their flat map with no more than four, and their 3D world with more, which
// answers a key in seconds), and what the tests see must not depend on whose machine runs them.
export const ciCores = 4;

// Has every page and frame of the context see a machine of that size.
export async function asCiMachine(context: BrowserContext): Promise<void> {
  await context.addInitScript((cores) => {
    Object.defineProperty(navigator, "hardwareConcurrency", {
      get: () => cores,
    });
  }, ciCores);
}
