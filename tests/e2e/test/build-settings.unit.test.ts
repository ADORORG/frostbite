import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { browserTestBuildEnvironment } from "../src/build-settings.ts";

const repository = resolve(import.meta.dirname, "../../..");
const read = (path: string) => readFile(resolve(repository, path), "utf8");
const build = "pnpm --filter @repo/e2e build:app";

describe("the build the browser tests run against", () => {
  it("names the stand-in providers, whatever the machine has set, and keeps the rest", () => {
    expect(
      browserTestBuildEnvironment({
        NEXT_PUBLIC_ANALYTICS_PROVIDER: "noop",
        NEXT_PUBLIC_ERROR_REPORTING_TOKEN: "a-developers-own",
        PATH: "/bin",
      }),
    ).toMatchObject({
      NEXT_PUBLIC_ANALYTICS_ALLOW_AUTOMATION: "true",
      NEXT_PUBLIC_ANALYTICS_PROVIDER: "posthog",
      NEXT_PUBLIC_ERROR_REPORTING_ALLOW_AUTOMATION: "true",
      NEXT_PUBLIC_ERROR_REPORTING_PROVIDER: "posthog",
      NEXT_PUBLIC_ERROR_REPORTING_TOKEN: "phc_e2e_stand_in",
      PATH: "/bin",
    });
  });

  // The visual run once built without these settings, so its analytics and error-reporting tests could never pass.
  it.each([".github/workflows/ci.yml", ".github/workflows/visual.yml"])(
    "is what %s builds before it runs the browser tests",
    async (path) => {
      const lines = (await read(path)).split("\n").map((line) => line.trim());
      const built = lines.indexOf(`run: ${build}`);
      const tested = lines.findIndex((line) =>
        line.startsWith("run: pnpm --filter @repo/e2e test:"),
      );
      expect(built).toBeGreaterThan(-1);
      expect(tested).toBeGreaterThan(built);
      // A plain build afterwards would put the machine's own settings back.
      expect(lines.join("\n")).not.toContain("turbo run build");
    },
  );

  it.each(["test:e2e", "test:visual", "test:visual:update"])(
    "is what the root %s command builds first",
    async (name) => {
      const manifest: { readonly scripts: Record<string, string> } = JSON.parse(
        await read("package.json"),
      );
      expect(manifest.scripts[name]).toBe(
        `${build} && pnpm --filter @repo/e2e ${name}`,
      );
    },
  );
});
