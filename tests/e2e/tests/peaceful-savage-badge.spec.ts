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
  await expect(game.locator("#status")).toHaveText("Connected.");
  // The first press opens the choosing; two more turn to Mama Heerah.
  for (let at = 0; at < 3; at += 1) await page.keyboard.press("ArrowRight");
  await expect(game.locator("#hero-name")).toContainText("Heerah");
  await page.keyboard.press("Enter");
  await expect(game.locator("#main")).toHaveAttribute("data-phase", "running");
  // The badge is up for about three seconds, and on a busy machine each question put to the page can take one of them. So the page is set
  // to watch before the press, and measures all three itself in the first picture that has them all, standing still.
  const watch = await game.locator("#main").evaluateHandle((main) => ({
    seen: new Promise<{
      readonly prompt: { readonly top: number };
      readonly small: boolean;
      readonly toast: { readonly bottom: number; readonly top: number };
      readonly words: { readonly bottom: number };
    }>((resolve) => {
      const page = main.ownerDocument;
      let before = "";
      const look = (): void => {
        const words = page.querySelector(".badge-words");
        const toast = page.querySelector("#toast");
        const prompt = page.querySelector("#prompt");
        if (words !== null && prompt !== null && toast?.textContent) {
          const found = {
            prompt: prompt.getBoundingClientRect().toJSON(),
            small: words.closest(".badge-reveal.badge-small") !== null,
            toast: toast.getBoundingClientRect().toJSON(),
            words: words.getBoundingClientRect().toJSON(),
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
  const { prompt, small, toast, words } = await watch.evaluate(
    ({ seen }) => seen,
  );
  expect(small).toBe(true);
  expect(toast.top).toBeGreaterThanOrEqual(words.bottom);
  expect(toast.bottom).toBeLessThanOrEqual(prompt.top);
});
