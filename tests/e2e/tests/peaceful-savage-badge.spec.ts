import { expect, test } from "@playwright/test";

// Peaceful Savage says what happened in words near the top of its picture, which is where a badge earned during a run is shown: the two
// must not lie over each other, nor may the words, moved out of its way, cover the prompt below. Mama Heerah starts beside the ancestor
// tree, so one press of the act key earns a badge and a message.
test("a badge earned in a run is small, and the story's words stay clear of it", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/games/peaceful-savage");
  const game = page.frameLocator('[data-testid="game-frame"]');
  // The page draws the home in three dimensions while it connects, which on a busy machine takes longer than the default wait.
  await expect(game.locator("#status")).toHaveText("Connected.", {
    timeout: 15_000,
  });
  // The first press opens the choosing; two more turn to Mama Heerah.
  for (let at = 0; at < 3; at += 1) await page.keyboard.press("ArrowRight");
  await expect(game.locator("#hero-name")).toContainText("Heerah");
  await page.keyboard.press("Enter");
  await expect(game.locator("#main")).toHaveAttribute("data-phase", "running");
  await page.keyboard.press("e");
  const reveal = game.locator(".badge-reveal");
  await expect(reveal).toHaveClass(/badge-small/);
  await expect(game.locator("#toast")).not.toHaveText("");
  const words = await game.locator(".badge-words").boundingBox();
  const toast = await game.locator("#toast").boundingBox();
  const prompt = await game.locator("#prompt").boundingBox();
  if (words === null || toast === null || prompt === null)
    throw new Error("The badge, the words or the prompt are not on the page.");
  expect(toast.y).toBeGreaterThanOrEqual(words.y + words.height);
  expect(toast.y + toast.height).toBeLessThanOrEqual(prompt.y);
});
