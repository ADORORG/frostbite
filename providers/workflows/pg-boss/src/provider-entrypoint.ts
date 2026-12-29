import type { JobProviderServices } from "@frostbite/jobs/provider-service";
import type { ProviderEntrypoint } from "@frostbite/plugin-kit/providers";

import { createPgBossConsumerFactory } from "./consumer.ts";
import {
  pgBossCapabilities,
  pgBossProviderId,
  pgBossProviderVersion,
} from "./identity.ts";
import { createPgBossInstaller } from "./installer.ts";
import { pgBossProducer } from "./producer.ts";

// The settings are the application's database settings, read only when a service that connects is used, so a process that only sends
// jobs needs nothing but the transaction it already has.
export function createPgBossProviderEntrypoint(
  environment: NodeJS.ProcessEnv,
): ProviderEntrypoint {
  return {
    capabilities: pgBossCapabilities,
    createServices: (): JobProviderServices => ({
      "workflow-orchestration:job-consumer":
        createPgBossConsumerFactory(environment),
      "workflow-orchestration:job-installer":
        createPgBossInstaller(environment),
      "workflow-orchestration:job-producer": pgBossProducer,
    }),
    id: pgBossProviderId,
    version: pgBossProviderVersion,
  };
}
