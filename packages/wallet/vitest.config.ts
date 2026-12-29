import { buildTestTimeoutMs, packageVitestConfig } from "@repo/vitest-config";

export default packageVitestConfig({
  integrationTimeoutMs: buildTestTimeoutMs,
  coverage: { include: ["src/**/*.{ts,tsx}"] },
  tests: { integration: "{ts,tsx}", unit: "{ts,tsx}" },
});
