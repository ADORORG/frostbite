import { expect, test } from "@playwright/test";

import { creatorE2EFixtures } from "../src/creator-fixtures.ts";
import { signIn } from "../src/upload-helpers.ts";

// SYNC-1: signing out from the header tells the running game at once, and the game is then this browser's player, with none of the
// account's save. Played through the SDK explorer, which shows every event it is sent.
const connected = "Connected. Call anything below.";

test("a sign-out from the header reaches the running game, which keeps nothing of the account's", async ({
  baseURL,
  page,
}, testInfo) => {
  // Signing out revokes the seeded session, so this runs once.
  test.skip(testInfo.project.name !== "desktop", "Desktop only.");
  await signIn(page, baseURL, creatorE2EFixtures.leavingPlayer);
  await page.goto("/games/sdk-explorer");
  const game = page.frameLocator('[data-testid="game-frame"]');
  const latest = game.locator("#log li").first();
  await expect(game.locator("#status")).toHaveText(connected);
  await game.locator("#progress-save").click();
  await expect(latest).toHaveText('progress.save → {"saved":{"calls":1}}');
  await expect(page.getByText("saved to your account")).toBeVisible();

  await page.getByRole("button", { exact: true, name: "Account" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();

  // Nothing was asked of the game or saved by it: the platform told it.
  await expect(
    game
      .locator("#log li")
      .filter({ hasText: /^event player\.changed .*"kind":"local"/u }),
  ).toHaveCount(1);
  // The frame was not reloaded, so the game really is the one that was running.
  await expect(
    game.locator("#log li").filter({ hasText: "calls" }),
  ).toHaveCount(1);
  await game.locator("#progress-load").click();
  await expect(latest).toHaveText('progress.load → {"state":null}');
  await expect(page.getByText("saved to your account")).toHaveCount(0);
});
