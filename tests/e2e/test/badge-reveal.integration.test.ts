import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { buildGame } from "@frostbite/game-sdk/build";
import { chromium, type Browser } from "@playwright/test";
import { games } from "@repo/configs/games";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { serveGame, type HostedGame } from "../src/game-hosting.ts";

// Where the SDK's badge reveal is drawn, measured in a browser on a page that is nothing but a game's picture: during a run it keeps to
// the upper part of the picture, below the strip along its top where games draw their counts, and between runs it stands big over the
// middle.
const sdk = resolve(import.meta.dirname, "../../../packages/game-sdk/src");
// A phone's picture held upright and on its side, and a desktop's, all 16 by 9.
const pictures = [
  { name: "phone upright", width: 360 },
  { name: "phone on its side", width: 480 },
  { name: "desktop", width: 960 },
] as const;
// The longest badge title of any listed game, so a longer one added later is measured too.
const title = games
  .flatMap(({ milestones }) => milestones.map(({ title }) => title))
  .reduce((longest, next) => (next.length > longest.length ? next : longest));

let browser: Browser;
let hosted: HostedGame;
let workDirectory: string;

beforeAll(async () => {
  workDirectory = await mkdtemp(join(tmpdir(), "badge-reveal-"));
  const game = join(workDirectory, "game");
  await mkdir(join(game, "src"), { recursive: true });
  await writeFile(
    join(game, "index.html"),
    '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="styles.css"><body><div id="stage"></div><script src="main.js"></script>',
  );
  await writeFile(
    join(game, "src/main.ts"),
    `import { createBadges } from ${JSON.stringify(join(sdk, "badges.ts"))};
const stage = document.querySelector("#stage");
const badges = createBadges(stage, { total: 40 });
window.reveal = (width, playing) => {
  stage.style.width = width + "px";
  stage.style.height = (width * 9) / 16 + "px";
  badges.playing(playing);
  badges.earn("badge", ${JSON.stringify(title)});
};
`,
  );
  await writeFile(
    join(game, "styles.css"),
    `@import ${JSON.stringify(join(sdk, "badges.css"))};\nbody { margin: 0; font-family: sans-serif; }\n`,
  );
  await buildGame({
    directory: game,
    outDirectory: join(workDirectory, "out"),
  });
  hosted = await serveGame(join(workDirectory, "out"));
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser.close();
  await hosted.close();
  await rm(workDirectory, { force: true, recursive: true });
});

// The box round everything of the reveal that is drawn, as fractions of the picture; with less motion asked for, it is still.
async function drawn(width: number, playing: boolean) {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { height: 700, width: Math.max(width, 360) },
  });
  try {
    const page = await context.newPage();
    await page.goto(hosted.url, { waitUntil: "load" });
    await page.evaluate(`window.reveal(${String(width)}, ${String(playing)})`);
    return await page.evaluate(() => {
      const stage = document.querySelector("#stage");
      if (stage === null) throw new Error("no picture");
      const picture = stage.getBoundingClientRect();
      const reveal = document.querySelector(".badge-reveal");
      // Without the stylesheet nothing here would mean anything.
      if (reveal === null || getComputedStyle(reveal).position !== "fixed")
        throw new Error("no styled reveal");
      const parts = [
        ".badge-medal",
        ".badge-kicker",
        ".badge-title",
        ".badge-number",
        ".badge-rays",
        ".badge-flash",
        ".badge-burst",
      ].flatMap((name) => {
        const part = document.querySelector(`.badge-reveal ${name}`);
        return part !== null && part.getClientRects().length > 0
          ? [{ name, box: part.getBoundingClientRect() }]
          : [];
      });
      const at = (value: number): number =>
        Math.round((value / picture.height) * 100) / 100;
      return {
        bottom: at(Math.max(...parts.map(({ box }) => box.bottom))),
        left: Math.min(...parts.map(({ box }) => box.left)) - picture.left,
        right: picture.right - Math.max(...parts.map(({ box }) => box.right)),
        shows: parts.map(({ name }) => name),
        top: at(Math.min(...parts.map(({ box }) => box.top))),
      };
    });
  } finally {
    await context.close();
  }
}

describe("the badge reveal", () => {
  for (const { name, width } of pictures) {
    it(`${name}: in a run keeps high on the picture, below the game's counts, the medallion with its name and no more`, async () => {
      const found = await drawn(width, true);
      expect(found.shows).toEqual([
        ".badge-medal",
        ".badge-kicker",
        ".badge-title",
      ]);
      // Pocket Dragon's hearts and clock reach 8% of the way down.
      expect(found.top).toBeGreaterThanOrEqual(0.09);
      expect(found.bottom).toBeLessThanOrEqual(0.4);
      // Inside the picture, with at least a quarter of its width clear at each side.
      expect(found.left).toBeGreaterThanOrEqual(width * 0.25);
      expect(found.right).toBeGreaterThanOrEqual(width * 0.25);
    });

    it(`${name}: between runs stands over the middle with all its light`, async () => {
      const found = await drawn(width, false);
      expect(found.shows).toContain(".badge-number");
      expect(found.shows).toContain(".badge-rays");
      expect(found.bottom).toBeGreaterThan(0.6);
    });
  }
});
