import { expect, test } from "./support/game-test.ts";

// Peaceful Savage says what happened in words, in a line near the top of its picture or in the box the family talks in, and a badge earned
// during a run is shown near the top too: neither those words nor the prompt may lie over the badge, or over each other. Mama Heerah starts
// beside the ancestor tree, so one press of the act key earns a badge and a message.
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
  // The badge is up for about three seconds, and on a busy machine each question put to the page can take one of them. So the page is set
  // to watch before the press, and measures them all itself in the first picture that has them all, standing still.
  const watch = await game.locator("#main").evaluateHandle((main) => ({
    seen: new Promise<{
      readonly badge: { readonly bottom: number };
      readonly prompt: { readonly bottom: number; readonly top: number };
      readonly said: { readonly bottom: number; readonly top: number };
      readonly small: boolean;
    }>((resolve) => {
      const page = main.ownerDocument;
      let before = "";
      const look = (): void => {
        const badge = page.querySelector(".badge-words");
        const prompt = page.querySelector("#prompt");
        const toast = page.querySelector("#toast");
        const speech = page.querySelector("#speech:not([hidden])");
        const said = toast?.textContent ? toast : speech;
        if (badge !== null && prompt !== null && said !== null) {
          const found = {
            badge: badge.getBoundingClientRect().toJSON(),
            prompt: prompt.getBoundingClientRect().toJSON(),
            said: said.getBoundingClientRect().toJSON(),
            small: badge.closest(".badge-reveal.badge-small") !== null,
          };
          const now = JSON.stringify(found);
          if (now === before) {
            resolve(found);
            return;
          }
          before = now;
        }
        requestAnimationFrame(look);
      };
      look();
    }),
  }));
  await page.keyboard.press("e");
  const { badge, prompt, said, small } = await watch.evaluate(
    ({ seen }) => seen,
  );
  expect(small).toBe(true);
  expect(said.top).toBeGreaterThanOrEqual(badge.bottom);
  expect(prompt.top).toBeGreaterThanOrEqual(badge.bottom);
  // The line near the top is over the prompt; the family's box may be under it.
  expect(
    said.bottom <= prompt.top || said.top >= prompt.bottom,
    "the words and the prompt lie over each other",
  ).toBe(true);
});
