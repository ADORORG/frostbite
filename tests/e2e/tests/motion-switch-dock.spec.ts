import { expect, test } from "@playwright/test";

import { dockButton, openDock } from "./support/dock.ts";
import { expectConnectedToPlatform } from "./support/platform-connection.ts";
import { fixtureGame } from "./support/fixture-game.ts";

// The motion switch floats over the bottom-right corner of every page, which on a game page is the end of the dock. The dock keeps that
// corner free: its buttons scroll within a strip that stops before the switch, so none of them is ever under it.
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("the motion switch is never over a dock button, with a section open or closed", async ({
  page,
}) => {
  await page.goto(fixtureGame.href);
  await expectConnectedToPlatform(page);
  const motion = page.getByRole("button", { name: "Animations" });
  const strip = page.locator(".arcade-dock__strip");
  for (const open of [false, true]) {
    if (open) await openDock(page, "About");
    const switchBox = await motion.boundingBox();
    const stripBox = await strip.boundingBox();
    if (switchBox === null || stripBox === null)
      throw new Error("The switch and the dock strip are both on the page");
    // The strip ends before the switch begins.
    expect(stripBox.x + stripBox.width).toBeLessThanOrEqual(switchBox.x);
    // And a click on any button, once the strip has scrolled it into view, lands on that button.
    const buttons = await strip.getByRole("button").all();
    expect(buttons.length).toBeGreaterThan(1);
    for (const button of buttons) {
      await button.scrollIntoViewIfNeeded();
      const reached = await button.evaluate((element) => {
        const at = element.getBoundingClientRect();
        const hit = document.elementFromPoint(
          at.x + at.width / 2,
          at.y + at.height / 2,
        );
        return hit !== null && element.contains(hit);
      });
      expect(reached, await button.innerText()).toBe(true);
    }
  }
  // Hide is the button at the strip's end, the one the switch used to cover.
  await expect(dockButton(page, "Hide")).toBeVisible();
});
