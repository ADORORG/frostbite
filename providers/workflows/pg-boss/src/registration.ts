import { defineProvider } from "@frostbite/plugin-kit/providers";

import {
  pgBossCapabilities,
  pgBossProviderId,
  pgBossProviderVersion,
} from "./identity.ts";

export const pgBossWorkflowProvider = defineProvider({
  manifest: {
    capabilities: [...pgBossCapabilities],
    id: pgBossProviderId,
    requiredDecisionGates: [],
    version: pgBossProviderVersion,
  },
  load: async () =>
    import("./provider-entrypoint.ts").then(
      ({ createPgBossProviderEntrypoint }) =>
        createPgBossProviderEntrypoint(process.env),
    ),
});
