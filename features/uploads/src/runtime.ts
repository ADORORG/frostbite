import { randomBytes } from "node:crypto";

import "@frostbite/jobs/provider-service";
import { memoizeUntilFailure } from "@frostbite/plugin-kit/lazy";
import type { ProviderRegistry } from "@frostbite/plugin-kit/providers";
import { createUuidV7 } from "@frostbite/shared/identifiers";
import {
  createDrizzleUploadIntentRepository,
  createUploadIntentService,
} from "@frostbite/uploads";

import type { UploadsContext } from "./context.ts";

// The service that takes uploads. Completing one queues its processing, so this, and not the context the read-only features share,
// is what needs the queue.
export function createUploadServiceResolver(
  resolveContext: () => Promise<UploadsContext>,
  providers: ProviderRegistry,
) {
  return memoizeUntilFailure(async () => {
    const { database, storage } = await resolveContext();
    const jobs = await providers.resolve("workflow-orchestration:job-producer");
    return createUploadIntentService({
      clock: () => new Date(),
      createDraftKey: () => randomBytes(32).toString("hex"),
      createId: createUuidV7,
      repository: createDrizzleUploadIntentRepository(database, jobs),
      storage,
    });
  });
}
