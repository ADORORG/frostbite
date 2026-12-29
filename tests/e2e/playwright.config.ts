import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

import {
  analyticsStubOrigin,
  errorReportingStubOrigin,
} from "./src/ingest-stub.ts";
import { resolveE2EServerConfig } from "./src/server-config.ts";
import { testSupportAddress } from "./src/support-settings.ts";

const { baseURL, port: serverPort } = resolveE2EServerConfig(
  process.env.E2E_BASE_URL,
);
// Real-service flows are slow, so only the desktop project runs them; every project runs the rest.
const desktopOnlySpecs =
  /(?:uploads(?:-acceptance(?:-api)?)?|collections(?:-access)?-api|collections-(?:wizard(?:-upload)?|bulk-upload|import)|alpha-acceptance|game-hosting|platform-hardening|collections-review)\.spec\.ts$/u;
const repositoryRoot = resolve(import.meta.dirname, "../..");
// Pixel comparison is a separate, on-demand run (E2E_VISUAL=1, the "Visual baselines" workflow): it never gates a merge or a deploy.
// Without it every other check in a spec (behaviour, axe, keyboard, layout measurements) still runs; only the picture comparison is skipped.
const comparePictures = process.env.E2E_VISUAL === "1";
// Browser workers per run. The Verify runner has 4 vCPUs and the app, worker, Postgres and S3 share them with the browsers.
const ciWorkers = Number(process.env.E2E_WORKERS ?? 3);

export default defineConfig({
  testDir: "./tests",
  // The stand-in for the analytics provider runs for the whole run, because every page now sends its page view to it.
  globalSetup: "./src/analytics-stub-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // One retry tells a flaky test from a broken one; more only multiplies the cost of every real failure.
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? ciWorkers : undefined,
  ignoreSnapshots: !comparePictures,
  // A hung run fails in minutes instead of waiting for the job's own limit.
  globalTimeout: process.env.CI ? 25 * 60_000 : undefined,
  // The second reporter lists what each project skipped and why, so a spec that does not run on a phone is visible in the log.
  reporter: [["html", { open: "never" }], ["./src/skip-reporter.ts"]],
  expect: {
    // Applied only while a screenshot is taken (see the file for why).
    toHaveScreenshot: { stylePath: "./screenshot.css" },
  },
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "mobile",
      testIgnore: desktopOnlySpecs,
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "tablet",
      testIgnore: desktopOnlySpecs,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 768, height: 1024 },
      },
    },
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: "wide",
      testIgnore: desktopOnlySpecs,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1600, height: 1000 },
      },
    },
  ],
  webServer: {
    command: "pnpm --filter web start:standalone",
    cwd: repositoryRoot,
    // The platform forwards a page's error reports to the stand-in for the error provider that one spec starts (tests/error-reporting.spec.ts),
    // and its analytics events to the stand-in that runs throughout (src/analytics-stub-setup.ts).
    env: {
      ANALYTICS_INGEST_ORIGIN: analyticsStubOrigin,
      ERROR_REPORTING_INGEST_ORIGIN: errorReportingStubOrigin,
      HOSTNAME: "127.0.0.1",
      PORT: serverPort,
      SUPPORT_BITCOIN_ADDRESS: testSupportAddress,
    },
    reuseExistingServer: false,
    url: baseURL,
  },
});
