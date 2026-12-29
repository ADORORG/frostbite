import type { EnvironmentDefinition } from "./definitions.ts";

// Where donations to the platform go. `parseSupportEnvironment` reads it; the support feature checks that it is a real address.
export const supportEnvironmentDefinitions = [
  {
    key: "SUPPORT_BITCOIN_ADDRESS",
    description:
      "The Bitcoin mainnet address (bc1...) donations are sent to, shown on /support with a footer link to it. Blank has no support page and no link. A value that is not a valid mainnet address stops the platform at start.",
    exposure: "server",
    required: false,
    secret: false,
  },
] as const satisfies readonly EnvironmentDefinition[];
