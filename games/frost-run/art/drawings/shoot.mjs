import { Buffer } from "node:buffer";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";
import { URL } from "node:url";

// `node art/drawings/shoot.mjs raw`, from the game's folder: bundles the studio with the game's own models in it, and takes every picture the drawings are traced from. Each file is
// named for the thing in it. A second word
// names the Chromium to use, if it is not Playwright's own. `round` and `high` are where the camera stands, in degrees.
const from = (path) => createRequire(resolve(path));
const { build } = from("../../packages/game-sdk/package.json")("esbuild");
const { chromium } = from("../../tests/e2e/package.json")("@playwright/test");
const across = 52;
const views = {
  ball: { bright: 0.72, high: 20 },
  block: { high: 22, round: 32 },
  chunk: {},
  crystal: { high: 6, round: 20 },
  dart: { high: 8, round: 78 },
  egg: { high: 4, round: 10 },
  "hrimm-stand": {},
  "hrimm-win": {},
  key: { high: 4, round: 24 },
  "lumen-hurt": {},
  "lumen-win": {},
  nested: { high: 16, round: 10 },
  "nib-duck": {},
  "nib-hover": { round: across },
  "nib-win": {},
  penguin: { round: 22 },
  "pip-hop": { round: across },
  "pip-stand": {},
  "pip-win": {},
  slab: { high: 24, round: 30 },
  spike: { high: 6, round: 15 },
  "volt-run": { round: across },
  "volt-stand": { round: 40 },
  whale: { high: 4, round: 80 },
};
const usual = { bright: 0.66, hide: "^eye$", high: 5, room: 0.45, round: 24 };

const into = process.argv[2] ?? "raw";
const page_ = join(await mkdtemp(join(tmpdir(), "studio-")), "index.html");
const { outputFiles } = await build({
  bundle: true,
  entryPoints: [new URL("things.mjs", import.meta.url).pathname],
  write: false,
});
await writeFile(
  page_,
  `<!DOCTYPE html><body><script>${outputFiles[0].text.replaceAll("</script", "<\\/script")}</script>`,
);
await mkdir(into, { recursive: true });
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  executablePath: process.argv[3],
});
const page = await browser.newPage();
await page.goto(`file://${page_}`);
await page.waitForFunction(() => globalThis.studio !== undefined);
const faces = {};
for (const [name, view] of Object.entries(views)) {
  const { eyes, picture } = await page.evaluate(
    ([one, how]) => globalThis.studio.shoot(one, how),
    [name, { ...usual, ...view }],
  );
  faces[name] = eyes;
  await writeFile(
    join(into, `${name}.png`),
    Buffer.from(picture.split(",")[1], "base64"),
  );
}
await writeFile(join(into, "faces.json"), JSON.stringify(faces));
await browser.close();
