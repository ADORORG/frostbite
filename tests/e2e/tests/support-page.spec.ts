import { expect, test } from "@playwright/test";

import { testSupportAddress } from "../src/support-settings.ts";
import { closeMatrix, skipToMain } from "./support/quality.ts";

test("the footer leads to the support page, which shows and copies the address", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Insert coin, keep it free" })
    .click();
  await expect(page).toHaveURL(/\/support$/u);
  await expect(
    page.getByRole("heading", { level: 1, name: "Keep the games free" }),
  ).toBeVisible();
  await expect(page.getByRole("code")).toHaveText(testSupportAddress);
  await expect(page.getByText("send real bitcoin only")).toBeVisible();

  await page.getByRole("button", { name: "Copy address" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    testSupportAddress,
  );
});

test("the support page fits the screen, passes accessibility checks and works from the keyboard", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/support");
  await skipToMain(page);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Copy address" }),
  ).toBeFocused();
  // Last: it hides the skip link and moves nothing else.
  await closeMatrix(page, "support-page.png");
});

test("the coin stops with the motion switch, and the header keeps its place on short pages", async ({
  page,
}) => {
  await page.goto("/support");
  const coin = page.locator(".support-coin");
  await expect(coin).toHaveAttribute("data-moving", "true");
  await page.getByRole("button", { name: "Animations" }).click();
  await expect(coin).toHaveAttribute("data-moving", "false");
  // Headless browsers draw no scrollbar, so what can be checked is that its room is kept.
  await expect(page.locator("html")).toHaveCSS("scrollbar-gutter", "stable");
});
