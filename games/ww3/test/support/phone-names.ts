import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

// The names the SDK's phone layout (`phone.css`) has rules for anywhere under the page: it hides or moves what has one of them on a touch
// screen, so nothing the game puts on its own cards may.

const sheet = createRequire(import.meta.url).resolve(
  "@frostbite/game-sdk/phone.css",
);
const css = ["phone.css", "phone-frame.css"]
  .map((name) => readFileSync(join(dirname(sheet), name), "utf8"))
  .join("\n")
  .replaceAll(/\/\*[\s\S]*?\*\//g, "");

export const phoneNames: readonly string[] = [
  ...new Set(
    [...css.matchAll(/ main (\.[a-z][a-z-]*)/g)].flatMap(([, name]) =>
      name === undefined ? [] : [name],
    ),
  ),
];
const any = [...phoneNames, "h1"].join(", ");

// The first thing under `ui` a phone would hide or move, if there is one.
export const hiddenOnPhones = (ui: HTMLElement): string | null =>
  ui.querySelector(any)?.outerHTML ?? null;
