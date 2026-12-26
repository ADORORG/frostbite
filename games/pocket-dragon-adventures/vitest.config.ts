import { packageVitestConfig } from "@repo/vitest-config";
import type { ViteUserConfig } from "vitest/config";

const shared = packageVitestConfig({
  coverage: {
    // `main.ts` joins the page to the platform and is run (bundled) against a simulated platform by the integration test, which this
    // report does not instrument; `replay.ts` is the verifier's entry, run by the platform's own conformance and replay tests.
    exclude: ["src/main.ts", "src/replay.ts"],
    include: ["src/**/*.ts"],
  },
  integrationTimeoutMs: 30_000,
});

// Every file here reads the dragons' and the rooms' models, so the suite is nearly five minutes of one core. CI runs two workspaces side by
// side on four: with a worker for every core this one starved whatever ran beside it past its time limits, so it takes two and no more.
const config: ViteUserConfig = {
  ...shared,
  test: { ...shared.test, maxWorkers: 2 },
};
export default config;
