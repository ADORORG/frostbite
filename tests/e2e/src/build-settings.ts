// The page's error-reporting and analytics settings are put into the browser code when it is built, so the build the browser tests run
// against names the posthog provider for both (and lets the test browsers, which announce themselves as robots, report). The server forwards
// the reports and events to stand-ins (src/ingest-stub.ts; tests/error-reporting.spec.ts and analytics.spec.ts): nothing is sent anywhere
// else. The tokens are made-up names, not credentials.
export const browserTestBuildSettings = {
  NEXT_PUBLIC_ANALYTICS_ALLOW_AUTOMATION: "true",
  NEXT_PUBLIC_ANALYTICS_PROVIDER: "posthog",
  NEXT_PUBLIC_ANALYTICS_TOKEN: "phc_e2e_stand_in_events",
  NEXT_PUBLIC_ERROR_REPORTING_ALLOW_AUTOMATION: "true",
  NEXT_PUBLIC_ERROR_REPORTING_PROVIDER: "posthog",
  NEXT_PUBLIC_ERROR_REPORTING_TOKEN: "phc_e2e_stand_in",
} as const;

// These win over what the machine already has, so a developer's own provider is never built into the pages the tests drive.
export const browserTestBuildEnvironment = (
  machine: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv => ({ ...machine, ...browserTestBuildSettings });
